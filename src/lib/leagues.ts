import type { League } from "./types";

export const FOOT_LEAGUES: League[] = [
  { code: "PL", name: "Premier League", sport: "foot" },
  { code: "PD", name: "LaLiga", sport: "foot" },
  { code: "SA", name: "Serie A", sport: "foot" },
  { code: "BL1", name: "Bundesliga", sport: "foot" },
  { code: "FL1", name: "Ligue 1", sport: "foot" },
];

export const LOL_LEAGUES: (League & { slug: string; id: string })[] = [
  { code: "LEC", slug: "lec", id: "98767991302996019", name: "LEC", sport: "lol" },
  { code: "LCK", slug: "lck", id: "98767991310872058", name: "LCK", sport: "lol" },
  { code: "LPL", slug: "lpl", id: "98767991314006698", name: "LPL", sport: "lol" },
];

export const ALL_LEAGUES: League[] = [...FOOT_LEAGUES, ...LOL_LEAGUES];

export function leagueName(code: string): string {
  return ALL_LEAGUES.find((l) => l.code === code)?.name ?? code;
}
