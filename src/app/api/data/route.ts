import { getFootballMatches } from "@/lib/football";
import { getLolMatches } from "@/lib/lolesports";
import { getF1Data } from "@/lib/f1";
import type { F1Data, Match, Team } from "@/lib/types";
import { connection } from "next/server";

export interface DataResponse {
  matches: Match[];
  teams: Team[];
  /** Formule 1 : séances, pilotes, écuries et classements (à part des matchs) */
  f1: F1Data;
  errors: string[];
  updatedAt: string;
}

function teamsFrom(matches: Match[]): Team[] {
  const byId = new Map<string, Team>();
  for (const m of matches) {
    byId.set(m.home.team.id, m.home.team);
    byId.set(m.away.team.id, m.away.team);
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, "fr"));
}

export async function GET() {
  await connection();

  const [foot, lol, f1] = await Promise.all([getFootballMatches(), getLolMatches(), getF1Data()]);
  const matches = [...foot.data, ...lol.data].sort((a, b) => a.startTime.localeCompare(b.startTime));
  return Response.json({
    matches,
    teams: teamsFrom(matches),
    f1: f1.data,
    errors: [foot.error, lol.error, f1.error].filter((e): e is string => !!e),
    updatedAt: new Date().toISOString(),
  } satisfies DataResponse);
}
