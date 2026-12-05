import { getFootballMatches } from "@/lib/football";
import { getLolMatches } from "@/lib/lolesports";
import { demoMatches } from "@/lib/demo";
import type { Match, Team } from "@/lib/types";
import { connection } from "next/server";

export interface DataResponse {
  matches: Match[];
  teams: Team[];
  errors: string[];
  demo: boolean;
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

  if (process.env.DEMO_MODE === "1") {
    const matches = demoMatches();
    return Response.json({
      matches,
      teams: teamsFrom(matches),
      errors: [],
      demo: true,
      updatedAt: new Date().toISOString(),
    } satisfies DataResponse);
  }

  const [foot, lol] = await Promise.all([getFootballMatches(), getLolMatches()]);
  const matches = [...foot.data, ...lol.data].sort((a, b) => a.startTime.localeCompare(b.startTime));
  return Response.json({
    matches,
    teams: teamsFrom(matches),
    errors: [foot.error, lol.error].filter((e): e is string => !!e),
    demo: false,
    updatedAt: new Date().toISOString(),
  } satisfies DataResponse);
}
