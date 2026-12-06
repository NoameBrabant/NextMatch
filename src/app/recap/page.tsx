"use client";

import { useMemo, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { MatchCard } from "@/components/MatchCard";
import { Filters, type SportFilter } from "@/components/Filters";
import { EmptyState } from "@/components/EmptyState";
import { TeamLogo } from "@/components/TeamLogo";
import { groupByDay } from "@/lib/format";
import { useNow } from "@/components/useNow";
import { MatchListSkeleton } from "@/components/Skeleton";
import type { Match, Team } from "@/lib/types";
import { Segmented } from "@/components/Segmented";

const PERIODS: { value: number; label: string }[] = [
  { value: 7, label: "7 jours" },
  { value: 30, label: "30 jours" },
  { value: 365, label: "Saison" },
];

type Result = "V" | "N" | "D";

function resultFor(team: Team, m: Match): Result {
  const side = m.home.team.id === team.id ? m.home : m.away;
  const other = side === m.home ? m.away : m.home;
  if (side.winner) return "V";
  if (other.winner) return "D";
  return "N";
}

const RESULT_STYLE: Record<Result, string> = {
  V: "bg-win text-on-win",
  N: "bg-surface-3 text-ink ring-1 ring-line ring-inset",
  D: "bg-live text-on-live",
};

export default function RecapPage() {
  const { loading, myMatches, followedTeams } = useApp();
  const [sport, setSport] = useState<SportFilter>("all");
  const [period, setPeriod] = useState(30);
  const since = useNow();

  const past = useMemo(
    () =>
      myMatches
        .filter((m) => m.status === "finished")
        .filter((m) => sport === "all" || m.sport === sport)
        .sort((a, b) => b.startTime.localeCompare(a.startTime)),
    [myMatches, sport],
  );
  const inPeriod = past.filter((m) => since - new Date(m.startTime).getTime() <= period * 86_400_000);

  // Forme des 5 derniers matchs de chaque équipe suivie
  const form = followedTeams
    .filter((t) => sport === "all" || t.sport === sport)
    .map((t) => {
      const games = past.filter((m) => m.home.team.id === t.id || m.away.team.id === t.id);
      const last = games.slice(0, 5).map((m) => resultFor(t, m));
      const wins = games.filter((m) => resultFor(t, m) === "V").length;
      return { team: t, last, wins, played: games.length };
    });

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Récap</h1>
          <p className="mt-0.5 text-sm text-muted">Les résultats de tes équipes</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Segmented options={PERIODS} value={period} onChange={setPeriod} label="Période" />
          <Filters value={sport} onChange={setSport} />
        </div>
      </header>

      {loading ? (
        <MatchListSkeleton />
      ) : followedTeams.length === 0 ? (
        <EmptyState
          title="Aucune équipe suivie"
          text="Le récap montre les derniers résultats et la forme des équipes que tu suis."
          cta={{ href: "/equipes", label: "Choisir des équipes" }}
        />
      ) : (
        <>
          {form.length > 0 && (
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {form.map(({ team, last, wins, played }) => (
                <div key={team.id} className="flex items-center gap-3 rounded-xl bg-surface-2 p-3 ring-1 ring-line">
                  <TeamLogo team={team} size={40} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{team.name}</div>
                    <div className="text-xs text-muted">
                      {wins} victoire{wins > 1 ? "s" : ""} sur {played} match{played > 1 ? "s" : ""}
                    </div>
                  </div>
                  <div className="flex gap-1">
                    {last.length === 0 && <span className="text-xs text-muted">—</span>}
                    {last.map((r, i) => (
                      <span
                        key={i}
                        className={`flex h-6 w-6 items-center justify-center rounded-md text-xs font-bold ${RESULT_STYLE[r]}`}
                        title={r === "V" ? "Victoire" : r === "D" ? "Défaite" : "Nul"}
                      >
                        {r}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </section>
          )}

          {inPeriod.length === 0 ? (
            <EmptyState title="Aucun résultat" text="Pas de match terminé sur cette période pour ta sélection." />
          ) : (
            groupByDay(inPeriod).map((d) => (
              <section key={d.key} className="flex flex-col gap-2">
                <h2 className="sticky top-0 z-10 bg-surface/95 py-1.5 text-xs font-bold tracking-wider text-muted uppercase backdrop-blur">
                  {d.label}
                </h2>
                {d.items.map((m) => (
                  <MatchCard key={m.id} match={m} />
                ))}
              </section>
            ))
          )}
        </>
      )}
    </div>
  );
}
