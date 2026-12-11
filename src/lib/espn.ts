import "server-only";
import { cached } from "./cache";
import { fetchJson } from "./http";
import { FOOT_LEAGUES } from "./leagues";
import type { Match, MatchStatus, StandingRow, Team, Zone } from "./types";

/**
 * Source Ligue Europa et coupes nationales : l'API publique d'ESPN (sans clé), car
 * ces compétitions ne sont pas dans le tier gratuit de football-data.org.
 * `scoreboard?dates=AAAA` renvoie tous les matchs d'une année civile : la saison
 * courante tient donc en 2 requêtes, mises en cache 10 minutes.
 * Les clubs ont des ids ESPN : `football.ts` les relie ensuite aux clubs
 * football-data.org (par le nom) pour qu'un club suivi garde un seul id.
 */
const BASE_URL = "https://site.api.espn.com/apis/site/v2/sports/soccer";
const TTL = 10 * 60 * 1000;
const STANDINGS_URL = "https://site.api.espn.com/apis/v2/sports/soccer";
const STANDINGS_TTL = 15 * 60 * 1000;

export const EL_CODE = "EL";
const EL_SLUG = "uefa.europa";

interface EspnTeam {
  id: string;
  abbreviation?: string;
  displayName: string;
  shortDisplayName?: string;
  color?: string;
  alternateColor?: string;
  logo?: string;
}

interface EspnCompetitor {
  homeAway: "home" | "away";
  winner?: boolean;
  score?: string;
  shootoutScore?: number;
  team: EspnTeam;
}

interface EspnEvent {
  id: string;
  date: string;
  season?: { slug?: string };
  status: { type: { name: string; state: "pre" | "in" | "post"; completed: boolean } };
  competitions: { competitors: EspnCompetitor[]; leg?: { value: number } }[];
}

interface EspnScoreboard {
  leagues?: { season?: { startDate?: string; endDate?: string } }[];
  events?: EspnEvent[];
}

/** Phases (champ season.slug d'ESPN) */
const STAGE_LABEL: Record<string, string> = {
  "league-phase": "Phase de ligue",
  "knockout-round-playoffs": "Barrages",
  "preliminary-round": "Tour préliminaire",
  "qualifying-round": "Tour préliminaire",
  "first-round": "1er tour",
  "second-round": "2e tour",
  "third-round": "3e tour",
  "fourth-round": "4e tour",
  "fifth-round": "5e tour",
  "sixth-round": "6e tour",
  "seventh-round": "7e tour",
  "eighth-round": "8e tour",
  "round-of-64": "32es de finale",
  "round-of-32": "Seizièmes de finale",
  "round-of-16": "Huitièmes de finale",
  quarterfinals: "Quarts de finale",
  semifinals: "Demi-finales",
  final: "Finale",
};

/** Infos ESPN gardées pour relier le club à football-data.org */
export interface EspnTeamInfo {
  displayName: string;
  shortName: string;
  abbreviation: string | null;
}

export interface EspnMatches {
  matches: Match[];
  /** Clé : id de l'équipe dans l'app (`foot-espn-123`) */
  teams: Map<string, EspnTeamInfo>;
}

function toStatus(t: EspnEvent["status"]["type"]): MatchStatus | null {
  if (t.state === "in") return "live";
  if (t.state === "post") return t.completed ? "finished" : null; // reporté, annulé
  return /POSTPONED|CANCELED|CANCELLED|SUSPENDED/.test(t.name) ? null : "upcoming";
}

function hex(c: string | undefined): string | null {
  return c && /^[0-9a-f]{6}$/i.test(c) ? `#${c.toUpperCase()}` : null;
}

function toTeam(t: EspnTeam, league = EL_CODE): Team {
  // Tour pas encore tiré ou joué : ESPN annonce « TBD Home » / « TBD Away »
  if (/^TBD\b/.test(t.displayName)) {
    return { id: "foot-TBD", sport: "foot", name: "À déterminer", shortName: "TBD", logo: null, league, placeholder: true };
  }
  return {
    id: `foot-espn-${t.id}`,
    sport: "foot",
    name: t.displayName,
    shortName: t.shortDisplayName ?? t.abbreviation ?? t.displayName,
    logo: t.logo ?? null,
    league,
    color: hex(t.color),
    colorSecondary: hex(t.alternateColor),
  };
}

function score(c: EspnCompetitor, status: MatchStatus): number | null {
  if (status === "upcoming" || c.score == null) return null;
  const n = Number(c.score);
  return Number.isFinite(n) ? n : null;
}

function mapEvents(json: EspnScoreboard, into: EspnMatches, code: string, name: string) {
  const season = json.leagues?.[0]?.season;
  for (const e of json.events ?? []) {
    // dates=AAAA couvre l'année civile : on ne garde que la saison en cours
    if (season?.startDate && e.date < season.startDate) continue;
    if (season?.endDate && e.date > season.endDate) continue;
    const comp = e.competitions?.[0];
    const home = comp?.competitors.find((c) => c.homeAway === "home");
    const away = comp?.competitors.find((c) => c.homeAway === "away");
    const status = toStatus(e.status.type);
    if (!comp || !home || !away || !status) continue;

    const stage = e.season?.slug ? STAGE_LABEL[e.season.slug] : undefined;
    const leg = comp.leg?.value && stage && stage !== "Finale" ? ` (${comp.leg.value === 1 ? "aller" : "retour"})` : "";
    const side = (c: EspnCompetitor) => {
      const team = toTeam(c.team, code);
      into.teams.set(team.id, {
        displayName: c.team.displayName,
        shortName: c.team.shortDisplayName ?? c.team.displayName,
        abbreviation: c.team.abbreviation ?? null,
      });
      return { team, score: score(c, status), winner: status === "finished" && !!c.winner };
    };

    into.matches.push({
      id: `foot-espn-${e.id}`,
      sport: "foot",
      league: code,
      leagueName: name,
      round: stage ? stage + leg : null,
      startTime: new Date(e.date).toISOString(),
      status,
      bestOf: null,
      home: side(home),
      away: side(away),
    });
  }
}

