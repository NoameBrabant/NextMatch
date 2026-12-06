"use client";

import { isSession, type CalendarEvent } from "@/lib/events";
import { MatchCard } from "./MatchCard";
import { SessionCard } from "./SessionCard";

export function EventCard({ event, now, full }: { event: CalendarEvent; now?: number; full?: boolean }) {
  return isSession(event) ? <SessionCard session={event} now={now} full={full} /> : <MatchCard match={event} now={now} />;
}
