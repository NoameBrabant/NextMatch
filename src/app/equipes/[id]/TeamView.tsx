"use client";

import { useParams } from "next/navigation";
import { useApp } from "@/components/AppProvider";
import { TeamLogo } from "@/components/TeamLogo";
import { FollowButton } from "@/components/FollowButton";
import { MatchCard } from "@/components/MatchCard";
import { SportBadge } from "@/components/SportBadge";
import { useNow } from "@/components/useNow";
import { leagueName } from "@/lib/leagues";
import { MatchListSkeleton, Skeleton } from "@/components/Skeleton";

export function TeamView() {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(params.id);
  const { loading, teams, matches } = useApp();
  const now = useNow();
  const team = teams.find((t) => t.id === id);

  if (loading)
    return (
      <div className="flex flex-col gap-8">
        <div className="flex items-end gap-6 pt-6">
          <Skeleton className="h-24 w-24 rounded-full" />
          <div className="flex flex-1 flex-col gap-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-9 w-64" />
          </div>
        </div>
        <MatchListSkeleton count={3} />
      </div>
    );
  if (!team) return <p className="text-muted">Équipe introuvable.</p>;

  const games = matches.filter((m) => m.home.team.id === id || m.away.team.id === id);
  const upcoming = games.filter((m) => m.status !== "finished").sort((a, b) => a.startTime.localeCompare(b.startTime));
  const past = games.filter((m) => m.status === "finished").sort((a, b) => b.startTime.localeCompare(a.startTime));

  return (
    <div className="flex flex-col gap-8">
      <header
        className={`-mx-4 -mt-6 flex items-end gap-6 px-4 pt-12 pb-6 md:-mx-8 md:px-8 ${
          team.sport === "foot" ? "bg-gradient-to-b from-emerald-500/25 to-transparent" : "bg-gradient-to-b from-amber-400/20 to-transparent"
        }`}
      >
        <TeamLogo team={team} size={96} />
        <div className="flex flex-1 flex-col gap-2">
          <SportBadge sport={team.sport} label={leagueName(team.league)} />
          <h1 className="text-4xl font-black">{team.name}</h1>
          <div>
            <FollowButton teamId={team.id} />
          </div>
        </div>
      </header>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">À venir</h2>
        {upcoming.length === 0 && <p className="text-sm text-muted">Aucun match programmé.</p>}
        {upcoming.slice(0, 10).map((m) => (
          <MatchCard key={m.id} match={m} now={now} />
        ))}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">Derniers résultats</h2>
        {past.length === 0 && <p className="text-sm text-muted">Aucun résultat récent.</p>}
        {past.slice(0, 10).map((m) => (
          <MatchCard key={m.id} match={m} />
        ))}
      </section>
    </div>
  );
}
