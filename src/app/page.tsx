"use client";

import { useMemo, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { EventCard } from "@/components/EventCard";
import { isSession, type CalendarEvent } from "@/lib/events";
import { Filters, type SportFilter } from "@/components/Filters";
import { EmptyState } from "@/components/EmptyState";
import { TeamLogo } from "@/components/TeamLogo";
import { SportBadge, SportIcon } from "@/components/SportBadge";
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
import { groupByDay, dayLabel, timeLabel, untilLabel } from "@/lib/format";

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
          <Skeleton className="h-48 w-full rounded-2xl" />
          <MatchListSkeleton count={3} />
        </div>
      ) : scope === "mine" && followed.length === 0 ? (
        <EmptyState
          title="Choisis tes équipes"
          text="Suis tes clubs de foot, tes équipes LoL, tes pilotes et écuries de F1 pour voir leurs prochains matchs ici et être prévenu avant le coup d'envoi."
          cta={{ href: "/equipes", label: "Choisir des équipes" }}
        />
      ) : view === "month" ? (
        <MonthView matches={gridMatches} now={now} />
      ) : view === "week" ? (
        <WeekView matches={gridMatches} now={now} />
      ) : upcoming.length === 0 ? (
        <EmptyState
          title="Aucun match prévu"
          text="Pas de match dans les prochaines semaines pour cette sélection. En LoL, l'intersaison dure de novembre à janvier."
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

          {next && isSession(next) && (
            <section aria-label="Prochaine séance" className="relative overflow-hidden rounded-2xl p-6 ring-1 ring-line hero-f1">
              <div className="mb-5 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-ink uppercase">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" /> Prochaine séance
                </div>
                <SportBadge sport="f1" label={`Manche ${next.round}`} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-6">
                <div className="flex min-w-0 items-center gap-4">
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-f1-soft text-f1 ring-1 ring-line">
                    <SportIcon sport="f1" size={30} />
                  </span>
                  <div className="min-w-0">
                    <div className="font-display text-2xl font-bold tracking-tight">{next.name}</div>
                    <div className="truncate text-sm font-medium text-ink/80">
                      {next.grandPrix} · {next.circuit}
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-center">
                  <span className="font-display text-4xl font-bold tracking-tight tabular-nums">{timeLabel(next.startTime)}</span>
                  <span className="text-sm font-medium text-ink/80">{dayLabel(next.startTime)}</span>
                  <span className="mt-2 rounded-full bg-accent px-3 py-0.5 text-xs font-bold text-on-accent">
                    {untilLabel(next.startTime, now)}
                  </span>
                </div>
              </div>
            </section>
          )}

          {next && !isSession(next) && (
            <section
              aria-label="Prochain match"
              className={`relative overflow-hidden rounded-2xl p-6 ring-1 ring-line ${next.sport === "foot" ? "hero-foot" : "hero-lol"}`}
            >
              <div className="mb-5 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-ink uppercase">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" /> Prochain match
                </div>
                <SportBadge sport={next.sport} label={next.leagueName} />
              </div>
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-1 flex-col items-center gap-2 text-center">
                  <TeamLogo team={next.home.team} size={64} />
                  <span className="font-display font-semibold">{next.home.team.name}</span>
                </div>
                <div className="flex flex-col items-center">
                  <span className="font-display text-4xl font-bold tracking-tight tabular-nums">{timeLabel(next.startTime)}</span>
                  <span className="text-sm font-medium text-ink/80">{dayLabel(next.startTime)}</span>
                  <span className="mt-2 rounded-full bg-accent px-3 py-0.5 text-xs font-bold text-on-accent">
                    {untilLabel(next.startTime, now)}
                  </span>
                </div>
                <div className="flex flex-1 flex-col items-center gap-2 text-center">
                  <TeamLogo team={next.away.team} size={64} />
                  <span className="font-display font-semibold">{next.away.team.name}</span>
                </div>
              </div>
            </section>
          )}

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
