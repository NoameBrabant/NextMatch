import "server-only";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { cached } from "./cache";
import { fetchJson } from "./http";
import { RL_TEAMS } from "./leagues";
import type { Match, MatchStatus, SourceResult, Team } from "./types";

/**
 * Source Rocket League : Liquipedia (wiki communautaire, sans clé, contenu sous CC-BY-SA).
 *
 * Il n'y a plus d'API publique de matchs RL (octane.gg a fermé). On demande donc à
 * l'API MediaWiki de Liquipedia d'afficher son module « MatchTicker » (le bandeau de
 * matchs du site), filtré sur chacune des 10 équipes suivies : matchs à venir et
 * 15 derniers résultats. Les 20 bandeaux partent en UNE seule requête `action=parse`,
 * puis on lit le HTML renvoyé.
 *
 * Testé le 07/12/2026 : ~1 Mo de HTML en 6 s, tous les tournois (RLCS, Kick-Off,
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
const USER_AGENT = process.env.LIQUIPEDIA_USER_AGENT?.trim() || "NextMatch/0.1 (calendrier sportif personnel)";

const DISK_DIR = process.env.NEXTMATCH_CACHE_DIR || path.join(os.tmpdir(), "nextmatch-cache");
const DISK_FILE = path.join(DISK_DIR, "liquipedia-rl.json");

export interface RlData {
  matches: Match[];
  /** Les 10 équipes suivies (même sans match dans la période) */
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

interface Side {
  team: Team;
  score: number | null;
  winner: boolean;
}

function parseSide(html: string, winner: boolean): Side | null {
  const name = decode(html.match(/class="team-name">([^<]*)</)?.[1] ?? "");
  if (!name || name === "TBD") return null;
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

function parseCard(card: string, now: number): Match | null {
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
  const [home, away] = sides;
  if (!home || !away) return null;

  const startMs = ts * 1000;
  const status = statusOf(startMs, card.includes('data-finished="finished"'), now);
  const ids = [home.team.id, away.team.id].sort().join("~");
  return {
    id: `rl-${ts}-${ids}`,
    sport: "rl",
    league: "RL",
    leagueName: decode(card.match(TOURNAMENT)?.[1] ?? "") || "Rocket League",
    round: decode(card.match(ROUND)?.[1] ?? "") || null,
    startTime: new Date(startMs).toISOString(),
    status,
    bestOf: null,
    home: { ...home, score: status === "upcoming" ? null : home.score },
    away: { ...away, score: status === "upcoming" ? null : away.score },
  };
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
    timeoutMs: 30_000,
    retries: 0,
  });
  const html = json.parse?.text;
  if (typeof html !== "string") {
    throw new Error(`Liquipedia Rocket League : réponse inattendue${json.error?.info ? ` (${json.error.info})` : ""}`);
  }
  return html;
}

function parseAll(html: string, now: number): RlData {
  const matches = new Map<string, Match>();
  const seen = new Map<string, Team>();
  for (const card of html.split(CARD).slice(1)) {
    const m = parseCard(card, now);
    if (!m) continue;
    for (const side of [m.home, m.away]) if (!seen.has(side.team.id)) seen.set(side.team.id, side.team);
    const prev = matches.get(m.id);
    // Un même match apparaît chez ses deux équipes : on garde la version la plus à jour
    if (!prev || (prev.status !== "finished" && m.status === "finished")) matches.set(m.id, m);
  }
  if (matches.size === 0) throw new Error("Liquipedia Rocket League : aucun match lu (format de page changé ?)");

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
    const data = parseAll(await fetchHtml(), Date.now());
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
  if (m.status === "finished") return m;
  const status = statusOf(Date.parse(m.startTime), false, now);
  return status === m.status ? m : { ...m, status };
}

export async function getRlData(): Promise<SourceResult<RlData>> {
  try {
    const data = await cached("rl:liquipedia", TTL, load);
    const now = Date.now();
    return { data: { ...data, matches: data.matches.map((m) => refreshStatus(m, now)) }, error: null };
  } catch (err) {
    console.error(err);
    return { data: { matches: [], teams: [] }, error: "Données Rocket League (Liquipedia) indisponibles pour le moment" };
  }
}
