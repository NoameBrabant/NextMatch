import "server-only";
import { cached } from "./cache";
import { LOL_LEAGUES } from "./leagues";
import type { Match, MatchStatus, SourceResult, Team } from "./types";

/**
 * Source LoL : l'API utilisée par le site lolesports.com (non officielle).
 * La clé ci-dessous est la clé publique embarquée dans le site ; elle peut
 * être remplacée via LOLESPORTS_API_KEY si Riot la change.
 */
const BASE_URL = "https://esports-api.lolesports.com/persisted/gw";
const PUBLIC_KEY = "0TvQnueqKa5mxJntVWt0w4LpLfEkrV1Ta8rQBb9Z";
const TTL = 5 * 60 * 1000;

interface LolTeam {
  name: string;
  code: string;
  image: string | null;
  result: { outcome: "win" | "loss" | "tie" | null; gameWins: number } | null;
}

interface LolEvent {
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

interface ScheduleResponse {
  data: {
    schedule: {
      pages: { older: string | null; newer: string | null };
      events: LolEvent[];
    };
  };
}

async function fetchSchedule(pageToken?: string): Promise<ScheduleResponse["data"]["schedule"]> {
  const params = new URLSearchParams({
    hl: "fr-FR",
    leagueId: LOL_LEAGUES.map((l) => l.id).join(","),
  });
  if (pageToken) params.set("pageToken", pageToken);
  const res = await fetch(`${BASE_URL}/getSchedule?${params}`, {
    headers: { "x-api-key": process.env.LOLESPORTS_API_KEY ?? PUBLIC_KEY },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`lolesports getSchedule : HTTP ${res.status}`);
  const json = (await res.json()) as ScheduleResponse;
  return json.data.schedule;
}

function toStatus(s: LolEvent["state"]): MatchStatus {
  if (s === "completed") return "finished";
  if (s === "inProgress") return "live";
  return "upcoming";
}

function toTeam(t: LolTeam, league: string): Team | null {
  if (!t.code || t.code === "TBD" || t.name === "TBD") return null;
  return {
    id: `lol-${t.code}`,
    sport: "lol",
    name: t.name,
    shortName: t.code,
    logo: t.image,
    league,
  };
}

function toMatch(e: LolEvent): Match | null {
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

/** Récupère la page courante + quelques pages plus anciennes / plus récentes. */
async function loadAll(): Promise<Match[]> {
  const current = await fetchSchedule();
  const events = [...current.events];

  let older = current.pages.older;
  for (let i = 0; i < 3 && older; i++) {
    const page = await fetchSchedule(older);
    events.push(...page.events);
    older = page.pages.older;
  }
  let newer = current.pages.newer;
  for (let i = 0; i < 2 && newer; i++) {
    const page = await fetchSchedule(newer);
    events.push(...page.events);
    newer = page.pages.newer;
  }

  const byId = new Map<string, Match>();
  for (const e of events) {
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
