"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { Filters, type SportFilter } from "@/components/Filters";
import { TeamLogo } from "@/components/TeamLogo";
import { FollowButton } from "@/components/FollowButton";
import { SportBadge } from "@/components/SportBadge";
import { ALL_LEAGUES } from "@/lib/leagues";
import { TeamGridSkeleton } from "@/components/Skeleton";
import { SearchIcon } from "@/components/Icons";

export default function TeamsPage() {
  const { loading, teams, followed, isFollowed } = useApp();
  const [sport, setSport] = useState<SportFilter>("all");
  const [query, setQuery] = useState("");

  const byLeague = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_LEAGUES.filter((l) => sport === "all" || l.sport === sport)
      .map((l) => ({
        league: l,
        teams: teams.filter(
          (t) =>
            t.league === l.code &&
            (!q || t.name.toLowerCase().includes(q) || t.shortName.toLowerCase().includes(q)),
        ),
      }))
      .filter((g) => g.teams.length > 0);
  }, [teams, sport, query]);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Équipes</h1>
          <p className="mt-0.5 text-sm text-muted">
            {followed.length} équipe{followed.length > 1 ? "s" : ""} suivie{followed.length > 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="relative w-full max-w-xs">
            <SearchIcon size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher une équipe…"
              aria-label="Rechercher une équipe"
              className="w-full rounded-full bg-surface-2 py-2 pr-4 pl-10 text-sm text-ink ring-1 ring-line outline-none placeholder:text-muted focus:ring-2 focus:ring-accent"
            />
          </label>
          <Filters value={sport} onChange={setSport} />
        </div>
      </header>

      {loading && <TeamGridSkeleton />}
      {!loading && byLeague.length === 0 && (
        <p className="text-muted">Aucune équipe ne correspond à « {query.trim()} ».</p>
      )}

      {byLeague.map(({ league, teams }) => (
        <section key={league.code} className="flex flex-col gap-3">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold tracking-tight">
            {league.name} <SportBadge sport={league.sport} label={league.sport === "foot" ? "Football" : "LoL"} />
          </h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {teams.map((t) => (
              <Link
                key={t.id}
                href={`/equipes/${encodeURIComponent(t.id)}`}
                className={`flex items-center gap-3 rounded-xl p-3 ring-1 ring-inset transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-shadow ${
                  isFollowed(t.id) ? "bg-accent-soft ring-accent/50" : "bg-surface-2 ring-line hover:bg-surface-3"
                }`}
              >
                <TeamLogo team={t} size={40} />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{t.name}</span>
                <FollowButton teamId={t.id} compact />
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
