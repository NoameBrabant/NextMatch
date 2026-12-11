import "server-only";
import { cached } from "./cache";
import { fetchJson, HttpError } from "./http";
import { EL_CODE, getEspnClubIds, getEspnCup, getEuropaStandings, getZones, type EspnMatches, type EspnTeamInfo } from "./espn";
import { FOOT_LEAGUES } from "./leagues";
import { footballColors, type TeamColors } from "./teamColors";
import { savedStandings } from "./standingsStore";
import type { League, Match, MatchStatus, SourceResult, StandingRow, StandingsResponse, Team } from "./types";

/**
 * Source foot : football-data.org (v4).
 * Le tier gratuit couvre les 5 grands championnats et la Ligue des champions
 * (pas la Ligue Europa, lue sur ESPN : voir espn.ts), avec 10 requêtes / minute
 * et des scores légèrement différés. On fait 1 requête par championnat
 * (toute la saison en cours : matchs passés + à venir), mise en cache 10 minutes,
 * soit 6 requêtes toutes les 10 minutes au maximum.
 * Les classements ne sont demandés que lorsqu'ils sont affichés : 1 requête par
 * championnat consulté, gardée 15 minutes (voir standingsStore.ts).
 */
const BASE_URL = "https://api.football-data.org/v4";
const TTL = 10 * 60 * 1000;
/** Après un échec sans données en cache, on attend avant de réinterroger l'API. */
const ERROR_TTL = 60 * 1000;

interface FdTeam {
  id: number | null;
  name: string | null;
  shortName: string | null;
  tla: string | null;
  crest: string | null;
}

interface FdMatch {
  id: number;
  utcDate: string;
  status: string;
  matchday: number | null;
  stage?: string | null;
  homeTeam: FdTeam;
  awayTeam: FdTeam;
  score: {
    winner: "HOME_TEAM" | "AWAY_TEAM" | "DRAW" | null;
    fullTime: { home: number | null; away: number | null };
  };
}

function toTeam(t: FdTeam, league: string): Team | null {
  if (t.id == null || !t.name) return null;
  return {
    id: `foot-${t.id}`,
    sport: "foot",
    name: t.name,
    shortName: t.shortName ?? t.tla ?? t.name,
    logo: t.crest,
    league,
  };
}

/** Phases des coupes d'Europe (champ `stage` de football-data.org) */
const STAGE_LABEL: Record<string, string> = {
  PLAYOFFS: "Barrages",
  LAST_32: "Seizièmes de finale",
  LAST_16: "Huitièmes de finale",
  QUARTER_FINALS: "Quarts de finale",
  SEMI_FINALS: "Demi-finales",
  FINAL: "Finale",
};

function roundLabel(m: FdMatch): string | null {
  const stage = m.stage ? STAGE_LABEL[m.stage] : undefined;
  if (stage) return stage;
  return m.matchday ? `Journée ${m.matchday}` : null;
}

function toStatus(s: string): MatchStatus | null {
  switch (s) {
    case "SCHEDULED":
    case "TIMED":
      return "upcoming";
    case "IN_PLAY":
    case "PAUSED":
    case "LIVE":
      return "live";
    case "FINISHED":
    case "AWARDED":
      return "finished";
    default:
      return null; // POSTPONED, SUSPENDED, CANCELLED : pas affichés
  }
}

export function mapFootballMatches(json: { matches: FdMatch[] }, code: string): Match[] {
  const league = FOOT_LEAGUES.find((l) => l.code === code)!;
  const out: Match[] = [];
  for (const m of json.matches ?? []) {
    const status = toStatus(m.status);
    const home = toTeam(m.homeTeam, code);
    const away = toTeam(m.awayTeam, code);
    if (!status || !home || !away || !m.utcDate) continue;
    const upcoming = status === "upcoming";
    out.push({
      id: `foot-${m.id}`,
      sport: "foot",
      league: code,
      leagueName: league.name,
      round: roundLabel(m),
      startTime: m.utcDate,
      status,
      bestOf: null,
      home: {
        team: home,
        score: upcoming ? null : m.score.fullTime.home,
        winner: m.score.winner === "HOME_TEAM",
      },
      away: {
        team: away,
        score: upcoming ? null : m.score.fullTime.away,
        winner: m.score.winner === "AWAY_TEAM",
      },
    });
  }
  return out;
}

