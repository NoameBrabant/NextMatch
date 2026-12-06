import "server-only";
import { cached } from "./cache";
import { fetchJson, HttpError } from "./http";
import { FOOT_LEAGUES } from "./leagues";
import { footballColors, type TeamColors } from "./teamColors";
import type { Match, MatchStatus, SourceResult, Team } from "./types";

/**
 * Source foot : football-data.org (v4).
 * Le tier gratuit couvre les 5 grands championnats, avec 10 requêtes / minute
 * et des scores légèrement différés. On fait 1 requête par championnat
 * (toute la saison en cours : matchs passés + à venir), mise en cache 10 minutes,
 * soit 5 requêtes toutes les 10 minutes au maximum.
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
      round: m.matchday ? `Journée ${m.matchday}` : null,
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

async function loadCompetition(code: string, token: string): Promise<Match[]> {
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

function isAuthError(err: unknown): boolean {
  return err instanceof HttpError && (err.status === 400 || err.status === 401 || err.status === 403);
}

export async function getFootballMatches(): Promise<SourceResult<Match[]>> {
  const token = process.env.FOOTBALL_DATA_API_KEY?.trim();
  if (!token) {
    return {
      data: [],
      error: "Clé football-data.org manquante : ajoute FOOTBALL_DATA_API_KEY dans .env.local",
    };
  }

  const results = await Promise.allSettled(FOOT_LEAGUES.map((l) => loadCompetition(l.code, token)));
  const data = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  const failures = results
    .map((r, i) => (r.status === "rejected" ? { league: FOOT_LEAGUES[i].name, err: r.reason } : null))
    .filter((f): f is { league: string; err: unknown } => f !== null);

  for (const f of failures) console.error(f.err);

  if (!failures.length) return { data, error: null };
  if (failures.length === FOOT_LEAGUES.length && failures.every((f) => isAuthError(f.err))) {
    return {
      data,
      error: "Clé football-data.org refusée : vérifie FOOTBALL_DATA_API_KEY dans .env.local",
    };
  }
  return {
    data,
    error: `Données foot indisponibles pour : ${failures.map((f) => f.league).join(", ")}`,
  };
}
