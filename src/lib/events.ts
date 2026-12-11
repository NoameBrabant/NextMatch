import { dayKey } from "./format";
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

/** Match dont on connaît le jour mais pas encore l'heure */
export function isTimeTbd(e: CalendarEvent): boolean {
  return !isSession(e) && !!e.timeTbd;
}

/**
 * Événement pas marqué « terminé » mais forcément passé : l'API tarde à mettre
 * son statut à jour, ou on affiche des données enregistrées. Il ne doit plus
 * figurer parmi les matchs à venir.
 */
export function isOutdated(e: CalendarEvent, now: number): boolean {
  if (e.status === "finished") return false;
  // Sans horaire connu, on le garde jusqu'à la fin de son jour
  if (isTimeTbd(e)) return dayKey(e.startTime) < dayKey(new Date(now).toISOString());
  const maxHours = e.status === "live" ? 12 : 4;
  return now - new Date(e.startTime).getTime() > maxHours * 3_600_000;
}

/** Ordre chronologique ; les matchs sans horaire passent après les autres du même jour. */
export function byStart(a: CalendarEvent, b: CalendarEvent) {
  return (
    dayKey(a.startTime).localeCompare(dayKey(b.startTime)) ||
    Number(isTimeTbd(a)) - Number(isTimeTbd(b)) ||
    a.startTime.localeCompare(b.startTime)
  );
}
