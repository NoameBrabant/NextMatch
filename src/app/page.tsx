"use client";

import { useMemo, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { EventCard } from "@/components/EventCard";
import { NextMatchHero, NextSessionHero } from "@/components/NextHero";
import { isSession, type CalendarEvent } from "@/lib/events";
import { Filters, type SportFilter } from "@/components/Filters";
import { EmptyState } from "@/components/EmptyState";
import { useNow } from "@/components/useNow";
import { MatchListSkeleton, Skeleton } from "@/components/Skeleton";
import { MonthView, WeekView } from "@/components/CalendarGrid";
import { useStored } from "@/lib/storage";
import { Segmented } from "@/components/Segmented";

type View = "list" | "week" | "month";
const VIEWS: { value: View; label: string }[] = [
  { value: "list", label: "Liste" },
  { value: "week", label: "Semaine" },
  { value: "month", label: "Mois" },
];
import { groupByDay } from "@/lib/format";

const HORIZON_DAYS = 30;
const SCOPES: { value: "mine" | "all"; label: string }[] = [
  { value: "mine", label: "Mes équipes" },
  { value: "all", label: "Toutes les ligues" },
];

export default function CalendarPage() {
  const { loading, myMatches, matches, mySessions, f1, followed } = useApp();
  const [sport, setSport] = useState<SportFilter>("all");
  const [scope, setScope] = useState<"mine" | "all">("mine");
  const [view, setView] = useStored<View>("cs:view", "list");
  const now = useNow();

  // Matchs et séances F1 de la sélection
  const source = useMemo<CalendarEvent[]>(
    () => (scope === "mine" ? [...myMatches, ...mySessions] : [...matches, ...f1.sessions]),
    [myMatches, mySessions, matches, f1.sessions, scope],
  );

  // Vues grille : tous les événements (passés compris) de la sélection
  const gridMatches = useMemo(() => source.filter((m) => sport === "all" || m.sport === sport), [source, sport]);

  const upcoming = useMemo(() => {
    if (!now) return [];
    const limit = now + HORIZON_DAYS * 86_400_000;
    return source
      .filter((m) => m.status !== "finished")
      .filter((m) => sport === "all" || m.sport === sport)
      .filter((m) => new Date(m.startTime).getTime() <= limit)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [source, sport, now]);

  const next = upcoming.find((m) => m.status === "upcoming");
  const live = upcoming.filter((m) => m.status === "live");
  const days = groupByDay(upcoming.filter((m) => m.status === "upcoming" && m !== next));

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Calendrier</h1>
          <p className="mt-0.5 text-sm text-muted">
            {view === "list" ? `Les ${HORIZON_DAYS} prochains jours` : "Navigue dans le calendrier, clique un jour"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Segmented options={VIEWS} value={view} onChange={setView} label="Affichage" />
          <Segmented options={SCOPES} value={scope} onChange={setScope} label="Équipes affichées" />
          <Filters value={sport} onChange={setSport} />
        </div>
      </header>

      {loading || !now ? (
        <div className="flex flex-col gap-6">
          <Skeleton className="h-56 w-full rounded-[18px]" />
          <MatchListSkeleton count={3} />
        </div>
      ) : scope === "mine" && followed.length === 0 ? (
        <EmptyState
          title="Choisis tes équipes"
          text="Suis tes clubs de foot, tes équipes LoL et Rocket League, tes pilotes et écuries de F1 pour voir leurs prochains matchs ici et être prévenu avant le coup d'envoi."
          cta={{ href: "/equipes", label: "Choisir des équipes" }}
        />
      ) : view === "month" ? (
        <MonthView matches={gridMatches} now={now} />
      ) : view === "week" ? (
        <WeekView matches={gridMatches} now={now} />
      ) : upcoming.length === 0 ? (
        <EmptyState
          title="Aucun match prévu"
          text="Pas de match dans les prochaines semaines pour cette sélection. En LoL, l'intersaison dure de novembre à janvier ; en Rocket League, le calendrier n'est connu que quelques jours à l'avance."
        />
      ) : (
        <>
          {live.length > 0 && (
            <section className="flex flex-col gap-2">
              <h2 className="flex items-center gap-2 text-sm font-bold text-live">
                <span className="h-2 w-2 animate-pulse rounded-full bg-live" /> En direct
              </h2>
              {live.map((m) => (
                <EventCard key={m.id} event={m} now={now} />
              ))}
            </section>
          )}

          {next && isSession(next) && <NextSessionHero session={next} now={now} />}
          {next && !isSession(next) && <NextMatchHero match={next} now={now} />}

          {days.map((d) => (
            <section key={d.key} className="flex flex-col gap-2">
              <h2 className="sticky top-0 z-10 bg-surface/95 py-1.5 text-xs font-bold tracking-wider text-muted uppercase backdrop-blur">
                {d.label}
              </h2>
              {d.items.map((m) => (
                <EventCard key={m.id} event={m} now={now} />
              ))}
            </section>
          ))}
        </>
      )}
    </div>
  );
}
