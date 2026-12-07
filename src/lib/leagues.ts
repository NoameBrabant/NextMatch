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

/** Rocket League : les équipes suivies sont regroupées par région */
export const RL_LEAGUES: League[] = [
  { code: "RL-EU", name: "Rocket League Europe", sport: "rl" },
  { code: "RL-NA", name: "Rocket League Amérique du Nord", sport: "rl" },
];

/**
 * Les 10 équipes Rocket League suivies (5 EU, 5 NA), choisies sur la saison RLCS 2026 :
 * classement des Mondiaux de Fort Worth (sept. 2026) puis points RLCS de la saison.
 *  - NA : Spacestation (2e des Mondiaux), FUT (3-4e), Virtus.pro et NRG (5-6e),
 *    Shopify Rebellion (7-8e, 1re au classement NA).
 *  - EU : Karmine Corp (3-4e, 1re au classement EU), Gentle Mates (7-8e),
 *    Team Vitality et Man City (9-12e), Ninjas in Pyjamas (2e au classement EU).
 * `page` est le titre de la page de l'équipe sur Liquipedia (sert de filtre et d'id).
 * Les logos (miniatures 256 px tirées de Liquipedia, CC-BY-SA)
 * sont dans public/logos/rl/ : ils restent affichés même si Liquipedia ne répond pas.
 * logoDark : version pour le thème sombre, quand elle existe.
 */
export const RL_TEAMS: {
  page: string;
  league: "RL-EU" | "RL-NA";
  logo: string;
  logoDark?: string;
  color?: string;
  colorSecondary?: string;
}[] = [
  { page: "Karmine Corp", league: "RL-EU", logo: "/logos/rl/karmine-corp.png", logoDark: "/logos/rl/karmine-corp-dark.png", color: "#0B2A6F", colorSecondary: "#00B7FF" },
  { page: "Gentle Mates", league: "RL-EU", logo: "/logos/rl/gentle-mates.png", logoDark: "/logos/rl/gentle-mates-dark.png" },
  { page: "Team Vitality", league: "RL-EU", logo: "/logos/rl/team-vitality.png", logoDark: "/logos/rl/team-vitality-dark.png", color: "#FFE600", colorSecondary: "#111111" },
  { page: "Manchester City Esports", league: "RL-EU", logo: "/logos/rl/manchester-city.png", color: "#6CABDD", colorSecondary: "#1C2C5B" },
  { page: "Ninjas in Pyjamas", league: "RL-EU", logo: "/logos/rl/nip.png", logoDark: "/logos/rl/nip-dark.png" },
  { page: "Spacestation Gaming", league: "RL-NA", logo: "/logos/rl/spacestation.png" },
  { page: "FUT Esports", league: "RL-NA", logo: "/logos/rl/fut-esports.png", logoDark: "/logos/rl/fut-esports-dark.png" },
  { page: "Virtus.pro", league: "RL-NA", logo: "/logos/rl/virtus-pro.png", color: "#FF6B00", colorSecondary: "#111111" },
  { page: "NRG", league: "RL-NA", logo: "/logos/rl/nrg.png" },
  { page: "Shopify Rebellion", league: "RL-NA", logo: "/logos/rl/shopify-rebellion.png", logoDark: "/logos/rl/shopify-rebellion-dark.png", color: "#95BF47", colorSecondary: "#111111" },
];

export const ALL_LEAGUES: League[] = [...FOOT_LEAGUES, ...LOL_LEAGUES, ...RL_LEAGUES];

export function leagueName(code: string): string {
  return ALL_LEAGUES.find((l) => l.code === code)?.name ?? code;
}
