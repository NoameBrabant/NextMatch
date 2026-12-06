"use client";

import { useMemo, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { MatchCard } from "@/components/MatchCard";
import { Filters, type SportFilter } from "@/components/Filters";
import { EmptyState } from "@/components/EmptyState";
import { TeamLogo } from "@/components/TeamLogo";
import { SportBadge } from "@/components/SportBadge";
import { useNow } from "@/components/useNow";
import { MatchListSkeleton, Skeleton } from "@/components/Skeleton";
import { MonthView, WeekView } from "@/components/CalendarGrid";
import { useStored } from "@/lib/storage";

type View = "list" | "week" | "month";
const VIEWS: { value: View; label: string }[] = [
  { value: "list", label: "Liste" },
  { value: "week", label: "Semaine" },
  { value: "month", label: "Mois" },
];
import { groupByDay, dayLabel, timeLabel, untilLabel } from "@/lib/format";

const HORIZON_DAYS = 30;

export default function CalendarPage() {
  const { loading, myMatches, matches, followed } = useApp();
  const [sport, setSport] = useState<SportFilter>("all");
  const [scope, setScope] = useState<"mine" | "all">("mine");
  const [view, setView] = useStored<View>("cs:view", "list");
  const now = useNow();

  // Vues grille : tous les matchs (passés compris) de la sélection
  const gridMatches = useMemo(
    () => (scope === "mine" ? myMatches : matches).filter((m) => sport === "all" || m.sport === sport),
    [myMatches, matches, scope, sport],
  );

  const upcoming = useMemo(() => {
    if (!now) return [];
    const source = scope === "mine" ? myMatches : matches;
    const limit = now + HORIZON_DAYS * 86_400_000;
    return source
      .filter((m) => m.status !== "finished")
      .filter((m) => sport === "all" || m.sport === sport)
      .filter((m) => new Date(m.startTime).getTime() <= limit)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [myMatches, matches, scope, sport, now]);

  const next = upcoming.find((m) => m.status === "upcoming");
  const live = upcoming.filter((m) => m.status === "live");
  const days = groupByDay(upcoming.filter((m) => m.status === "upcoming" && m !== next));

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Calendrier</h1>
          <p className="text-sm text-muted">
            {view === "list" ? `Les ${HORIZON_DAYS} prochains jours` : "Navigue dans le calendrier, clique un jour"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="flex rounded-full bg-panel-2 p-1 text-sm" role="tablist" aria-label="Affichage">
            {VIEWS.map((v) => (
              <button
                key={v.value}
                role="tab"
                aria-selected={view === v.value}
                onClick={() => setView(v.value)}
                className={`rounded-full px-3 py-1 font-medium transition-colors ${view === v.value ? "bg-accent text-white" : "text-muted hover:text-white"}`}
              >
                {v.label}
              </button>
            ))}
          </div>
          <div className="flex rounded-full bg-panel-2 p-1 text-sm">
            {(["mine", "all"] as const).map((s) => (
              <button
                key={s}
                onClick={() => setScope(s)}
                className={`rounded-full px-3 py-1 font-medium transition-colors ${scope === s ? "bg-panel-3 text-white" : "text-muted hover:text-white"}`}
              >
                {s === "mine" ? "Mes équipes" : "Toutes les ligues"}
              </button>
            ))}
          </div>
          <Filters value={sport} onChange={setSport} />
        </div>
      </header>

      {loading || !now ? (
        <div className="flex flex-col gap-6">
          <Skeleton className="h-44 w-full rounded-2xl" />
          <MatchListSkeleton count={3} />
        </div>
      ) : scope === "mine" && followed.length === 0 ? (
        <EmptyState
          title="Choisis tes équipes"
          text="Suis tes clubs de foot et tes équipes LoL préférés pour voir leurs prochains matchs ici et être prévenu avant le coup d'envoi."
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
                <MatchCard key={m.id} match={m} now={now} />
              ))}
            </section>
          )}

          {next && (
            <section
              className={`relative overflow-hidden rounded-2xl p-6 ${
                next.sport === "foot"
                  ? "bg-gradient-to-br from-emerald-500/30 via-panel-2 to-panel-2"
                  : "bg-gradient-to-br from-amber-400/25 via-panel-2 to-panel-2"
              }`}
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="text-xs font-bold tracking-wider text-white/70 uppercase">Prochain match</div>
                <SportBadge sport={next.sport} label={next.leagueName} />
              </div>
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-1 flex-col items-center gap-2 text-center">
                  <TeamLogo team={next.home.team} size={64} />
                  <span className="font-semibold">{next.home.team.name}</span>
                </div>
                <div className="flex flex-col items-center">
                  <span className="text-3xl font-bold tabular-nums">{timeLabel(next.startTime)}</span>
                  <span className="text-sm text-white/70">{dayLabel(next.startTime)}</span>
                  <span className="mt-1 rounded-full bg-black/30 px-3 py-0.5 text-xs">{untilLabel(next.startTime, now)}</span>
                </div>
                <div className="flex flex-1 flex-col items-center gap-2 text-center">
                  <TeamLogo team={next.away.team} size={64} />
                  <span className="font-semibold">{next.away.team.name}</span>
                </div>
              </div>
            </section>
          )}

          {days.map((d) => (
            <section key={d.key} className="flex flex-col gap-2">
              <h2 className="sticky top-0 z-10 bg-panel py-1 text-sm font-bold text-muted">{d.label}</h2>
              {d.items.map((m) => (
                <MatchCard key={m.id} match={m} now={now} />
              ))}
            </section>
          ))}
        </>
      )}
    </div>
  );
}
