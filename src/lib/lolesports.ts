import "server-only";
import { cached } from "./cache";
import { fetchJson } from "./http";
import { LOL_LEAGUES } from "./leagues";
import { lolColors } from "./teamColors";
import type { Match, MatchStatus, SourceResult, Team } from "./types";

/**
 * Source LoL : l'API utilisée par le site lolesports.com (non officielle).
 * La clé ci-dessous est la clé publique embarquée dans le site ; elle peut
 * être remplacée via LOLESPORTS_API_KEY si Riot la change.
 *
 * Testé le 05/12/2026 : getLeagues et getSchedule répondent (LEC, LCK, LPL).
 * Une page de getSchedule contient ~80 matchs, triés par date ; la page
 * "courante" est centrée sur aujourd'hui, et pages.older / pages.newer
 * permettent de remonter ou d'avancer dans le temps.
 */
const BASE_URL = "https://esports-api.lolesports.com/persisted/gw";
const PUBLIC_KEY = "0TvQnueqKa5mxJntVWt0w4LpLfEkrV1Ta8rQBb9Z";
const TTL = 5 * 60 * 1000;
/** Pages plus anciennes à charger (≈ 80 matchs chacune, soit plusieurs mois d'historique) */
const OLDER_PAGES = 3;
/** Pages plus récentes à charger (calendrier à venir) */
const NEWER_PAGES = 2;

interface LolTeam {
  name: string;
  code: string;
  image: string | null;
  result: { outcome: "win" | "loss" | "tie" | null; gameWins: number } | null;
}

export interface LolEvent {
  startTime: string;
  state: "unstarted" | "inProgress" | "completed";
  type: string;
  blockName: string | null;
  league: { name: string; slug: string };
  match?: {
    id: string;
    teams: LolTeam[];
    strategy?: { type: string; count: number };
  };
}

interface Schedule {
  pages: { older: string | null; newer: string | null };
  events: LolEvent[];
}

async function fetchSchedule(pageToken?: string): Promise<Schedule> {
  const params = new URLSearchParams({
    hl: "fr-FR",
    leagueId: LOL_LEAGUES.map((l) => l.id).join(","),
  });
  if (pageToken) params.set("pageToken", pageToken);
  const json = await fetchJson<{ data?: { schedule?: Schedule } }>(`${BASE_URL}/getSchedule?${params}`, {
    headers: { "x-api-key": process.env.LOLESPORTS_API_KEY?.trim() || PUBLIC_KEY },
    label: "lolesports getSchedule",
  });
  const schedule = json.data?.schedule;
  if (!schedule || !Array.isArray(schedule.events)) {
    throw new Error("lolesports getSchedule : réponse inattendue");
  }
  return schedule;
}

function toStatus(s: LolEvent["state"]): MatchStatus {
  if (s === "completed") return "finished";
  if (s === "inProgress") return "live";
  return "upcoming";
}

/** Les logos sont servis en http:// par l'API ; on force https. */
function secureUrl(url: string | null): string | null {
  return url ? url.replace(/^http:\/\//, "https://") : null;
}

function toTeam(t: LolTeam, league: string): Team | null {
  if (!t.code || t.code === "TBD" || t.name === "TBD") return null;
  return {
    id: `lol-${t.code}`,
    sport: "lol",
    name: t.name,
    shortName: t.code,
    logo: secureUrl(t.image),
    league,
    ...lolColors(t.code),
  };
}

export function toMatch(e: LolEvent): Match | null {
  if (e.type !== "match" || !e.match || e.match.teams.length !== 2) return null;
  const league = LOL_LEAGUES.find((l) => l.slug === e.league.slug);
  if (!league) return null;
  const [a, b] = e.match.teams;
  const home = toTeam(a, league.code);
  const away = toTeam(b, league.code);
  if (!home || !away) return null;
  const status = toStatus(e.state);
  return {
    id: `lol-${e.match.id}`,
    sport: "lol",
    league: league.code,
    leagueName: league.name,
    round: e.blockName,
    startTime: e.startTime,
    status,
    bestOf: e.match.strategy?.count ?? null,
    home: {
      team: home,
      score: status === "upcoming" ? null : (a.result?.gameWins ?? null),
      winner: a.result?.outcome === "win",
    },
    away: {
      team: away,
      score: status === "upcoming" ? null : (b.result?.gameWins ?? null),
      winner: b.result?.outcome === "win",
    },
  };
}

/** Suit les pages dans une direction ; s'arrête sans erreur si une page échoue. */
async function followPages(token: string | null, max: number, dir: "older" | "newer"): Promise<LolEvent[]> {
  const events: LolEvent[] = [];
  for (let i = 0; i < max && token; i++) {
    try {
      const page = await fetchSchedule(token);
      events.push(...page.events);
      token = page.pages[dir];
    } catch (err) {
      console.error(err);
      break; // on garde ce qu'on a déjà
    }
  }
  return events;
}

/** Récupère la page courante + quelques pages plus anciennes / plus récentes. */
async function loadAll(): Promise<Match[]> {
  const current = await fetchSchedule();
  const [older, newer] = await Promise.all([
    followPages(current.pages.older, OLDER_PAGES, "older"),
    followPages(current.pages.newer, NEWER_PAGES, "newer"),
  ]);

  const byId = new Map<string, Match>();
  for (const e of [...older, ...current.events, ...newer]) {
    const m = toMatch(e);
    if (m) byId.set(m.id, m);
  }
  return [...byId.values()];
}

export async function getLolMatches(): Promise<SourceResult<Match[]>> {
  try {
    const data = await cached("lol:schedule", TTL, loadAll);
    return { data, error: null };
  } catch (err) {
    console.error(err);
    return { data: [], error: "Données LoL Esports indisponibles pour le moment" };
  }
}
