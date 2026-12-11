import "server-only";
import { getCupMatches } from "./football";
import { getLolStages } from "./lolStages";
import { FOOT_LEAGUES, LOL_INTERNATIONAL, LOL_LEAGUES } from "./leagues";
import { getRlBracket } from "./rocketleague";
import type { BracketNode, BracketResponse, Match, MatchSide, Sport } from "./types";

/** Au-delà, un tour de coupe ne tient pas dans un arbre lisible (premiers tours entre amateurs) */
const MAX_TIES = 32;

/** Une confrontation de coupe : un match, ou l'aller et le retour réunis */
function toNode(round: string, legs: Match[]): BracketNode {
  const [first] = legs;
  const last = legs[legs.length - 1];
  const teams = [first.home.team, first.away.team];
  const sideIn = (m: Match, id: string): MatchSide => (m.home.team.id === id ? m.home : m.away);

  const totals = teams.map((t) => {
    const scores = legs.map((m) => sideIn(m, t.id).score).filter((s): s is number => s !== null);
    return scores.length ? scores.reduce((a, b) => a + b, 0) : null;
  });
  // Deux manches annoncées (« aller ») : pas de vainqueur avant le retour
  const decided = last.status === "finished" && (legs.length > 1 || !/\(aller\)/.test(first.round ?? ""));
  const winners = teams.map((t, i) => {
    if (!decided) return false;
    const other = totals[1 - i];
    if (legs.length > 1 && totals[i] !== null && other !== null && totals[i] !== other) return totals[i]! > other;
    // Un seul match, ou égalité au cumul : le vainqueur désigné (tirs au but compris)
    return sideIn(last, t.id).winner;
  });
  const current = legs.find((m) => m.status !== "finished") ?? last;

  return {
    id: first.id,
    round,
    startTime: current.startTime,
    timeTbd: !!current.timeTbd,
    sides: teams.map((team, i) => ({
      team: team.placeholder ? null : team,
      score: totals[i] === null ? null : String(totals[i]),
      winner: winners[i],
    })),
    from: [],
  };
}

/**
 * Relie chaque confrontation à celle du tour précédent dont le vainqueur y joue, et
 * range les tours précédents dans le même ordre pour que les traits ne se croisent pas.
 */
function linkRounds(columns: BracketNode[][]): BracketNode[] {
  for (let i = columns.length - 1; i > 0; i--) {
    const previous = columns[i - 1];
    const ordered: BracketNode[] = [];
    for (const node of columns[i]) {
      for (const { team } of node.sides) {
        const source = previous.find((p) => p.sides.some((s) => s.winner && !!team && s.team?.id === team.id));
        if (source && !ordered.includes(source)) {
          node.from.push(source.id);
          ordered.push(source);
        }
      }
    }
    columns[i - 1] = [...ordered, ...previous.filter((p) => !ordered.includes(p))];
  }
  return columns.flat();
}

async function footBracket(code: string, name: string): Promise<BracketResponse> {
  const matches = (await getCupMatches(code))
    .filter((m) => m.round && m.round !== "Phase de ligue")
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  // Tour → confrontation (les deux clubs) → matchs
  const rounds = new Map<string, Map<string, Match[]>>();
  for (const m of matches) {
    const round = m.round!.replace(/ \((aller|retour)\)$/, "");
    const ties = rounds.get(round) ?? new Map<string, Match[]>();
    const unknown = m.home.team.placeholder && m.away.team.placeholder;
    // Aucun des deux clubs connu : impossible d'apparier aller et retour, on ne garde que l'aller
    if (unknown && m.round!.endsWith("(retour)")) continue;
    const key = unknown ? m.id : [m.home.team.id, m.away.team.id].sort().join("~");
    ties.set(key, [...(ties.get(key) ?? []), m]);
    rounds.set(round, ties);
  }
  const columns = [...rounds]
    .filter(([, ties]) => ties.size <= MAX_TIES)
    .map(([round, ties]) => [...ties.values()].map((legs) => toNode(round, legs)));

  if (columns.length === 0) return { data: [], error: "La phase à élimination directe n'a pas encore commencé.", title: name };
  return { data: [{ matches: linkRounds(columns) }], error: null, title: name };
}

/** Arbre (et classements, en LoL) d'une compétition. `key` : code, ou page Liquipedia en Rocket League. */
export async function getCompetition(sport: Sport, key: string, date: string | null): Promise<BracketResponse> {
  if (sport === "rl") return getRlBracket(key);
  if (sport === "lol") {
    const league = [...LOL_LEAGUES, ...LOL_INTERNATIONAL].find((l) => l.code === key);
    return league ? getLolStages(league, date) : { data: [], error: "Compétition inconnue" };
  }
  const cup = FOOT_LEAGUES.find((l) => l.code === key && l.cup);
  if (sport !== "foot" || !cup) return { data: [], error: "Compétition inconnue" };
  try {
    return await footBracket(cup.code, cup.name);
  } catch (err) {
    console.error(err);
    return { data: [], error: `Arbre ${cup.name} indisponible pour le moment`, title: cup.name };
  }
}
