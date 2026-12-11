"use client";

import { useMemo, type ReactNode } from "react";
import { EventCard } from "./EventCard";
import { EmptyState } from "./EmptyState";
import { byStart, isOutdated, isSession, type CalendarEvent } from "@/lib/events";
import { groupByDay } from "@/lib/format";
import type { SportFilter } from "./useSportFilter";

export const HORIZON_DAYS = 30;

/** Billet cliquable : ouvre ou referme le panneau du match */
function Selectable({ event, selected, onSelect, children }: { event: CalendarEvent; selected: boolean; onSelect: (e: CalendarEvent) => void; children: ReactNode }) {
  const name = isSession(event) ? `${event.grandPrix}, ${event.name}` : `${event.home.team.name} - ${event.away.team.name}`;
  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={`${name} : voir les détails`}
      onClick={() => onSelect(event)}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        onSelect(event);
      }}
      className={`cursor-pointer rounded-2xl ${selected ? "ring-2 ring-accent" : ""}`}
    >
      {children}
    </div>
  );
}

/** Matchs en direct, puis les matchs à venir jour par jour. */
export function UpcomingList({
  events,
  sport,
  now,
  selectedId,
  onSelect,
}: {
  events: CalendarEvent[];
  sport: SportFilter;
  now: number;
  selectedId?: string | null;
  /** Clic sur un match ou une séance : ouvre son panneau */
  onSelect?: (e: CalendarEvent) => void;
}) {
  const upcoming = useMemo(() => {
    const limit = now + HORIZON_DAYS * 86_400_000;
    return events
      .filter((m) => m.status !== "finished" && !isOutdated(m, now))
      .filter((m) => sport === "all" || m.sport === sport)
      .filter((m) => new Date(m.startTime).getTime() <= limit)
      .sort(byStart);
  }, [events, sport, now]);

  const live = upcoming.filter((m) => m.status === "live");
  const days = groupByDay(upcoming.filter((m) => m.status === "upcoming"));

  const card = (m: CalendarEvent) =>
    onSelect ? (
      <Selectable key={m.id} event={m} selected={m.id === selectedId} onSelect={onSelect}>
        <EventCard event={m} now={now} />
      </Selectable>
    ) : (
      <EventCard key={m.id} event={m} now={now} />
    );

  if (upcoming.length === 0) {
    return (
      <EmptyState
        title="Aucun match prévu"
        text="Pas de match dans les prochaines semaines pour cette sélection. En LoL, l'intersaison dure de novembre à janvier ; en Rocket League, le calendrier n'est connu que quelques jours à l'avance."
      />
    );
  }

  return (
    <>
      {live.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold text-live">
            <span className="h-2 w-2 animate-pulse rounded-full bg-live" /> En direct
          </h2>
          {live.map(card)}
        </section>
      )}

      {days.map((d) => (
        <section key={d.key} className="flex flex-col gap-2">
          <h2 className="sticky top-0 z-10 bg-surface/95 py-1.5 text-xs font-bold tracking-wider text-muted uppercase backdrop-blur">
            {d.label}
          </h2>
          {d.items.map(card)}
        </section>
      ))}
    </>
  );
}
