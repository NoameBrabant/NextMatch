import "server-only";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { cached } from "./cache";
import { fetchJson } from "./http";
import { RL_TEAMS } from "./leagues";
import type { BracketNode, Match, MatchStatus, SourceResult, Team, TournamentBracket } from "./types";

/**
 * Source Rocket League : Liquipedia (wiki communautaire, sans clé, contenu sous CC-BY-SA).
 *
 * Il n'y a plus d'API publique de matchs RL (octane.gg a fermé). On demande donc à
 * l'API MediaWiki de Liquipedia d'afficher son module « MatchTicker » (le bandeau de
 * matchs du site), filtré sur chacune des 24 équipes suivies : matchs à venir et
 * 15 derniers résultats. Les 40 bandeaux partent en UNE seule requête `action=parse`,
 * puis on lit le HTML renvoyé. Le bandeau ignore les matchs dont l'heure n'est pas
 * encore fixée : ceux-là sont lus dans les pages des tournois en cours.
 *
 * Testé le 08/12/2026 avec 20 équipes : ~1,6 Mo de HTML en 13 s, tous les tournois (RLCS, Kick-Off,
 * tournois tiers). Le format des scores est en séries (BO5, BO7…) mais le bandeau
 * ne donne pas le format : bestOf reste null.
 *
 * Règles d'usage de Liquipedia : User-Agent explicite, réponses compressées
 * (gzip, géré par fetch), au plus une requête `parse` toutes les 30 s. Avec le
 * cache de 15 min, on en fait au plus 4 par heure. Pas de nouvel essai automatique
 * (un 429 répété peut valoir un blocage) : la dernière copie connue, gardée en
 * mémoire et sur disque, est resservie en cas d'échec.
 */
const API = "https://liquipedia.net/rocketleague/api.php";
const SITE = "https://liquipedia.net";
const TTL = 15 * 60 * 1000;
const RECENT_LIMIT = 15;
const UPCOMING_LIMIT = 10;
/** Un match commencé sans résultat depuis plus longtemps est considéré terminé */
const MAX_LIVE_MS = 5 * 60 * 60 * 1000;
/** Un tournoi est en cours s'il a un match à venir ou joué depuis moins longtemps */
const ACTIVE_TOURNAMENT_MS = 7 * 24 * 60 * 60 * 1000;
/** Un match sans horaire (daté à midi UTC) disparaît une fois son jour passé partout */
const DATE_ONLY_EXPIRY_MS = 36 * 60 * 60 * 1000;
const USER_AGENT = process.env.LIQUIPEDIA_USER_AGENT?.trim() || "NextMatch/0.1 (calendrier sportif personnel)";

const DISK_DIR = process.env.NEXTMATCH_CACHE_DIR || path.join(os.tmpdir(), "nextmatch-cache");
const DISK_FILE = path.join(DISK_DIR, "liquipedia-rl.json");

export interface RlData {
  matches: Match[];
  /** Les 24 équipes suivies (même sans match dans la période) */
  teams: Team[];
}

// --- Lecture du HTML ------------------------------------------------------------