/** Identifiants ESPN des coupes */
const CUP_SLUGS: Record<string, string> = {
  CL: "uefa.champions",
  EL: EL_SLUG,
  ...Object.fromEntries(FOOT_LEAGUES.flatMap((l) => (l.espn ? [[l.code, l.espn]] : []))),
};

/** Tous les matchs de la saison en cours d'une coupe (de juillet à juin : deux années civiles) */
export async function getEspnCup(code: string): Promise<EspnMatches> {
  const slug = CUP_SLUGS[code];
  const name = FOOT_LEAGUES.find((l) => l.code === code)?.name ?? code;
  const now = new Date();
  const first = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  const fetchYear = (year: number) =>
    fetchJson<EspnScoreboard>(`${BASE_URL}/${slug}/scoreboard?dates=${year}&limit=1000`, { label: `ESPN (${name})` });
  const years = await cached(`espn:${slug}:${first}`, TTL, () => Promise.all([fetchYear(first), fetchYear(first + 1)]));
  const out: EspnMatches = { matches: [], teams: new Map() };
  for (const json of years) mapEvents(json, out, code, name);
  return out;
}

interface EspnStandings {
  children?: {
    standings?: {
      entries?: { team: EspnTeam & { logos?: { href: string }[] }; note?: { description?: string }; stats: { name: string; value?: number }[] }[];
    };
  }[];
}

/** Compétitions de l'app → identifiants ESPN */
const STANDINGS_SLUGS: Record<string, string> = {
  PL: "eng.1",
  PD: "esp.1",
  SA: "ita.1",
  BL1: "ger.1",
  FL1: "fra.1",
  CL: "uefa.champions",
  EL: EL_SLUG,
};
const ZONES_TTL = 24 * 60 * 60 * 1000;

/** Libellés anglais d'ESPN → zones de l'app (le premier qui correspond gagne) */
const ZONE_PATTERNS: [RegExp, Zone][] = [
  [/round of 16/i, "last16"],
  [/unseeded/i, "playoff"],
  [/seeded/i, "playoffSeeded"],
  [/eliminated/i, "out"],
  [/champions league qualif/i, "uclQualif"],
  [/champions league/i, "ucl"],
  [/europa league/i, "uel"],
  [/conference league/i, "uecl"],
  [/relegation play/i, "relegationPlayoff"],
  [/relegat/i, "relegation"],
];

function toZone(description: string | undefined): Zone | null {
  return (description && ZONE_PATTERNS.find(([re]) => re.test(description))?.[1]) || null;
}

async function fetchStandingsJson(slug: string): Promise<EspnStandings> {
  const label = `ESPN (classement ${slug})`;
  const json = await fetchJson<EspnStandings>(`${STANDINGS_URL}/${slug}/standings`, { label });
  if (!json.children?.[0]?.standings?.entries) throw new Error(`${label} : réponse inattendue`);
  return json;
}

/** Ids (dans l'app) des clubs d'un championnat, tels qu'ESPN les connaît (cache 24 h) */
export async function getEspnClubIds(code: string): Promise<Set<string>> {
  const slug = STANDINGS_SLUGS[code];
  const json = await cached(`espn:zones:${slug}`, ZONES_TTL, () => fetchStandingsJson(slug));
  return new Set((json.children?.[0]?.standings?.entries ?? []).map((e) => `foot-espn-${e.team.id}`));
}

/** Position → zone, pour les classements lus ailleurs que sur ESPN (1 requête, cache 24 h) */
export async function getZones(code: string): Promise<Map<number, Zone>> {
  const slug = STANDINGS_SLUGS[code];
  const zones = new Map<number, Zone>();
  if (!slug) return zones;
  const json = await cached(`espn:zones:${slug}`, ZONES_TTL, () => fetchStandingsJson(slug));
  for (const e of json.children?.[0]?.standings?.entries ?? []) {
    const rank = e.stats.find((s) => s.name === "rank")?.value;
    const zone = toZone(e.note?.description);
    if (rank && zone) zones.set(rank, zone);
  }
  return zones;
}

export interface EspnStandingRows {
  rows: StandingRow[];
  /** Même clé que dans `EspnMatches.teams` */
  teams: Map<string, EspnTeamInfo>;
}

/** Classement de la phase de ligue de la Ligue Europa (1 requête, cache 15 min) */
export async function getEuropaStandings(): Promise<EspnStandingRows> {
  const json = await cached(`espn:${EL_SLUG}:standings`, STANDINGS_TTL, () => fetchStandingsJson(EL_SLUG));
  const out: EspnStandingRows = { rows: [], teams: new Map() };
  for (const e of json.children?.[0]?.standings?.entries ?? []) {
    const stat = (name: string) => e.stats.find((s) => s.name === name)?.value ?? 0;
    const team = toTeam({ ...e.team, logo: e.team.logos?.[0]?.href });
    out.teams.set(team.id, {
      displayName: e.team.displayName,
      shortName: e.team.shortDisplayName ?? e.team.displayName,
      abbreviation: e.team.abbreviation ?? null,
    });
    out.rows.push({
      position: stat("rank"),
      team,
      played: stat("gamesPlayed"),
      won: stat("wins"),
      drawn: stat("ties"),
      lost: stat("losses"),
      goalDiff: stat("pointDifferential"),
      points: stat("points"),
      zone: toZone(e.note?.description),
    });
  }
  out.rows.sort((a, b) => a.position - b.position);
  return out;
}
