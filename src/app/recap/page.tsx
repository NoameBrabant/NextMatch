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

const PERIODS = [
  { days: 7, label: "7 jours" },
  { days: 30, label: "30 jours" },
  { days: 365, label: "Saison" },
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
  V: "bg-foot text-black",
  N: "bg-panel-3 text-white",
  D: "bg-live text-white",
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
          <h1 className="text-3xl font-bold">Récap</h1>
          <p className="text-sm text-muted">Les résultats de tes équipes</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="flex rounded-full bg-panel-2 p-1 text-sm">
            {PERIODS.map((p) => (
              <button
                key={p.days}
                onClick={() => setPeriod(p.days)}
                className={`rounded-full px-3 py-1 font-medium transition-colors ${period === p.days ? "bg-panel-3 text-white" : "text-muted hover:text-white"}`}
              >
                {p.label}
              </button>
            ))}
          </div>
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
                <div key={team.id} className="flex items-center gap-3 rounded-xl bg-panel-2 p-3">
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
                        className={`flex h-6 w-6 items-center justify-center rounded text-xs font-bold ${RESULT_STYLE[r]}`}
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
                <h2 className="sticky top-0 z-10 bg-panel py-1 text-sm font-bold text-muted">{d.label}</h2>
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
