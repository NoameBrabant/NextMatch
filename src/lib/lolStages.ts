import "server-only";
import { cached } from "./cache";
import { fetchJson } from "./http";
import { getLolMatches } from "./lolesports";
import { lolColors } from "./teamColors";
import type { BracketNode, BracketResponse, League, LolRankRow, Match, Team, TournamentBracket } from "./types";

/**
 * Phases d'une compétition LoL (API de lolesports.com) : `getStandings` donne, pour
 * chaque phase, soit un classement (saison régulière), soit la liste de ses matchs.
 * L'API ne dit pas comment ces matchs s'enchaînent : on le déduit des résultats.
 */
const BASE_URL = "https://esports-api.lolesports.com/persisted/gw";
const PUBLIC_KEY = "0TvQnueqKa5mxJntVWt0w4LpLfEkrV1Ta8rQBb9Z";
const TOURNAMENTS_TTL = 24 * 60 * 60 * 1000;
const STAGES_TTL = 5 * 60 * 1000;
/** Marge autour des dates d'un tournoi pour y rattacher un match */
const MARGIN = 3 * 86_400_000;

interface Tournament {
  id: string;
  startDate: string;
  endDate: string;
}

interface ApiTeam {
  name: string;
  code: string;
  image: string | null;
  result?: { outcome: "win" | "loss" | "tie" | null; gameWins: number } | null;
  record?: { wins: number; losses: number } | null;
}

interface ApiMatch {
  id: string;
  state: string;
  teams: ApiTeam[];
}

interface ApiStage {
  name: string;
  sections: { name: string; matches?: ApiMatch[]; rankings?: { ordinal: number; teams: ApiTeam[] }[] }[];
}

async function get<T>(path: string): Promise<T> {
  const json = await fetchJson<{ data?: T }>(`${BASE_URL}/${path}`, {
    headers: { "x-api-key": process.env.LOLESPORTS_API_KEY?.trim() || PUBLIC_KEY },
    label: "lolesports",
  });
  if (!json.data) throw new Error("lolesports : réponse inattendue");
  return json.data;
}

/** Le tournoi qui contient la date demandée ; sinon le dernier commencé */
async function findTournament(leagueId: string, date: string | null): Promise<Tournament | undefined> {
  const list = await cached(`lol:tournaments:${leagueId}`, TOURNAMENTS_TTL, async () => {
    const data = await get<{ leagues: { tournaments: Tournament[] }[] }>(`getTournamentsForLeague?hl=fr-FR&leagueId=${leagueId}`);
    return [...(data.leagues[0]?.tournaments ?? [])].sort((a, b) => b.startDate.localeCompare(a.startDate));
  });
  const at = date ? Date.parse(date) : NaN;
  const containing = list.find((t) => at >= Date.parse(t.startDate) - MARGIN && at <= Date.parse(t.endDate) + MARGIN);
  return containing ?? list.find((t) => Date.parse(t.startDate) <= Date.now()) ?? list.at(-1);
}

function toTeam(t: ApiTeam, known: Map<string, Team>): Team | null {
  if (!t.code || t.code === "TBD") return null;
  const id = `lol-${t.code}`;
  return (
    known.get(id) ?? {
      id,
      sport: "lol",
      name: t.name,
      shortName: t.code,
      logo: t.image?.replace(/^http:\/\//, "https://") ?? null,
      league: "LOL-INTL",
      ...lolColors(t.code),
    }
  );
}

/**
 * Matchs d'une phase à élimination, rangés par tour : un match vient après ceux
 * déjà joués par ses équipes. Les traits partent des matchs que ces équipes ont gagnés.
 */
function toNodes(matches: ApiMatch[], known: Map<string, Team>, schedule: Map<string, Match>): BracketNode[] {
  const depthOf = new Map<string, number>();
  const last = new Map<string, { node: BracketNode; won: boolean }>();
  const nodes = matches.map((m) => {
    const sides = m.teams.slice(0, 2).map((t) => ({
      team: toTeam(t, known),
      score: m.state === "unstarted" || t.result == null ? null : String(t.result.gameWins),
      winner: t.result?.outcome === "win",
    }));
    const before = sides.flatMap((s) => (s.team && last.has(s.team.id) ? [last.get(s.team.id)!] : []));
    const depth = Math.max(-1, ...before.map((b) => depthOf.get(b.node.id)!)) + 1;
    depthOf.set(m.id, depth);
    const node: BracketNode = {
      id: m.id,
      round: "",
      startTime: schedule.get(`lol-${m.id}`)?.startTime ?? null,
      timeTbd: false,
      sides,
      from: [...new Set(before.filter((b) => b.won).map((b) => b.node.id))],
    };
    for (const s of sides) if (s.team) last.set(s.team.id, { node, won: s.winner });
    return node;
  });

  // Nom de chaque tour : celui du calendrier s'il est propre à ce tour, sinon « Tour N »
  const depths = [...new Set(depthOf.values())].sort((a, b) => a - b);
  const blocks = depths.map((d) => {
    const names = new Set(nodes.filter((n) => depthOf.get(n.id) === d).map((n) => schedule.get(`lol-${n.id}`)?.round ?? null));
    return names.size === 1 ? [...names][0] : null;
  });
  const names = blocks.map((b, i) => (b && blocks.indexOf(b) === blocks.lastIndexOf(b) ? b : `Tour ${i + 1}`));

  return depths.flatMap((d, i) => nodes.filter((n) => depthOf.get(n.id) === d).map((n) => ({ ...n, round: names[i] })));
}

export async function getLolStages(league: League & { id: string }, date: string | null): Promise<BracketResponse> {
  try {
    const tournament = await findTournament(league.id, date);
    if (!tournament) return { data: [], error: "Aucune édition connue", title: league.name };
    const title = `${league.name} ${tournament.startDate.slice(0, 4)}`;
    const [stages, { data: matches }] = await Promise.all([
      cached(`lol:stages:${tournament.id}`, STAGES_TTL, async () => {
        const data = await get<{ standings: { stages: ApiStage[] }[] }>(`getStandings?hl=fr-FR&tournamentId=${tournament.id}`);
        return data.standings.flatMap((s) => s.stages);
      }),
      getLolMatches(),
    ]);
    const schedule = new Map(matches.map((m) => [m.id, m]));
    const known = new Map(matches.flatMap((m) => [m.home.team, m.away.team].map((t) => [t.id, t] as const)));

    const data = stages.flatMap((stage) =>
      stage.sections.flatMap((section): TournamentBracket[] => {
        const list = section.matches ?? [];
        const table: LolRankRow[] = (section.rankings ?? []).flatMap((r) =>
          r.teams.flatMap((t) => {
            const team = toTeam(t, known);
            return team ? [{ position: r.ordinal, team, wins: t.record?.wins ?? 0, losses: t.record?.losses ?? 0 }] : [];
          }),
        );
        if (!list.length && !table.length) return [];
        const name = stage.sections.length > 1 ? section.name : stage.name;
        return [
          {
            name,
            matches: table.length ? [] : toNodes(list, known, schedule),
            table: table.length ? table : undefined,
            matchIds: list.map((m) => `lol-${m.id}`),
          },
        ];
      }),
    );
    return { data, error: data.length ? null : "Pas encore de phase publiée pour cette édition", title };
  } catch (err) {
    console.error(err);
    return { data: [], error: `${league.name} indisponible pour le moment`, title: league.name };
  }
}
