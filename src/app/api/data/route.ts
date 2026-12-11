import { getFootballMatches } from "@/lib/football";
import { getLolMatches } from "@/lib/lolesports";
import { getF1Data } from "@/lib/f1";
import { getRlData } from "@/lib/rocketleague";
import { DEMO_FOLLOWED, demoData, isDemo } from "@/lib/demo";
import type { F1Data, Match, Team } from "@/lib/types";
import { connection } from "next/server";

export interface DataResponse {
  /** Foot, LoL et Rocket League */
  matches: Match[];
  teams: Team[];
  /** Formule 1 : séances, pilotes, écuries et classements (à part des matchs) */
  f1: F1Data;
  errors: string[];
  updatedAt: string;
  /** Mode démo : équipes à suivre d'office au premier lancement */
  demoFollowed?: string[];
}

/** Équipes vues dans les matchs, plus `extra` (prioritaires : équipes suivables même sans match) */
function teamsFrom(matches: Match[], extra: Team[] = []): Team[] {
  const byId = new Map<string, Team>();
  for (const m of matches) {
    for (const { team } of [m.home, m.away]) if (!team.placeholder) byId.set(team.id, team);
  }
  for (const t of extra) byId.set(t.id, t);
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, "fr"));
}

export async function GET() {
  await connection();

  if (isDemo()) {
    const { matches, f1 } = demoData();
    return Response.json({
      matches,
      teams: teamsFrom(matches),
      f1,
      errors: [],
      updatedAt: new Date().toISOString(),
      demoFollowed: DEMO_FOLLOWED,
    } satisfies DataResponse);
  }

  const [foot, lol, rl, f1] = await Promise.all([getFootballMatches(), getLolMatches(), getRlData(), getF1Data()]);
  const matches = [...foot.data, ...lol.data, ...rl.data.matches].sort((a, b) => a.startTime.localeCompare(b.startTime));
  return Response.json({
    matches,
    teams: teamsFrom(matches, rl.data.teams),
    f1: f1.data,
    errors: [foot.error, lol.error, rl.error, f1.error].filter((e): e is string => !!e),
    updatedAt: new Date().toISOString(),
  } satisfies DataResponse);
}