/**
 * Limitation automatique : chaque réponse indique les requêtes restantes
 * (X-Requests-Available-Minute) et le délai avant remise à zéro du compteur
 * (X-RequestCounter-Reset, en secondes). Quand il ne reste plus rien, on
 * attend la remise à zéro avant d'envoyer la requête suivante.
 */
let blockedUntil = 0;
/** Les requêtes passent une par une, pour lire les compteurs entre chacune. */
let queue: Promise<unknown> = Promise.resolve();

function readRateLimit(headers: Headers) {
  const available = Number(headers.get("x-requests-available-minute"));
  const reset = Number(headers.get("x-requestcounter-reset"));
  if (headers.has("x-requests-available-minute") && available <= 0 && Number.isFinite(reset)) {
    blockedUntil = Date.now() + reset * 1000 + 250;
  }
}

function throttled<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const wait = blockedUntil - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    return task();
  });
  queue = run.catch(() => undefined);
  return run;
}

/** Couleurs des clubs (champ clubColors de /teams), rechargées une fois par jour. */
const COLORS_TTL = 24 * 60 * 60 * 1000;

async function fetchClubColors(code: string, token: string): Promise<Map<string, TeamColors>> {
  const json = await throttled(() =>
    fetchJson<{ teams: { id: number; clubColors: string | null }[] }>(`${BASE_URL}/competitions/${code}/teams`, {
      headers: { "X-Auth-Token": token },
      label: `football-data.org ${code} (équipes)`,
      maxWaitMs: 20_000,
      onHeaders: readRateLimit,
    }),
  );
  return new Map((json.teams ?? []).map((t) => [`foot-${t.id}`, footballColors(t.id, t.clubColors)]));
}

/** Ajoute les couleurs aux équipes ; sans réponse de /teams, on garde au moins les couleurs connues. */
async function withColors(matches: Match[], code: string, token: string): Promise<Match[]> {
  let colors: Map<string, TeamColors> | null = null;
  try {
    colors = await cached(`foot:colors:${code}`, COLORS_TTL, () => fetchClubColors(code, token));
  } catch (err) {
    console.error(err);
  }
  const colorize = (team: Team): Team => {
    const c = colors?.get(team.id) ?? footballColors(Number(team.id.slice(5)), null);
    return { ...team, color: c.color, colorSecondary: c.colorSecondary };
  };
  return matches.map((m) => ({
    ...m,
    home: { ...m.home, team: colorize(m.home.team) },
    away: { ...m.away, team: colorize(m.away.team) },
  }));
}

async function fetchCompetition(code: string, token: string): Promise<Match[]> {
  const json = await throttled(() =>
    fetchJson<{ matches: FdMatch[] }>(`${BASE_URL}/competitions/${code}/matches`, {
      headers: { "X-Auth-Token": token },
      label: `football-data.org ${code}`,
      // Le tier gratuit indique le temps d'attente en secondes ; au-delà de 20 s on abandonne
      maxWaitMs: 20_000,
      onHeaders: readRateLimit,
    }),
  );
  return mapFootballMatches(json, code);
}

/** Erreurs récentes par championnat, pour ne pas marteler l'API quand elle refuse. */
const recentErrors = new Map<string, { err: unknown; until: number }>();

function isAuthError(err: unknown): boolean {
  return err instanceof HttpError && (err.status === 400 || err.status === 401 || err.status === 403);
}

