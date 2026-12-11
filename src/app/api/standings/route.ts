import { getFootballStandings } from "@/lib/football";
import { demoStandings, isDemo } from "@/lib/demo";
import type { StandingsResponse } from "@/lib/types";
import { connection, type NextRequest } from "next/server";

/** Classement d'une compétition de foot : /api/standings?league=FL1 */
export async function GET(request: NextRequest) {
  await connection();
  const code = request.nextUrl.searchParams.get("league") ?? "";

  if (isDemo()) {
    const data = demoStandings(code);
    return Response.json({ data, error: data.length ? null : "Pas de classement dans la démo pour cette compétition" } satisfies StandingsResponse);
  }

  return Response.json((await getFootballStandings(code)) satisfies StandingsResponse);
}
