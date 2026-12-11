"use client";

import { Suspense, useMemo } from "react";
import { useApp } from "@/components/AppProvider";
import { EventCard } from "@/components/EventCard";
import { F1Standings } from "@/components/F1Standings";
import { FootStandings } from "@/components/FootStandings";
import { LolWorlds } from "@/components/LolWorlds";
import { TournamentTrees } from "@/components/TournamentTrees";
import type { CalendarEvent } from "@/lib/events";
import { useSportFilter } from "@/components/useSportFilter";
import { EmptyState } from "@/components/EmptyState";
import { FormTile } from "@/components/TeamTile";
import { groupByDay } from "@/lib/format";
import { useNow } from "@/components/useNow";
import { MatchListSkeleton } from "@/components/Skeleton";
import type { F1Session, Match, Team } from "@/lib/types";

/** Le récap couvre la saison : les résultats des 365 derniers jours */
const SEASON_DAYS = 365;

type Result = "V" | "N" | "D";

function resultFor(team: Team, m: Match): Result {
  const side = m.home.team.id === team.id ? m.home : m.away;
  const other = side === m.home ? m.away : m.home;
  if (side.winner) return "V";
  if (other.winner) return "D";
  return "N";
}

/** Position d'un pilote (ou du meilleur pilote d'une écurie) dans une séance */
function f1Position(team: Team, s: F1Session): number | null {
  const rows = (s.results ?? []).filter((r) => r.driver.id === team.id || r.constructor.id === team.id);
  const best = rows.map((r) => r.position).filter((p): p is number => p != null);
  return best.length ? Math.min(...best) : null;
}

const RESULT_STYLE: Record<Result, string> = {
  V: "bg-win text-on-win",
  N: "bg-surface-3 text-ink",
  D: "bg-live text-on-live",
};

export default function RecapPage() {
  // useSearchParams impose une limite Suspense au prérendu
  return (
    <Suspense>
      <Recap />
    </Suspense>
  );
}

function Recap() {
  const { loading, myMatches, mySessions, followedTeams, f1 } = useApp();
  const sport = useSportFilter();
  const since = useNow();

  const past = useMemo(
    () =>
      myMatches
        .filter((m) => m.status === "finished")
        .filter((m) => sport === "all" || m.sport === sport)
        .sort((a, b) => b.startTime.localeCompare(a.startTime)),
    [myMatches, sport],
  );
  // Séances F1 terminées avec un classement (courses, sprints, qualifs)
  const pastSessions = useMemo(
    () =>
      sport === "all" || sport === "f1"
        ? mySessions
            .filter((s) => s.status === "finished" && s.results?.length)
            .sort((a, b) => b.startTime.localeCompare(a.startTime))
        : [],
    [mySessions, sport],
  );
  const feed: CalendarEvent[] = [...past, ...pastSessions].sort((a, b) => b.startTime.localeCompare(a.startTime));
  const seasonFeed = feed.filter((m) => since - new Date(m.startTime).getTime() <= SEASON_DAYS * 86_400_000);
  const standing = (t: Team) =>
    [...f1.driverStandings, ...f1.constructorStandings].find((x) => x.team.id === t.id) ?? null;

  // Forme des 5 derniers matchs de chaque équipe suivie
  const form = followedTeams
    .filter((t) => sport === "all" || t.sport === sport)
    .filter((t) => t.sport !== "f1")
    .map((t) => {
      const games = past.filter((m) => m.home.team.id === t.id || m.away.team.id === t.id);
      const last = games.slice(0, 5).map((m) => resultFor(t, m));
      const wins = games.filter((m) => resultFor(t, m) === "V").length;
      return { team: t, last, wins, played: games.length };
    });

  // Forme F1 : positions des 5 dernières courses (et sprints) de chaque pilote ou écurie suivi
  const races = pastSessions.filter((x) => x.type === "race" || x.type === "sprint");
  const f1Form = followedTeams
    .filter((t) => t.sport === "f1" && (sport === "all" || sport === "f1"))
    .map((t) => ({
      team: t,
      st: standing(t),
      last: races
        .filter((x) => x.participants.includes(t.id))
        .slice(0, 5)
        .map((x) => f1Position(t, x)),
    }));

  return (
    <div className="flex flex-col gap-6">
      <header className="text-center">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Récap</h1>
          <p className="mt-0.5 text-sm text-muted">Les résultats de la saison de tes équipes</p>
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
                <FormTile
                  key={team.id}
                  team={team}
                  sub={`${wins} victoire${wins > 1 ? "s" : ""} sur ${played} match${played > 1 ? "s" : ""}`}
                >
                    {last.length === 0 && <span className="text-sm text-muted">—</span>}
                    {last.map((r, i) => (
                      <span
                        key={i}
                        className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold ${RESULT_STYLE[r]}`}
                        title={r === "V" ? "Victoire" : r === "D" ? "Défaite" : "Nul"}
                      >
                        {r}
                      </span>
                    ))}
                </FormTile>
              ))}
            </section>
          )}

          {f1Form.length > 0 && (
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {f1Form.map(({ team, last, st }) => (
                <FormTile
                  key={team.id}
                  team={team}
                  sub={st ? `P${st.position} au championnat · ${st.points} pts` : team.kind === "constructor" ? "Écurie de F1" : "Pilote de F1"}
                >
                    {last.length === 0 && <span className="text-sm text-muted">—</span>}
                    {last.map((p, i) => (
                      <span
                        key={i}
                        className={`flex h-7 min-w-8 items-center justify-center rounded-lg px-1 text-xs font-bold tabular-nums ${
                          p != null && p <= 3 ? "bg-win text-on-win" : "bg-surface-3 text-ink ring-1 ring-line ring-inset"
                        }`}
                        title="Position en course"
                      >
                        {p != null ? `P${p}` : "–"}
                      </span>
                    ))}
                </FormTile>
              ))}
            </section>
          )}

          {sport !== "all" && sport !== "f1" && <TournamentTrees sport={sport} />}

          {(sport === "all" || sport === "foot") && <FootStandings />}

          {(sport === "all" || sport === "lol") && <LolWorlds />}

          {(sport === "all" || sport === "f1") && <F1Standings />}

          {seasonFeed.length === 0 ? (
            <EmptyState title="Aucun résultat" text="Pas de match terminé cette saison pour ta sélection." />
          ) : (
            groupByDay(seasonFeed).map((d) => (
              <section key={d.key} className="flex flex-col gap-2">
                <h2 className="sticky top-0 z-10 bg-surface/95 py-1.5 text-xs font-bold tracking-wider text-muted uppercase backdrop-blur">
                  {d.label}
                </h2>
                {d.items.map((m) => (
                  <EventCard key={m.id} event={m} />
                ))}
              </section>
            ))
          )}
        </>
      )}
    </div>
  );
}
