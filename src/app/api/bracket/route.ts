import { getCompetition } from "@/lib/brackets";
import { isDemo } from "@/lib/demo";
import type { BracketResponse, Sport } from "@/lib/types";
import { connection, type NextRequest } from "next/server";

/**
 * Arbre d'une compétition : /api/bracket?sport=foot&key=CL, ?sport=lol&key=LEC&date=…
 * ou ?sport=rl&key=<page Liquipedia>
 */
export async function GET(request: NextRequest) {
  await connection();
  if (isDemo()) return Response.json({ data: [], error: "Pas d'arbre dans la démo" } satisfies BracketResponse);
  const params = request.nextUrl.searchParams;
  const sport = (params.get("sport") ?? "") as Sport;
  return Response.json((await getCompetition(sport, params.get("key") ?? "", params.get("date"))) satisfies BracketResponse);
}
