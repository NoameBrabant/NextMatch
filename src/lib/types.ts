export type Sport = "foot" | "lol";

export type MatchStatus = "upcoming" | "live" | "finished";

export interface Team {
  /** Identifiant unique dans l'app, ex: "foot-57" ou "lol-G2" */
  id: string;
  sport: Sport;
  name: string;
  shortName: string;
  logo: string | null;
  /** Code de la ligue, ex: "PL", "LEC" */
  league: string;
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
