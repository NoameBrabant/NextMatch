import type { League } from "./types";

export const FOOT_LEAGUES: League[] = [
  { code: "PL", name: "Premier League", sport: "foot" },
  { code: "PD", name: "LaLiga", sport: "foot" },
  { code: "SA", name: "Serie A", sport: "foot" },
  { code: "BL1", name: "Bundesliga", sport: "foot" },
  { code: "FL1", name: "Ligue 1", sport: "foot" },
  { code: "CL", name: "Ligue des champions", sport: "foot", cup: true },
  // Pas dans le tier gratuit de football-data.org : lue sur ESPN (espn.ts)
  { code: "EL", name: "Ligue Europa", sport: "foot", cup: true },
  // Coupes nationales, lues sur ESPN. `domestic` : le championnat suivi du même pays
  { code: "CDF", name: "Coupe de France", sport: "foot", cup: true, espn: "fra.coupe_de_france", domestic: "FL1" },
  { code: "FAC", name: "FA Cup", sport: "foot", cup: true, espn: "eng.fa", domestic: "PL" },
  { code: "CDR", name: "Coupe du Roi", sport: "foot", cup: true, espn: "esp.copa_del_rey", domestic: "PD" },
  { code: "CIT", name: "Coupe d'Italie", sport: "foot", cup: true, espn: "ita.coppa_italia", domestic: "SA" },
  { code: "DFB", name: "Coupe d'Allemagne", sport: "foot", cup: true, espn: "ger.dfb_pokal", domestic: "BL1" },
];

export const LOL_LEAGUES: (League & { slug: string; id: string })[] = [
  { code: "LEC", slug: "lec", id: "98767991302996019", name: "LEC", sport: "lol" },
  { code: "LCK", slug: "lck", id: "98767991310872058", name: "LCK", sport: "lol" },
  { code: "LPL", slug: "lpl", id: "98767991314006698", name: "LPL", sport: "lol" },
];

/** Compétitions internationales LoL : les équipes restent rangées dans leur championnat */
export const LOL_INTERNATIONAL: (League & { slug: string; id: string })[] = [
  { code: "FIRST_STAND", slug: "first_stand", id: "113464388705111224", name: "First Stand", sport: "lol", cup: true },
  { code: "MSI", slug: "msi", id: "98767991325878492", name: "MSI", sport: "lol", cup: true },
  { code: "EWC", slug: "ewc_lol", id: "116838530616006090", name: "Esports World Cup", sport: "lol", cup: true },
  { code: "WORLDS", slug: "worlds", id: "98767975604431411", name: "Worlds", sport: "lol", cup: true },
];

/** Équipes vues seulement à l'international (Amériques, Pacifique…) */
export const LOL_OTHER: League = { code: "LOL-INTL", name: "LoL : autres régions", sport: "lol" };

/** Rocket League : les équipes suivies sont regroupées par région RLCS */
export const RL_LEAGUES: League[] = [
  { code: "RL-EU", name: "Rocket League Europe", sport: "rl" },
  { code: "RL-NA", name: "Rocket League Amérique du Nord", sport: "rl" },
  { code: "RL-SAM", name: "Rocket League Amérique du Sud", sport: "rl" },
  { code: "RL-MENA", name: "Rocket League Moyen-Orient et Afrique du Nord", sport: "rl" },
  { code: "RL-OCE", name: "Rocket League Océanie", sport: "rl" },
  { code: "RL-APAC", name: "Rocket League Asie-Pacifique", sport: "rl" },
  { code: "RL-SSA", name: "Rocket League Afrique subsaharienne", sport: "rl" },
];

/**
 * Les 24 équipes Rocket League suivies : les participants du Kick-Off de la
 * RLCS Club Championship 2027 (Londres, 9-13 déc. 2026), d'après Liquipedia.
 *  - 20 équipes invitées par le Partner Program, rangées dans la région où Epic
 *    les a inscrites (pas forcément celle de leur siège : FaZe en SAM, AG Global en EU…).
 *  - 4 qualifiées par les Open Qualifiers : Geekay (EU), M80 (NA), Team Vision (MENA), PCS Stride (SAM).
 * `page` est le titre de la page de l'équipe sur Liquipedia (sert de filtre et d'id).
 * Les logos (miniatures 256 px tirées de Liquipedia, CC-BY-SA)
 * sont dans public/logos/rl/ : ils restent affichés même si Liquipedia ne répond pas.
 * logoDark : version pour le thème sombre, quand elle existe.
 */