async function loadCompetition(league: League, token: string): Promise<Match[]> {
  const { code } = league;
  const recent = recentErrors.get(code);
  if (recent && recent.until > Date.now()) throw recent.err;
  try {
    const data = await cached(`foot:${code}`, TTL, () => fetchCompetition(code, token));
    recentErrors.delete(code);
    return withColors(data, code, token);
  } catch (err) {
    recentErrors.set(code, { err, until: Date.now() + ERROR_TTL });
    throw err;
  }
}

/**
 * Dans les matchs de coupe, un club garde son championnat (s'il est suivi) :
 * il reste rangé au même endroit dans la liste des équipes.
 */
function withDomesticLeagues(matches: Match[]): Match[] {
  const cups = new Set(FOOT_LEAGUES.filter((l) => l.cup).map((l) => l.code));
  const domestic = new Map<string, string>();
  for (const m of matches) {
    if (cups.has(m.league)) continue;
    domestic.set(m.home.team.id, m.league);
    domestic.set(m.away.team.id, m.league);
  }
  const fix = (team: Team): Team => {
    const league = domestic.get(team.id);
    return league ? { ...team, league } : team;
  };
  return matches.map((m) =>
    cups.has(m.league) ? { ...m, home: { ...m.home, team: fix(m.home.team) }, away: { ...m.away, team: fix(m.away.team) } } : m,
  );
}

/** Compétitions lues sur football-data.org (la Ligue Europa et les coupes nationales viennent d'ESPN) */
const FD_LEAGUES = FOOT_LEAGUES.filter((l) => l.code !== EL_CODE && !l.espn);
const NATIONAL_CUPS = FOOT_LEAGUES.filter((l) => l.espn);

/** Mots sans valeur pour comparer deux noms de club (« FC », « de », sigles juridiques…) */
const NAME_NOISE = new Set(
  "fc afc cf ac acf as ss ssc sc rc rcd ca cd ud sd sv vfb vfl tsg fsv osc ogc losc bc club de del la le of the calcio futbol balompie".split(" "),
);

function nameTokens(name: string): Set<string> {
  const words = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !NAME_NOISE.has(w) && !/^\d+$/.test(w));
  return new Set(words);
}

const sameTokens = (a: Set<string>, b: Set<string>) => a.size > 0 && a.size === b.size && [...a].every((w) => b.has(w));
/** `a` inclus dans `b`, avec assez de lettres pour ne pas tout relier à « United » */
const subTokens = (a: Set<string>, b: Set<string>) => a.size > 0 && [...a].join("").length >= 4 && [...a].every((w) => b.has(w));

/** 2 : même nom, 1 : un nom contient l'autre, 0 : rien à voir */
function nameScore(espn: EspnTeamInfo, team: Team): number {
  const a = [nameTokens(espn.displayName), nameTokens(espn.shortName)];
  const b = [nameTokens(team.name), nameTokens(team.shortName)];
  if (a.some((x) => b.some((y) => sameTokens(x, y)))) return 2;
  if (a.some((x) => b.some((y) => subTokens(x, y) || subTokens(y, x)))) return 1;
  return 0;
}

/**
 * Relie les clubs ESPN de la Ligue Europa aux clubs football-data.org (même id,
 * logo, couleurs et championnat), pour qu'un club suivi y retrouve ses matchs.
 * Un nom ambigu (plusieurs clubs aussi proches) n'est pas relié.
 */
function findLinkedTeams(espnTeams: Map<string, EspnTeamInfo>, known: Match[]): Map<string, Team> {
  const pool = new Map<string, Team>();
  for (const m of known) for (const { team } of [m.home, m.away]) if (!pool.has(team.id) || !FOOT_LEAGUES.find((l) => l.code === team.league)?.cup) pool.set(team.id, team);

  const linked = new Map<string, Team>();
  for (const [id, info] of espnTeams) {
    let best = 0;
    let found: Team[] = [];
    for (const team of pool.values()) {
      const score = nameScore(info, team);
      if (score > best) [best, found] = [score, [team]];
      else if (score === best && score > 0) found.push(team);
    }
    if (found.length === 1) linked.set(id, found[0]);
  }
  return linked;
}

