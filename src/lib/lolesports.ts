import "server-only";
import { cached } from "./cache";
import { fetchJson } from "./http";
import { LOL_INTERNATIONAL, LOL_LEAGUES, LOL_OTHER } from "./leagues";
import { lolColors } from "./teamColors";
import type { League, Match, MatchStatus, SourceResult, Team } from "./types";

/**
 * Source LoL : l'API utilisée par le site lolesports.com (non officielle).
 * La clé ci-dessous est la clé publique embarquée dans le site ; elle peut
 * être remplacée via LOLESPORTS_API_KEY si Riot la change.
 *
 * Testé le 05/12/2026 : getLeagues et getSchedule répondent (LEC, LCK, LPL).
 * Une page de getSchedule contient ~80 matchs, triés par date ; la page
 * "courante" est centrée sur aujourd'hui, et pages.older / pages.newer
 * permettent de remonter ou d'avancer dans le temps.
 *
 * Les compétitions internationales (First Stand, MSI, EWC, Worlds) sont
 * demandées à part : mêlées aux championnats, il faudrait bien plus de pages
 * pour remonter une saison entière. Une nouvelle édition apparaît d'elle-même
 * dès que Riot publie son calendrier.
 */
const BASE_URL = "https://esports-api.lolesports.com/persisted/gw";
const PUBLIC_KEY = "0TvQnueqKa5mxJntVWt0w4LpLfEkrV1Ta8rQBb9Z";
const TTL = 5 * 60 * 1000;
/** Pages plus anciennes à charger (≈ 80 matchs chacune, soit plusieurs mois d'historique) */
const OLDER_PAGES = 3;
/** Idem pour l'international : 2 pages couvrent plus d'un an */
const INTERNATIONAL_OLDER_PAGES = 2;
/** Au-delà d'un an, les matchs internationaux sont écartés (équipes disparues depuis) */
const INTERNATIONAL_MAX_AGE = 365 * 86_400_000;
/** Pages plus récentes à charger (calendrier à venir) */
const NEWER_PAGES = 2;

type LolLeague = League & { slug: string; id: string };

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

async function fetchSchedule(leagues: LolLeague[], pageToken?: string): Promise<Schedule> {
  const params = new URLSearchParams({
    hl: "fr-FR",
    leagueId: leagues.map((l) => l.id).join(","),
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
  const league = [...LOL_LEAGUES, ...LOL_INTERNATIONAL].find((l) => l.slug === e.league.slug);
  if (!league) return null;
  const [a, b] = e.match.teams;
  // À l'international, le championnat de l'équipe est retrouvé ensuite (withHomeLeagues)
  const teamLeague = league.cup ? LOL_OTHER.code : league.code;
  const home = toTeam(a, teamLeague);
  const away = toTeam(b, teamLeague);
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
async function followPages(leagues: LolLeague[], token: string | null, max: number, dir: "older" | "newer"): Promise<LolEvent[]> {
  const events: LolEvent[] = [];
  for (let i = 0; i < max && token; i++) {
    try {
      const page = await fetchSchedule(leagues, token);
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
async function loadMatches(leagues: LolLeague[], olderPages: number): Promise<Match[]> {
  const current = await fetchSchedule(leagues);
  const [older, newer] = await Promise.all([
    followPages(leagues, current.pages.older, olderPages, "older"),
    followPages(leagues, current.pages.newer, NEWER_PAGES, "newer"),
  ]);

  const byId = new Map<string, Match>();
  for (const e of [...older, ...current.events, ...newer]) {
    const m = toMatch(e);
    if (m) byId.set(m.id, m);
  }
  return [...byId.values()];
}

/** Dans les matchs internationaux, remet à chaque équipe le championnat où elle joue. */
function withHomeLeagues(international: Match[], domestic: Match[]): Match[] {
  const leagueOf = new Map<string, string>();
  for (const m of domestic) for (const { team } of [m.home, m.away]) leagueOf.set(team.id, team.league);
  const fix = (team: Team): Team => ({ ...team, league: leagueOf.get(team.id) ?? team.league });
  return international.map((m) => ({
    ...m,
    home: { ...m.home, team: fix(m.home.team) },
    away: { ...m.away, team: fix(m.away.team) },
  }));
}

export async function getLolMatches(): Promise<SourceResult<Match[]>> {
  const [domestic, international] = await Promise.allSettled([
    cached("lol:schedule", TTL, () => loadMatches(LOL_LEAGUES, OLDER_PAGES)),
    cached("lol:international", TTL, () => loadMatches(LOL_INTERNATIONAL, INTERNATIONAL_OLDER_PAGES)),
  ]);
  for (const r of [domestic, international]) if (r.status === "rejected") console.error(r.reason);

  const leagues = domestic.status === "fulfilled" ? domestic.value : [];
  const since = Date.now() - INTERNATIONAL_MAX_AGE;
  const cups = (international.status === "fulfilled" ? international.value : []).filter(
    (m) => Date.parse(m.startTime) >= since,
  );
  const error =
    domestic.status === "fulfilled"
      ? international.status === "fulfilled"
        ? null
        : "Compétitions internationales LoL indisponibles pour le moment"
      : "Données LoL Esports indisponibles pour le moment";

  return { data: [...leagues, ...withHomeLeagues(cups, leagues)], error };
}
