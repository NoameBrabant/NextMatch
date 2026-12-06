import type { F1Data, F1Session, Match } from "./types";

/** Un événement du calendrier : un match (foot, LoL) ou une séance de F1. */
export type CalendarEvent = Match | F1Session;

export const EMPTY_F1_DATA: F1Data = {
  season: "",
  sessions: [],
  drivers: [],
  constructors: [],
  driverStandings: [],
  constructorStandings: [],
};

export function isSession(e: CalendarEvent): e is F1Session {
  return e.sport === "f1";
}

/** Titre court d'un événement, pour les alertes et les pastilles. */
export function eventTitle(e: CalendarEvent): string {
  return isSession(e) ? `${e.grandPrix} · ${e.name}` : `${e.home.team.shortName} vs ${e.away.team.shortName}`;
}

/** Abréviation d'une séance pour les cases du calendrier */
export const SESSION_SHORT: Record<F1Session["type"], string> = {
  fp1: "EL1",
  fp2: "EL2",
  fp3: "EL3",
  sprintQualifying: "Q. sprint",
  sprint: "Sprint",
  qualifying: "Qualifs",
  race: "Course",
};

export function byStart(a: CalendarEvent, b: CalendarEvent) {
  return a.startTime.localeCompare(b.startTime);
}
