"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { Filters, type SportFilter } from "@/components/Filters";
import { TeamLogo } from "@/components/TeamLogo";
import { FollowButton } from "@/components/FollowButton";
import { SportBadge } from "@/components/SportBadge";
import { ALL_LEAGUES } from "@/lib/leagues";

export default function TeamsPage() {
  const { loading, teams, followed } = useApp();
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
          <h1 className="text-3xl font-bold">Équipes</h1>
          <p className="text-sm text-muted">
            {followed.length} équipe{followed.length > 1 ? "s" : ""} suivie{followed.length > 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une équipe…"
            className="w-full max-w-xs rounded-full bg-panel-2 px-4 py-2 text-sm outline-none placeholder:text-muted focus:ring-2 focus:ring-white/30"
          />
          <Filters value={sport} onChange={setSport} />
        </div>
      </header>

      {loading && <p className="text-muted">Chargement des équipes…</p>}
      {!loading && byLeague.length === 0 && <p className="text-muted">Aucune équipe trouvée.</p>}

      {byLeague.map(({ league, teams }) => (
        <section key={league.code} className="flex flex-col gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            {league.name} <SportBadge sport={league.sport} label={league.sport === "foot" ? "Football" : "LoL"} />
          </h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {teams.map((t) => (
              <Link
                key={t.id}
                href={`/equipes/${encodeURIComponent(t.id)}`}
                className="flex items-center gap-3 rounded-xl bg-panel-2 p-3 transition hover:bg-panel-3"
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