/** Liquipedia écrit « __ » sous la forme « &#95;&#95; » dans les classes */
const U = "(?:__|&#95;&#95;)";
const CARD = 'class="match-ticker-card"';
const OPPONENT = new RegExp(`class="match-ticker-card${U}opponent( winner)?"`, "g");
const SCORE = new RegExp(`match-ticker-card${U}opponent-score">([^<]*)<`);
const ROUND = new RegExp(`match-ticker-card${U}header">[\\s\\S]*?</span></span><div>([^<]*)</div>`);
const TOURNAMENT = /match-ticker-card-tournament-name"><a [^>]*>([^<]*)</;
const TOURNAMENT_PAGE = /match-ticker-card-tournament-name"><a [^>]*?title="([^"#]*)/;
const PAGE = /team-name-dynamic"[^>]*><a [^>]*?title="([^"]*)"/;
const LOGO = /<span class="team-template-image-icon(?: team-template-(lightmode|darkmode))?"><a [^>]*><img [^>]*?src="([^"]*)"/g;

function decode(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .trim();
}

/** Miniature MediaWiki → fichier d'origine (les miniatures du bandeau font 16 à 50 px) */
function logoUrl(src: string): string | null {
  if (/Rocket_League_default/i.test(src)) return null; // logo générique : pas de logo
  const original = src.replace(/\/thumb\/(.+?)\/[^/]+$/, "/$1");
  return original.startsWith("http") ? original : `${SITE}${original}`;
}

/** Id stable tiré du titre de la page Liquipedia, ex. "rl-Virtus_pro" (sans point ni espace, pour l'URL) */
const teamId = (page: string) => `rl-${page.replace(/[^A-Za-z0-9]+/g, "_")}`;

/** Titre de page Liquipedia de chaque équipe vue, par id (rempli pendant la lecture du HTML) */
const pageOf = new Map<string, string>();

interface Side {
  team: Team;
  score: number | null;
  winner: boolean;
  candidates?: Team[];
}

/** Adversaire pas encore connu, nommé d'après les équipes qui peuvent prendre la place */
function tbdTeam(candidates: Team[] = []): Team {
  return {
    id: "rl-TBD",
    sport: "rl",
    name: candidates.length ? candidates.map((t) => t.name).join(" / ") : "À déterminer",
    shortName: candidates.length ? candidates.map((t) => t.shortName).join(" / ") : "TBD",
    logo: null,
    league: "RL",
    placeholder: true,
  };
}

function parseSide(html: string, winner: boolean): Side | "tbd" | null {
  const name = decode(html.match(/class="team-name">([^<]*)</)?.[1] ?? "");
  if (name === "TBD") return "tbd";
  if (!name) return null;
  const page = decode(html.match(PAGE)?.[1] ?? name).replace(/ \(page does not exist\)$/, "");
  const short = decode(html.match(/class="team-shortname">([^<]*)</)?.[1] ?? "") || name.slice(0, 4).toUpperCase();

  let light: string | null = null;
  let dark: string | null = null;
  for (const m of html.matchAll(LOGO)) {
    const url = logoUrl(decode(m[2]));
    if (m[1] === "darkmode") dark ??= url;
    else light ??= url; // « lightmode » ou logo unique (tous modes)
  }

  const known = RL_TEAMS.find((t) => t.page === page);
  pageOf.set(teamId(page), page);
  const scoreText = decode(html.match(SCORE)?.[1] ?? "");
  const score = /^\d+$/.test(scoreText) ? Number(scoreText) : null;
  return {
    team: {
      id: teamId(page),
      sport: "rl",
      name,
      shortName: short,
      // Équipes suivies : logos embarqués (public/logos/rl), sinon ceux lus sur Liquipedia
      logo: known ? known.logo : (light ?? dark),
      logoDark: known ? (known.logoDark ?? null) : light && dark && dark !== light ? dark : null,
      league: known?.league ?? "RL",
      color: known?.color ?? null,
      colorSecondary: known?.colorSecondary ?? null,
    },
    score,
    winner,
  };
}

function statusOf(startMs: number, finished: boolean, now: number): MatchStatus {
  if (finished) return "finished";
  if (startMs > now) return "upcoming";
  return now - startMs < MAX_LIVE_MS ? "live" : "finished";
}

/** Match à venir dont un adversaire n'est pas connu : à compléter avec l'arbre du tournoi */
interface Pending {
  match: Match;
  /** Côté de l'adversaire inconnu */
  slot: "home" | "away";
  /** Noms de l'équipe connue (titre de sa page Liquipedia, nom affiché) et page du tournoi */
  known: string[];
  tournament: string;
}

function parseCard(card: string, now: number): { match: Match; pending: Pending | null; tournament: string } | null {
  const ts = Number(card.match(/data-timestamp="(\d+)"/)?.[1]);
  if (!Number.isFinite(ts) || ts <= 0) return null;

  const starts = [...card.matchAll(OPPONENT)];
  if (starts.length !== 2) return null;
  const tournamentAt = card.indexOf("match-ticker-card-tournament");
  const sides = starts.map((m, i) => {
    const from = m.index + m[0].length;
    const to = starts[i + 1]?.index ?? (tournamentAt > from ? tournamentAt : card.length);
    return parseSide(card.slice(from, to), !!m[1]);
  });
  const [rawHome, rawAway] = sides;
  if (!rawHome || !rawAway || (rawHome === "tbd" && rawAway === "tbd")) return null;

  const startMs = ts * 1000;
  const status = statusOf(startMs, card.includes('data-finished="finished"'), now);
  const tbdSlot: Pending["slot"] | null = rawHome === "tbd" ? "home" : rawAway === "tbd" ? "away" : null;
  // Adversaire inconnu : on ne garde que les matchs à venir (il sera connu avant le début)
  if (tbdSlot && status !== "upcoming") return null;
  const placeholder: Side = { team: tbdTeam(), score: null, winner: false };
  const home = rawHome === "tbd" ? placeholder : rawHome;
  const away = rawAway === "tbd" ? placeholder : rawAway;

  const ids = [home.team.id, away.team.id].sort().join("~");
  const match: Match = {
    id: `rl-${ts}-${ids}`,
    sport: "rl",
    league: "RL",
    leagueName: decode(card.match(TOURNAMENT)?.[1] ?? "") || "Rocket League",
    round: decode(card.match(ROUND)?.[1] ?? "") || null,
    startTime: new Date(startMs).toISOString(),
    status,
    bestOf: null,
    tournamentPage: decode(card.match(TOURNAMENT_PAGE)?.[1] ?? "") || undefined,
    home: { ...home, score: status === "upcoming" ? null : home.score },
    away: { ...away, score: status === "upcoming" ? null : away.score },
  };
  const tournament = decode(card.match(TOURNAMENT_PAGE)?.[1] ?? "");
  const knownSide = tbdSlot === "home" ? away : home;
  const pending =
    tbdSlot && tournament ? { match, slot: tbdSlot, known: [pageOf.get(knownSide.team.id) ?? "", knownSide.team.name].filter(Boolean), tournament } : null;
  return { match, pending, tournament };
}

// --- Adversaire à venir : lecture de l'arbre du tournoi ------------------------------------
//
// Le bandeau n'indique que « TBD ». Le wikitexte de la page du tournoi contient l'arbre
// ({{Bracket|Bracket/<modèle>|R2M7={{Match|opponent1=…}}…}}) et le modèle d'arbre, sur
// Liquipedia Commons, dit quel match alimente chaque place (toupper → opponent1,
// tolower → opponent2). Les deux équipes de ce match sont les adversaires possibles.
// Seuls les vainqueurs sont décrits ainsi : une place prise par le perdant d'un autre
// match (passage en tableau inférieur) reste « À déterminer ».
// Requêtes `action=query` (pas `parse`) : au plus une toutes les 2 s, d'où la pause.

const COMMONS_API = "https://liquipedia.net/commons/api.php";
const QUERY_GAP_MS = 2_100;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Décalage horaire des abréviations employées dans les dates de Liquipedia (heures) */
const TZ: Record<string, number> = {
  UTC: 0, GMT: 0, WET: 0, BST: 1, WEST: 1, CET: 1, CEST: 2, EET: 2, EEST: 3, MSK: 3, AST: 3, GST: 4,
  SGT: 8, CST: -6, CDT: -5, EST: -5, EDT: -4, MST: -7, MDT: -6, PST: -8, PDT: -7, BRT: -3, KST: 9, JST: 9,
  AEST: 10, AEDT: 11,
};

interface BracketMatch {
  opponents: [string, string];
  /** Début en ms (null si la date est absente ou illisible) */
  start: number | null;
}

interface Bracket {
  template: string;
  matches: Map<string, BracketMatch>;
}

function parseDate(raw: string | undefined): number | null {
  if (!raw) return null;
  const tz = raw.match(/\{\{Abbr\/(\w+)\}\}/)?.[1]?.toUpperCase();
  const ms = Date.parse(`${raw.replace(/\{\{[^}]*\}\}/g, "").replace(" - ", " ").trim()} UTC`);
  return Number.isNaN(ms) ? null : ms - (TZ[tz ?? ""] ?? 0) * 3_600_000;
}

function parseBrackets(wikitext: string): Bracket[] {
  return wikitext
    .split("{{Bracket|")
    .slice(1)
    .flatMap((chunk) => {
      const template = chunk.match(/^\s*(Bracket\/[^|}\s]+)/)?.[1];
      if (!template) return [];
      const matches = new Map<string, BracketMatch>();
      for (const m of chunk.matchAll(/\|\s*(R\d+M\d+|RxM\w+)\s*=\s*\{\{Match\b([\s\S]*?)\n\s*\}\}/g)) {
        const opponents: [string, string] = ["", ""];
        for (const o of m[2].matchAll(/\|\s*opponent([12])\s*=\s*\{\{TeamOpponent\s*\|\s*([^|}]*)/g)) {
          opponents[Number(o[1]) - 1] = o[2].trim();
        }
        matches.set(m[1], { opponents, start: parseDate(m[2].match(/\|\s*date\s*=\s*([^\n|]+)/)?.[1]) });
      }
      return [{ template, matches }];
    });
}

/** Modèle d'arbre : pour chaque match, celui qui alimente opponent1 (toupper) et opponent2 (tolower) */
function parseTemplate(wikitext: string): Map<string, { upper?: string; lower?: string }> {
  const key = (id: string) => id.replace(/^R0*(\d+)-M0*(\d+)$/, "R$1M$2");
  const feeds = new Map<string, { upper?: string; lower?: string }>();
  for (const m of wikitext.matchAll(/\{\{TemplateMatch\|([^}]*)\}\}/g)) {
    const params = Object.fromEntries(
      m[1].split("|").map((p) => {
        const [k, ...v] = p.split("=");
        return [k.trim(), v.join("=").trim()];
      }),
    );
    if (!params.matchid) continue;
    feeds.set(key(params.matchid), {
      upper: params.toupper ? key(params.toupper) : undefined,
      lower: params.tolower ? key(params.tolower) : undefined,
    });
  }
  return feeds;
}

interface QueryResponse {
  query?: {
    normalized?: { from: string; to: string }[];
    redirects?: { from: string; to: string }[];
    pages?: { title: string; missing?: boolean; revisions?: { slots?: { main?: { content?: string } } }[] }[];
  };
}

/** Wikitexte de plusieurs pages en une requête, rangé par titre demandé (redirections suivies) */
async function fetchWikitexts(api: string, titles: string[], withContent = true): Promise<Map<string, { title: string; content: string }>> {
  const params = new URLSearchParams({ action: "query", format: "json", formatversion: "2", redirects: "1", titles: titles.join("|") });
  if (withContent) {
    params.set("prop", "revisions");
    params.set("rvprop", "content");
    params.set("rvslots", "main");
  }
  const json = await fetchJson<QueryResponse>(`${api}?${params}`, {
    headers: { "User-Agent": USER_AGENT },
    label: "Liquipedia Rocket League",
    timeoutMs: 20_000,
    retries: 0,
  });
  const q = json.query ?? {};
  const byTitle = new Map((q.pages ?? []).filter((p) => !p.missing).map((p) => [p.title, p]));
  const out = new Map<string, { title: string; content: string }>();
  for (const asked of titles) {
    let t = asked;
    t = q.normalized?.find((n) => n.from === t)?.to ?? t;
    t = q.redirects?.find((r) => r.from === t)?.to ?? t;
    const page = byTitle.get(t);
    if (page) out.set(asked, { title: page.title, content: page.revisions?.[0]?.slots?.main?.content ?? "" });
  }
  return out;
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

type Pages = Awaited<ReturnType<typeof fetchWikitexts>>;

/** Noms écrits dans un arbre → équipes : déjà vues dans les bandeaux, sinon via les redirections du wiki */
async function teamResolver(names: string[], seen: Map<string, Team>): Promise<(name: string) => Team> {
  const known = [...seen.values()];
  const lookup = (name: string) =>
    known.find((t) => same(pageOf.get(t.id) ?? "", name) || same(t.name, name)) ?? null;
  const missing = [...new Set(names.filter((n) => !lookup(n)))];
  const resolved = new Map<string, string>();
  if (missing.length) {
    await sleep(QUERY_GAP_MS);
    // L'API accepte au plus 50 titres par requête
    for (const [asked, page] of await fetchWikitexts(API, missing.slice(0, 50), false)) resolved.set(asked, page.title);
  }
  return (name) => {
    const page = resolved.get(name) ?? name;
    const hit = lookup(name) ?? lookup(page);
    if (hit) return hit;
    const cfg = RL_TEAMS.find((t) => same(t.page, page));
    return {
      id: teamId(cfg?.page ?? page),
      sport: "rl",
      name: cfg?.page ?? page,
      shortName: page.slice(0, 4).toUpperCase(),
      logo: cfg?.logo ?? null,
      logoDark: cfg?.logoDark ?? null,
      league: cfg?.league ?? "RL",
      color: cfg?.color ?? null,
      colorSecondary: cfg?.colorSecondary ?? null,
    };
  };
}

// --- Matchs sans horaire ------------------------------------------------------------
//
// Le bandeau n'affiche un match qu'une fois son heure fixée. Avant cela, la page du
// tournoi donne déjà les adversaires et le jour : « |date=December 12, 2026 ».

interface DateOnlyMatch {
  /** Noms des adversaires ("" si pas encore connu) */
  opponents: [string, string];
  /** Jour du match, à midi UTC (même date dans presque tous les fuseaux) */
  start: number;
  tournament: string;
}

function parseDateOnly(wikitext: string, tournament: string, now: number): DateOnlyMatch[] {
  const out: DateOnlyMatch[] = [];
  for (const m of wikitext.matchAll(/=\s*\{\{Match\b([\s\S]*?)\n\s*\}\}/g)) {
    const body = m[1];
    if (/\|\s*finished\s*=\s*(true|t|yes|y|1)\b/i.test(body)) continue;
    const date = body.match(/\|\s*date\s*=\s*([A-Z][a-z]+ \d{1,2}, \d{4})\s*(?:\{\{[^}]*\}\})?\s*(?=\||\n|$)/)?.[1];
    if (!date) continue;
    const start = Date.parse(`${date} 12:00 UTC`);
    if (Number.isNaN(start) || now - start > DATE_ONLY_EXPIRY_MS) continue;
    const opponents: [string, string] = ["", ""];
    for (const o of body.matchAll(/\|\s*opponent([12])\s*=\s*\{\{TeamOpponent\s*\|\s*([^|}]*)/g)) {
      const name = o[2].trim();
      opponents[Number(o[1]) - 1] = same(name, "TBD") ? "" : name;
    }
    if (opponents.some((o) => o !== "")) out.push({ opponents, start, tournament });
  }
  return out;
}

/** Ajoute les matchs dont seul le jour est connu, pour les 24 équipes suivies */
async function addDateOnly(
  pages: Pages,
  tournaments: Map<string, string>,
  matches: Map<string, Match>,
  pending: Map<string, Pending>,
  seen: Map<string, Team>,
  now: number,
): Promise<void> {
  const found = [...tournaments.keys()].flatMap((t) => parseDateOnly(pages.get(t)?.content ?? "", t, now));
  if (found.length === 0) return;
  const toTeam = await teamResolver(found.flatMap((f) => f.opponents).filter(Boolean), seen);
  const followable = new Set(RL_TEAMS.map((t) => teamId(t.page)));

  for (const { opponents, start, tournament } of found) {
    const [home, away] = opponents.map((name) => (name ? toTeam(name) : tbdTeam()));
    if (!followable.has(home.id) && !followable.has(away.id)) continue;
    const ids = [home.id, away.id].sort().join("~");
    // Déjà annoncé avec son heure par le bandeau
    const listed = [...matches.values()].some(
      (m) => [m.home.team.id, m.away.team.id].sort().join("~") === ids && Math.abs(Date.parse(m.startTime) - start) <= DATE_ONLY_EXPIRY_MS,
    );
    if (listed) continue;

    for (const team of [home, away]) if (!team.placeholder && !seen.has(team.id)) seen.set(team.id, team);
    const match: Match = {
      id: `rl-${new Date(start).toISOString().slice(0, 10)}-${ids}`,
      sport: "rl",
      league: "RL",
      leagueName: tournaments.get(tournament) ?? "Rocket League",
      round: null,
      startTime: new Date(start).toISOString(),
      timeTbd: true,
      status: "upcoming",
      bestOf: null,
      tournamentPage: tournament,
      home: { team: home, score: null, winner: false },
      away: { team: away, score: null, winner: false },
    };
    matches.set(match.id, match);
    const slot: Pending["slot"] | null = home.placeholder ? "home" : away.placeholder ? "away" : null;
    if (slot) {
      const i = slot === "home" ? 1 : 0;
      const team = i === 1 ? away : home;
      pending.set(match.id, { match, slot, known: [opponents[i], team.name], tournament });
    }
  }
}

/** Ajoute aux matchs en attente les deux équipes qui peuvent devenir l'adversaire */
async function addCandidates(pending: Pending[], pages: Pages, seen: Map<string, Team>): Promise<void> {
  if (pending.length === 0) return;
  // Place à remplir → noms des deux équipes du match qui l'alimente
  const found: { p: Pending; names: [string, string] }[] = [];
  const wanted: { p: Pending; bracket: Bracket; key: string; feeder: "upper" | "lower" }[] = [];
  for (const p of pending) {
    const text = pages.get(p.tournament)?.content;
    if (!text) continue;
    const slotIndex = p.slot === "home" ? 0 : 1;
    let best: { bracket: Bracket; key: string; gap: number } | null = null;
    for (const bracket of parseBrackets(text)) {
      for (const [key, m] of bracket.matches) {
        if (m.opponents[slotIndex] !== "" || !p.known.some((k) => same(m.opponents[1 - slotIndex], k))) continue;
        const gap = m.start === null ? 0 : Math.abs(m.start - Date.parse(p.match.startTime));
        if (gap <= 36 * 3_600_000 && (!best || gap < best.gap)) best = { bracket, key, gap };
      }
    }
    if (best) wanted.push({ p, bracket: best.bracket, key: best.key, feeder: slotIndex === 0 ? "upper" : "lower" });
  }
  if (wanted.length === 0) return;

  await sleep(QUERY_GAP_MS);
  const templates = await fetchWikitexts(COMMONS_API, [...new Set(wanted.map((w) => `Template:${w.bracket.template}`))]);
  for (const { p, bracket, key, feeder } of wanted) {
    const feeds = parseTemplate(templates.get(`Template:${bracket.template}`)?.content ?? "");
    const from = feeds.get(key)?.[feeder];
    const source = from ? bracket.matches.get(from) : undefined;
    if (source && source.opponents.every((o) => o !== "")) found.push({ p, names: source.opponents });
  }
  if (found.length === 0) return;

  const toTeam = await teamResolver(found.flatMap((f) => f.names), seen);

  for (const { p, names } of found) {
    const candidates = names.map(toTeam);
    p.match[p.slot] = { team: tbdTeam(candidates), score: null, winner: false, candidates };
  }
}

// --- Arbre complet d'un tournoi ------------------------------------------------------
//
// Même wikitexte que ci-dessus, mais lu en entier. Les matchs y sont rangés sous des
// commentaires (« <!-- Lower Bracket Round 2 --> ») qui donnent le nom de chaque tour ;
// le modèle d'arbre donne les liens entre les matchs.

const BRACKET_TTL = 5 * 60 * 1000;

interface RawNode {
  key: string;
  round: string;
  body: string;
}

/** Matchs d'un arbre, dans l'ordre de la page, chacun avec le titre de son tour */
function splitMatches(chunk: string): RawNode[] {
  const out: RawNode[] = [];
  let round = "";
  const marks = [...chunk.matchAll(/<!--\s*([^\n]*?)\s*-->|\|\s*(R\d+M\d+)\s*=\s*\{\{Match\b([\s\S]*?)\n\s*\}\}/g)];
  for (const [, comment, key, body] of marks) {
    if (comment !== undefined) {
      if (/bracket|final|round/i.test(comment)) round = comment;
    } else {
      out.push({ key, round: round || `Round ${key.match(/\d+/)?.[0]}`, body });
    }
  }
  return out;
}

function parseOpponent(body: string, n: 1 | 2): { name: string; score: string | null } {
  const params = body.match(new RegExp(`\\|\\s*opponent${n}\\s*=\\s*\\{\\{TeamOpponent\\s*\\|([^}]*)`))?.[1] ?? "";
  const name = params.split("|")[0].trim();
  let score = params.match(/\|\s*score\s*=\s*(\w+)/)?.[1] ?? null;
  // Sans score écrit (match en cours) : on compte les manches gagnées
  if (score === null) {
    let won = 0;
    let played = 0;
    for (const m of body.matchAll(/\|\s*score1\s*=\s*(\d+)\s*\|\s*score2\s*=\s*(\d+)/g)) {
      played++;
      if (Number(m[n]) > Number(m[3 - n])) won++;
    }
    if (played) score = String(won);
  }
  return { name: same(name, "TBD") ? "" : name, score };
}

async function loadBracket(page: string, seen: Map<string, Team>): Promise<TournamentBracket[]> {
  const text = (await fetchWikitexts(API, [page])).get(page)?.content ?? "";
  const brackets = text
    .split("{{Bracket|")
    .slice(1)
    .flatMap((chunk) => {
      const template = chunk.match(/^\s*(Bracket\/[^|}\s]+)/)?.[1];
      const nodes = splitMatches(chunk);
      return template && nodes.length ? [{ template, nodes }] : [];
    });
  if (brackets.length === 0) return [];

  await sleep(QUERY_GAP_MS);
  const templates = await fetchWikitexts(COMMONS_API, [...new Set(brackets.map((b) => `Template:${b.template}`))].slice(0, 50));
  const names = brackets.flatMap((b) => b.nodes.flatMap((n) => [parseOpponent(n.body, 1).name, parseOpponent(n.body, 2).name]));
  const toTeam = await teamResolver(names.filter(Boolean), seen);

  return brackets.map(({ template, nodes }) => {
    const feeds = parseTemplate(templates.get(`Template:${template}`)?.content ?? "");
    return {
      matches: nodes.map(({ key, round, body }): BracketNode => {
        const finished = /\|\s*finished\s*=\s*(true|t|yes|y|1)\b/i.test(body);
        const opponents = [parseOpponent(body, 1), parseOpponent(body, 2)];
        const [a, b] = opponents.map((o) => (o.score === "W" ? Infinity : Number(o.score ?? NaN)));
        const date = body.match(/\|\s*date\s*=\s*([^\n|]+)/)?.[1]?.trim();
        const timeTbd = !!date && !date.includes(":");
        const start = parseDate(timeTbd ? `${date.replace(/\{\{[^}]*\}\}/g, "").trim()} - 12:00` : date);
        const feed = feeds.get(key);
        return {
          id: key,
          round,
          startTime: start === null ? null : new Date(start).toISOString(),
          timeTbd,
          sides: opponents.map((o, i) => ({
            team: o.name ? toTeam(o.name) : null,
            score: o.score,
            winner: finished && (i === 0 ? a > b : b > a),
          })),
          from: [feed?.upper, feed?.lower].filter((k): k is string => !!k),
        };
      }),
    };
  });
}

/** Arbres d'un tournoi. Seules les pages citées par un match connu sont acceptées. */
export async function getRlBracket(page: string): Promise<SourceResult<TournamentBracket[]>> {
  const { data } = await getRlData();
  if (!data.matches.some((m) => m.tournamentPage === page)) return { data: [], error: "Tournoi inconnu" };
  try {
    const seen = new Map<string, Team>();
    for (const m of data.matches) for (const { team } of [m.home, m.away]) if (!team.placeholder) seen.set(team.id, team);
    for (const team of data.teams) if (!seen.has(team.id)) seen.set(team.id, team);
    return { data: await cached(`rl:bracket:${page}`, BRACKET_TTL, () => loadBracket(page, seen)), error: null };
  } catch (err) {
    console.error(err);
    return { data: [], error: "Arbre du tournoi indisponible pour le moment" };
  }
}

// --- Requête ------------------------------------------------------------------------

/** Un bandeau par équipe et par type, chacun dans un bloc repérable */
function wikitext(): string {
  return RL_TEAMS.flatMap((t) =>
    (["upcoming", "recent"] as const).map(
      (type) =>
        `<div class="nm-block">{{#invoke:Lua|invoke|module=MatchTicker/Custom|fn=mainPage|type=${type}` +
        `|limit=${type === "recent" ? RECENT_LIMIT : UPCOMING_LIMIT}|variant=carousel|team=${t.page}}}</div>`,
    ),
  ).join("\n");
}

async function fetchHtml(): Promise<string> {
  const body = new URLSearchParams({
    action: "parse",
    format: "json",
    formatversion: "2",
    prop: "text",
    contentmodel: "wikitext",
    disablelimitreport: "1",
    text: wikitext(),
  });
  const json = await fetchJson<{ parse?: { text?: string }; error?: { info?: string } }>(API, {
    method: "POST",
    body,
    headers: { "User-Agent": USER_AGENT, "Content-Type": "application/x-www-form-urlencoded" },
    label: "Liquipedia Rocket League",
    timeoutMs: 45_000,
    retries: 0,
  });
  const html = json.parse?.text;
  if (typeof html !== "string") {
    throw new Error(`Liquipedia Rocket League : réponse inattendue${json.error?.info ? ` (${json.error.info})` : ""}`);
  }
  return html;
}

async function parseAll(html: string, now: number): Promise<RlData> {
  const matches = new Map<string, Match>();
  const pending = new Map<string, Pending>();
  const seen = new Map<string, Team>();
  /** Page → nom des tournois en cours */
  const tournaments = new Map<string, string>();
  for (const card of html.split(CARD).slice(1)) {
    const parsed = parseCard(card, now);
    if (!parsed) continue;
    const m = parsed.match;
    if (parsed.tournament && now - Date.parse(m.startTime) <= ACTIVE_TOURNAMENT_MS) tournaments.set(parsed.tournament, m.leagueName);
    for (const side of [m.home, m.away]) if (!side.team.placeholder && !seen.has(side.team.id)) seen.set(side.team.id, side.team);
    const prev = matches.get(m.id);
    // Un même match apparaît chez ses deux équipes : on garde la version la plus à jour
    if (!prev || (prev.status !== "finished" && m.status === "finished")) {
      matches.set(m.id, m);
      if (parsed.pending) pending.set(m.id, parsed.pending);
    }
  }
  if (matches.size === 0) throw new Error("Liquipedia Rocket League : aucun match lu (format de page changé ?)");

  // En cas d'échec, les matchs du bandeau restent affichés, avec un adversaire « À déterminer »
  try {
    const titles = [...new Set([...tournaments.keys(), ...[...pending.values()].map((p) => p.tournament)])];
    if (titles.length) {
      await sleep(QUERY_GAP_MS);
      const pages = await fetchWikitexts(API, titles.slice(0, 50));
      await addDateOnly(pages, tournaments, matches, pending, seen, now);
      await addCandidates([...pending.values()], pages, seen);
    }
  } catch (err) {
    console.error(err);
  }

  const teams = RL_TEAMS.map(
    (t): Team =>
      seen.get(teamId(t.page)) ?? {
        id: teamId(t.page),
        sport: "rl",
        name: t.page,
        shortName: t.page.slice(0, 4).toUpperCase(),
        logo: t.logo,
        logoDark: t.logoDark ?? null,
        league: t.league,
        color: t.color ?? null,
        colorSecondary: t.colorSecondary ?? null,
      },
  );
  return { matches: [...matches.values()], teams };
}

// --- Copie sur disque ------------------------------------------------------------

async function diskRead(): Promise<RlData | null> {
  try {
    return JSON.parse(await fs.readFile(DISK_FILE, "utf8")) as RlData;
  } catch {
    return null;
  }
}

async function diskWrite(data: RlData): Promise<void> {
  try {
    await fs.mkdir(DISK_DIR, { recursive: true });
    await fs.writeFile(DISK_FILE, JSON.stringify(data));
  } catch (err) {
    console.error(err);
  }
}

async function load(): Promise<RlData> {
  try {
    const data = await parseAll(await fetchHtml(), Date.now());
    await diskWrite(data);
    return data;
  } catch (err) {
    const saved = await diskRead();
    if (saved) {
      console.error(err);
      return saved;
    }
    throw err;
  }
}

/** Les statuts vieillissent dans le cache : on les recalcule à chaque réponse. */
function refreshStatus(m: Match, now: number): Match {
  if (m.status === "finished" || m.timeTbd) return m;
  const status = statusOf(Date.parse(m.startTime), false, now);
  return status === m.status ? m : { ...m, status };
}

export async function getRlData(): Promise<SourceResult<RlData>> {
  try {
    const data = await cached("rl:liquipedia", TTL, load);
    const now = Date.now();
    const matches = data.matches.filter((m) => !m.timeTbd || now - Date.parse(m.startTime) <= DATE_ONLY_EXPIRY_MS);
    return { data: { ...data, matches: matches.map((m) => refreshStatus(m, now)) }, error: null };
  } catch (err) {
    console.error(err);
    return { data: { matches: [], teams: [] }, error: "Données Rocket League (Liquipedia) indisponibles pour le moment" };
  }
}
