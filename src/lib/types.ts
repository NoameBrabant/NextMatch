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
  /** Adversaire pas encore connu (Rocket League) : ni suivable ni listé parmi les équipes */
  placeholder?: boolean;
}

export interface MatchSide {
  team: Team;
  score: number | null;
  winner: boolean;
  /**
   * Adversaire pas encore connu : les deux équipes du match dont le vainqueur prendra
   * cette place (lu dans l'arbre du tournoi sur Liquipedia). `team` est alors un
   * espace réservé (`placeholder`) nommé « A / B ».
   */
  candidates?: Team[];
}

export interface Match {
  id: string;
  sport: Sport;
  league: string;
  leagueName: string;
  /** Journée de championnat ou nom de la phase (ex: "Semaine 3") */
  round: string | null;
  startTime: string;
  /** Jour connu mais pas l'heure (Rocket League) : `startTime` est fixé à midi UTC ce jour-là */
  timeTbd?: boolean;
  status: MatchStatus;
  home: MatchSide;
  away: MatchSide;
  /** Format esport, ex: 3 pour un BO3 */
  bestOf: number | null;
  /** Rocket League : page Liquipedia du tournoi, pour afficher son arbre */
  tournamentPage?: string;
}

/** Un match dans l'arbre d'un tournoi */
export interface BracketNode {
  /** Place dans l'arbre, ex: "R2M3" */
  id: string;
  /** Nom du tour en anglais, ex: "Lower Bracket Round 2" */
  round: string;
  startTime: string | null;
  timeTbd: boolean;
  /** Les deux adversaires ; `team` vaut null s'il n'est pas encore connu */
  sides: { team: Team | null; score: string | null; winner: boolean }[];
  /** Matchs dont le vainqueur arrive dans celui-ci */
  from: string[];
}

/** Une ligne du classement d'une phase de ligue LoL */
export interface LolRankRow {
  position: number;
  team: Team;
  wins: number;
  losses: number;
}

/** Une phase d'une compétition : un arbre, ou un classement (saison régulière LoL) */
export interface TournamentBracket {
  name?: string;
  matches: BracketNode[];
  table?: LolRankRow[];
  /** LoL : ids des matchs de la phase, tels qu'ils apparaissent dans le calendrier */
  matchIds?: string[];
}

/** Réponse de /api/bracket */
export type BracketResponse = SourceResult<TournamentBracket[]> & {
  /** Nom de la compétition, affiché au-dessus de l'arbre */
  title?: string;
};

export interface League {
  code: string;
  name: string;
  sport: Sport;
  /** Coupe d'Europe : les clubs restent rangés dans leur championnat s'il est suivi */
  cup?: boolean;
  /** Coupe nationale de foot : identifiant ESPN */
  espn?: string;
  /** Coupe nationale de foot : code du championnat du même pays */
  domestic?: string;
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

/**
 * Ce que vaut une place au classement. Championnats : `ucl` à `relegation` ;
 * phase de ligue des coupes d'Europe : `last16` à `out`.
 */
export type Zone = "ucl" | "uclQualif" | "uel" | "uecl" | "relegationPlayoff" | "relegation" | "last16" | "playoffSeeded" | "playoff" | "out";

/** Une ligne d'un classement de foot */
export interface StandingRow {
  zone?: Zone | null;
  position: number;
  team: Team;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalDiff: number;
  points: number;
}

/** Réponse de /api/standings */
export type StandingsResponse = SourceResult<StandingRow[]>;
