"use client";

import { Suspense, useMemo, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { useSportFilter } from "@/components/useSportFilter";
import { TeamTile } from "@/components/TeamTile";
import { SPORT_LABEL, SportBadge } from "@/components/SportBadge";
import type { League, Team } from "@/lib/types";
import { ALL_LEAGUES } from "@/lib/leagues";
import { TeamGridSkeleton } from "@/components/Skeleton";
import { SearchIcon } from "@/components/Icons";

export default function TeamsPage() {
  // useSearchParams impose une limite Suspense au prérendu
  return (
    <Suspense>
      <Teams />
    </Suspense>
  );
}

function Teams() {
  const { loading, teams, f1, followed } = useApp();
  const sport = useSportFilter();
  const [query, setQuery] = useState("");

  const byLeague = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (t: Team) => !q || t.name.toLowerCase().includes(q) || t.shortName.toLowerCase().includes(q);
    const groups: { league: League; label: string; teams: Team[] }[] = ALL_LEAGUES.filter(
      (l) => sport === "all" || l.sport === sport,
    ).map((l) => ({ league: l, label: SPORT_LABEL[l.sport], teams: teams.filter((t) => t.league === l.code && match(t)) }));
    // F1 : pilotes et écuries, à part des ligues
    if (sport === "all" || sport === "f1") {
      groups.push(
        { league: { code: "F1-drivers", name: "Pilotes de F1", sport: "f1" }, label: "Pilotes", teams: f1.drivers.filter(match) },
        { league: { code: "F1-teams", name: "Écuries de F1", sport: "f1" }, label: "Écuries", teams: f1.constructors.filter(match) },
      );
    }
    return groups.filter((g) => g.teams.length > 0);
  }, [teams, f1.drivers, f1.constructors, sport, query]);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 text-center">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Équipes</h1>
          <p className="mt-0.5 text-sm text-muted">
            {followed.length} équipe{followed.length > 1 ? "s" : ""} suivie{followed.length > 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex justify-center">
          <label className="relative w-full max-w-xs text-left">
            <SearchIcon size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher une équipe…"
              aria-label="Rechercher une équipe"
              className="w-full rounded-full bg-card py-2.5 pr-4 pl-10 text-sm text-ink ring-1 ring-line outline-none placeholder:text-muted focus:ring-2 focus:ring-accent"
            />
          </label>
        </div>
      </header>

      {loading && <TeamGridSkeleton />}
      {!loading && byLeague.length === 0 && (
        <p className="text-muted">Aucune équipe ne correspond à « {query.trim()} ».</p>
      )}

      {byLeague.map(({ league, label, teams }) => (
        <section key={league.code} className="flex flex-col gap-3">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold tracking-tight">
            {league.name} <SportBadge sport={league.sport} label={label} />
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {teams.map((t) => (
              <TeamTile
                key={t.id}
                team={t}
                sub={
                  t.kind === "driver"
                    ? `${t.number != null ? `n° ${t.number} · ` : ""}${f1.constructors.find((c) => c.id === t.teamId)?.name ?? "F1"}`
                    : t.kind === "constructor"
                      ? f1.drivers
                          .filter((d) => d.teamId === t.id)
                          .map((d) => d.shortName)
                          .join(" · ") || "Écurie"
                      : league.name
                }
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
