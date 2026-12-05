import "server-only";
import { cached } from "./cache";
import { FOOT_LEAGUES } from "./leagues";
import type { Match, MatchStatus, SourceResult, Team } from "./types";

/**
 * Source foot : football-data.org (v4).
 * Le tier gratuit couvre les 5 grands championnats, avec 10 requêtes / minute
 * et des scores légèrement différés. On fait 1 requête par championnat
 * (toute la saison), mise en cache 10 minutes.
 */
const BASE_URL = "https://api.football-data.org/v4";
const TTL = 10 * 60 * 1000;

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
      return "live";
    case "FINISHED":
    case "AWARDED":
      return "finished";
    default:
      return null; // reporté, annulé...
  }
}

async function fetchCompetition(code: string, token: string): Promise<Match[]> {
  const res = await fetch(`${BASE_URL}/competitions/${code}/matches`, {
    headers: { "X-Auth-Token": token },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`football-data.org ${code} : HTTP ${res.status}`);
  const json = (await res.json()) as { matches: FdMatch[] };
  const league = FOOT_LEAGUES.find((l) => l.code === code)!;

  const out: Match[] = [];
  for (const m of json.matches) {
    const status = toStatus(m.status);
    const home = toTeam(m.homeTeam, code);
    const away = toTeam(m.awayTeam, code);
    if (!status || !home || !away) continue;
    out.push({
      id: `foot-${m.id}`,
      sport: "foot",
      league: code,
      leagueName: league.name,
      round: m.matchday ? `Journée ${m.matchday}` : null,
      startTime: m.utcDate,
      status,
      bestOf: null,
      home: { team: home, score: m.score.fullTime.home, winner: m.score.winner === "HOME_TEAM" },
      away: { team: away, score: m.score.fullTime.away, winner: m.score.winner === "AWAY_TEAM" },
    });
  }
  return out;
}

export async function getFootballMatches(): Promise<SourceResult<Match[]>> {
  const token = process.env.FOOTBALL_DATA_API_KEY;
  if (!token) {
    return {
      data: [],
      error: "Clé football-data.org manquante : ajoute FOOTBALL_DATA_API_KEY dans .env.local",
    };
  }

  const results = await Promise.allSettled(
    FOOT_LEAGUES.map((l) => cached(`foot:${l.code}`, TTL, () => fetchCompetition(l.code, token))),
  );
  const data = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  const failed = results
    .map((r, i) => (r.status === "rejected" ? FOOT_LEAGUES[i].name : null))
    .filter(Boolean);
  return {
    data,
    error: failed.length ? `Données foot indisponibles pour : ${failed.join(", ")}` : null,
  };
}