function linkEspnTeams(el: EspnMatches, known: Match[]): Match[] {
  const linked = findLinkedTeams(el.teams, known);
  const link = (team: Team) => linked.get(team.id) ?? team;
  return el.matches.map((m) => ({ ...m, home: { ...m.home, team: link(m.home.team) }, away: { ...m.away, team: link(m.away.team) } }));
}

async function loadEuropaLeague(): Promise<{ data: EspnMatches | null; error: string | null }> {
  try {
    return { data: await getEspnCup(EL_CODE), error: null };
  } catch (err) {
    console.error(err);
    return { data: null, error: "Ligue Europa indisponible (ESPN ne répond pas)" };
  }
}

/**
 * Une coupe nationale, clubs reliés à ceux du championnat. Seuls les clubs que ESPN
 * range dans ce championnat sont reliés : un amateur au nom proche ne peut pas
 * prendre la place d'un club suivi. `clubIds` : leurs ids ESPN.
 */
async function loadNationalCup(league: League, fd: Match[]): Promise<{ all: Match[]; withClubs: Match[] }> {
  const [cup, clubIds] = await Promise.all([getEspnCup(league.code), getEspnClubIds(league.domestic!)]);
  const linked = findLinkedTeams(
    new Map([...cup.teams].filter(([id]) => clubIds.has(id))),
    fd.filter((m) => m.league === league.domestic),
  );
  const link = (team: Team) => {
    const club = linked.get(team.id);
    return club ? { ...club, league: league.domestic! } : team;
  };
  const apply = (m: Match) => ({ ...m, home: { ...m.home, team: link(m.home.team) }, away: { ...m.away, team: link(m.away.team) } });
  return {
    all: cup.matches.map(apply),
    // Le calendrier ne garde que les matchs d'un club du championnat (pas les tours entre amateurs)
    withClubs: cup.matches.filter((m) => clubIds.has(m.home.team.id) || clubIds.has(m.away.team.id)).map(apply),
  };
}

export async function getFootballMatches(): Promise<SourceResult<Match[]>> {
  const token = process.env.FOOTBALL_DATA_API_KEY?.trim();
  const elPromise = loadEuropaLeague();
  if (!token) {
    // Sans clé, la Ligue Europa (ESPN) s'affiche quand même
    const el = await elPromise;
    return {
      data: el.data?.matches ?? [],
      error: "Clé football-data.org manquante : ajoute FOOTBALL_DATA_API_KEY dans .env.local",
    };
  }

  const [results, el] = await Promise.all([Promise.allSettled(FD_LEAGUES.map((l) => loadCompetition(l, token))), elPromise]);
  const fd = withDomesticLeagues(results.flatMap((r) => (r.status === "fulfilled" ? r.value : [])));
  const cups = await Promise.allSettled(NATIONAL_CUPS.map((l) => loadNationalCup(l, fd)));
  const data = [
    ...fd,
    ...(el.data ? linkEspnTeams(el.data, fd) : []),
    ...cups.flatMap((r) => (r.status === "fulfilled" ? r.value.withClubs : [])),
  ];
  const failures = results
    .map((r, i) => (r.status === "rejected" ? { league: FD_LEAGUES[i], err: r.reason } : null))
    .filter((f): f is { league: League; err: unknown } => f !== null);
  const failedCups = NATIONAL_CUPS.filter((_, i) => cups[i].status === "rejected");

  for (const f of failures) console.error(f.err);
  for (const r of cups) if (r.status === "rejected") console.error(r.reason);

  let error: string | null = null;
  if (failures.length === FD_LEAGUES.length && failures.every((f) => isAuthError(f.err))) {
    error = "Clé football-data.org refusée : vérifie FOOTBALL_DATA_API_KEY dans .env.local";
  } else if (failures.length || failedCups.length) {
    error = `Données foot indisponibles pour : ${[...failures.map((f) => f.league.name), ...failedCups.map((l) => l.name)].join(", ")}`;
  }
  if (el.error) error = error ? `${error} · ${el.error}` : el.error;
  return { data, error };
}