export const RL_TEAMS: {
  page: string;
  league: "RL-EU" | "RL-NA" | "RL-SAM" | "RL-MENA" | "RL-OCE" | "RL-APAC" | "RL-SSA";
  logo: string;
  logoDark?: string;
  color?: string;
  colorSecondary?: string;
}[] = [
  // Europe
  { page: "Karmine Corp", league: "RL-EU", logo: "/logos/rl/karmine-corp.png", logoDark: "/logos/rl/karmine-corp-dark.png", color: "#0B2A6F", colorSecondary: "#00B7FF" },
  { page: "Gentle Mates", league: "RL-EU", logo: "/logos/rl/gentle-mates.png", logoDark: "/logos/rl/gentle-mates-dark.png" },
  { page: "Team Vitality", league: "RL-EU", logo: "/logos/rl/team-vitality.png", logoDark: "/logos/rl/team-vitality-dark.png", color: "#FFE600", colorSecondary: "#111111" },
  { page: "Manchester City Esports", league: "RL-EU", logo: "/logos/rl/manchester-city.png", color: "#6CABDD", colorSecondary: "#1C2C5B" },
  { page: "Ninjas in Pyjamas", league: "RL-EU", logo: "/logos/rl/nip.png", logoDark: "/logos/rl/nip-dark.png" },
  { page: "Team Heretics", league: "RL-EU", logo: "/logos/rl/team-heretics.png" },
  { page: "All Gamers Global", league: "RL-EU", logo: "/logos/rl/all-gamers-global.png" },
  { page: "Geekay Esports", league: "RL-EU", logo: "/logos/rl/geekay-esports.png" },
  // Amérique du Nord
  { page: "Spacestation Gaming", league: "RL-NA", logo: "/logos/rl/spacestation.png" },
  { page: "FUT Esports", league: "RL-NA", logo: "/logos/rl/fut-esports.png", logoDark: "/logos/rl/fut-esports-dark.png" },
  { page: "NRG", league: "RL-NA", logo: "/logos/rl/nrg.png" },
  { page: "Shopify Rebellion", league: "RL-NA", logo: "/logos/rl/shopify-rebellion.png", logoDark: "/logos/rl/shopify-rebellion-dark.png", color: "#95BF47", colorSecondary: "#111111" },
  { page: "Gen.G Mobil1 Racing", league: "RL-NA", logo: "/logos/rl/geng.png" },
  { page: "M80", league: "RL-NA", logo: "/logos/rl/m80.png" },
  // Amérique du Sud
  { page: "FURIA", league: "RL-SAM", logo: "/logos/rl/furia.png" },
  { page: "FaZe Clan", league: "RL-SAM", logo: "/logos/rl/faze-clan.png", logoDark: "/logos/rl/faze-clan-dark.png" },
  { page: "PCS Stride", league: "RL-SAM", logo: "/logos/rl/pcs-stride.png", logoDark: "/logos/rl/pcs-stride-dark.png" },
  // Moyen-Orient et Afrique du Nord
  { page: "Team Falcons", league: "RL-MENA", logo: "/logos/rl/team-falcons.png" },
  { page: "Twisted Minds", league: "RL-MENA", logo: "/logos/rl/twisted-minds.png" },
  { page: "Team Vision", league: "RL-MENA", logo: "/logos/rl/team-vision.png", logoDark: "/logos/rl/team-vision-dark.png" },
  // Océanie, Asie-Pacifique, Afrique subsaharienne
  { page: "PWR", league: "RL-OCE", logo: "/logos/rl/pwr.png", logoDark: "/logos/rl/pwr-dark.png" },
  { page: "Wildcard", league: "RL-OCE", logo: "/logos/rl/wildcard.png", logoDark: "/logos/rl/wildcard-dark.png" },
  { page: "Wolves Esports", league: "RL-APAC", logo: "/logos/rl/wolves-esports.png" },
  { page: "Pioneers", league: "RL-SSA", logo: "/logos/rl/pioneers.png", logoDark: "/logos/rl/pioneers-dark.png" },
];

export const ALL_LEAGUES: League[] = [...FOOT_LEAGUES, ...LOL_LEAGUES, LOL_OTHER, ...RL_LEAGUES];

export function leagueName(code: string): string {
  return ALL_LEAGUES.find((l) => l.code === code)?.name ?? code;
}
