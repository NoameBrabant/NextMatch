export type Sport = "foot" | "lol" | "f1" | "rl";

export type MatchStatus = "upcoming" | "live" | "finished";

export interface Team {
  /** Identifiant unique dans l'app, ex: "foot-57", "lol-G2" ou "rl-Karmine_Corp" */
  id: string;
  sport: Sport;
  name: string;
  shortName: string;
  logo: string | null;
  /** Code de la ligue, ex: "PL", "LEC", "F1", "RL-EU" */
  league: string;
  /** F1 uniquement : pilote ou écurie */
  kind?: "driver" | "constructor";
  /** F1 : numéro du pilote */
  number?: number | null;
  /** F1 : écurie actuelle du pilote (id d'une Team "constructor") */
  teamId?: string;
  /** F1 : couleur de l'écurie, ex "#27F4D2" */
  color?: string | null;
  /** Couleur secondaire de l'équipe (hex), si connue */
  colorSecondary?: string | null;
  /** F1 (écuries) : logo monochrome blanc, pour fond sombre (logo = version couleur) */
  logoWhite?: string | null;
  /** F1 (écuries) : logo monochrome noir, pour fond clair */
  logoBlack?: string | null;
  /** Logo pour le mode nuit, s'il diffère de `logo` (Rocket League, d'après Liquipedia) */
  logoDark?: string | null;
}

export interface MatchSide {
  team: Team;
  score: number | null;
  winner: boolean;
}

export interface Match {
  id: string;
  sport: Sport;
  league: string;
  leagueName: string;
  /** Journée de championnat ou nom de la phase (ex: "Semaine 3") */
  round: string | null;
  startTime: string;
  status: MatchStatus;
  home: MatchSide;
  away: MatchSide;
  /** Format esport, ex: 3 pour un BO3 */
  bestOf: number | null;
}

export interface League {
  code: string;
  name: string;
  sport: Sport;
}

export interface SourceResult<T> {
  data: T;
  /** Message lisible si la source est indisponible (clé manquante, API en panne...) */
  error: string | null;
}

// --- Formule 1 -----------------------------------------------------------------

export type F1SessionType = "fp1" | "fp2" | "fp3" | "sprintQualifying" | "sprint" | "qualifying" | "race";

export interface F1Result {
  position: number | null;
  driver: Team;
  constructor: Team;
  /** Course/sprint : temps du vainqueur, puis écart ("+12.345") ou abandon. Qualifs : meilleur tour. */
  time: string | null;
  points: number | null;
}

/** Une séance d'un Grand Prix (essais, qualifs, sprint, course). */
export interface F1Session {
  /** ex: "f1-2026-23-race" */
  id: string;
  sport: "f1";
  league: "F1";
  leagueName: string;
  season: string;
  round: number;
  /** ex: "Abu Dhabi Grand Prix" */
  grandPrix: string;
  circuit: string;
  location: string;
  country: string;
  type: F1SessionType;
  /** Nom en français, ex: "Qualifications" */
  name: string;
  startTime: string;
  status: MatchStatus;
  /** Classement complet (course, qualifs, sprint) ; null pour les essais libres ou si pas encore disponible */
  results: F1Result[] | null;
  /** Ids des pilotes et écuries concernés, pour filtrer sur les favoris */
  participants: string[];
}

export interface F1Standing {
  position: number;
  team: Team;
  points: number;
}

export interface F1Data {
  season: string;
  sessions: F1Session[];
  drivers: Team[];
  constructors: Team[];
  driverStandings: F1Standing[];
  constructorStandings: F1Standing[];
}