/** Tous les matchs d'une coupe, pour dessiner son arbre */
export async function getCupMatches(code: string): Promise<Match[]> {
  const league = FOOT_LEAGUES.find((l) => l.code === code)!;
  const { data } = await getFootballMatches();
  if (league.domestic) return (await loadNationalCup(league, data)).all;
  const cups = new Set(FOOT_LEAGUES.filter((l) => l.cup).map((l) => l.code));
  return linkEspnTeams(
    await getEspnCup(code),
    data.filter((m) => !cups.has(m.league)),
  );
}

interface FdStandings {
  standings?: {
    type: string;
    table: {
      position: number;
      team: FdTeam;
      playedGames: number;
      won: number;
      draw: number;
      lost: number;
      goalDifference: number;
      points: number;
    }[];
  }[];
}

async function fetchStandings(code: string, token: string): Promise<StandingRow[]> {
  const json = await throttled(() =>
    fetchJson<FdStandings>(`${BASE_URL}/competitions/${code}/standings`, {
      headers: { "X-Auth-Token": token },
      label: `football-data.org ${code} (classement)`,
      maxWaitMs: 20_000,
      onHeaders: readRateLimit,
    }),
  );
  const table = json.standings?.find((s) => s.type === "TOTAL")?.table;
  if (!table) throw new Error(`football-data.org ${code} (classement) : réponse inattendue`);
  return table.flatMap((r) => {
    const team = toTeam(r.team, code);
    if (!team) return [];
    return [
      {
        position: r.position,
        team: { ...team, ...footballColors(Number(r.team.id), null) },
        played: r.playedGames,
        won: r.won,
        drawn: r.draw,
        lost: r.lost,
        goalDiff: r.goalDifference,
        points: r.points,
      },
    ];
  });
}

/** Ajoute les places qualificatives (ESPN) ; sans réponse, le classement s'affiche sans liserés */
async function withZones(code: string, rows: StandingRow[]): Promise<StandingRow[]> {
  try {
    const zones = await getZones(code);
    return rows.map((r) => ({ ...r, zone: zones.get(r.position) ?? null }));
  } catch (err) {
    console.error(err);
    return rows;
  }
}

/** Classement ESPN de la Ligue Europa, avec les clubs reliés à ceux des matchs */
async function europaStandings(): Promise<StandingRow[]> {
  const [{ rows, teams }, { data }] = await Promise.all([getEuropaStandings(), getFootballMatches()]);
  const linked = findLinkedTeams(
    teams,
    data.filter((m) => m.league !== EL_CODE && !NATIONAL_CUPS.some((l) => l.code === m.league)),
  );
  return rows.map((r) => ({ ...r, team: linked.get(r.team.id) ?? r.team }));
}

export async function getFootballStandings(code: string): Promise<StandingsResponse> {
  const league = FOOT_LEAGUES.find((l) => l.code === code && !l.espn);
  if (!league) return { data: [], error: "Compétition inconnue" };
  const token = process.env.FOOTBALL_DATA_API_KEY?.trim();
  if (code !== EL_CODE && !token) return { data: [], error: "Clé football-data.org manquante : le classement ne peut pas être chargé" };

  const key = `standings:${code}`;
  try {
    const recent = recentErrors.get(key);
    if (recent && recent.until > Date.now()) throw recent.err;
    const data = await savedStandings(code, async () =>
      code === EL_CODE ? europaStandings() : withZones(code, await fetchStandings(code, token!)),
    );
    recentErrors.delete(key);
    return { data, error: null };
  } catch (err) {
    console.error(err);
    if (!recentErrors.has(key) || recentErrors.get(key)!.until <= Date.now()) recentErrors.set(key, { err, until: Date.now() + ERROR_TTL });
    return { data: [], error: `Classement ${league.name} indisponible pour le moment` };
  }
}
