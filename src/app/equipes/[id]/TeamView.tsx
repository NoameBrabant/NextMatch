"use client";

import { useParams } from "next/navigation";
import { useApp } from "@/components/AppProvider";
import { TeamFrame, TeamH2 } from "@/components/TeamFrame";
import { FollowButton } from "@/components/FollowButton";
import { MatchCard } from "@/components/MatchCard";
import { SportBadge } from "@/components/SportBadge";
import { useNow } from "@/components/useNow";
import { leagueName } from "@/lib/leagues";
import { byStart, isOutdated } from "@/lib/events";
import { MatchListSkeleton, Skeleton } from "@/components/Skeleton";
import { F1TeamView } from "./F1TeamView";

export function TeamView() {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(params.id);
  const { loading, allTeams, matches } = useApp();
  const now = useNow();
  const team = allTeams.find((t) => t.id === id);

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
  if (team.sport === "f1") return <F1TeamView team={team} now={now} />;

  const games = matches.filter((m) => m.home.team.id === id || m.away.team.id === id);
  const upcoming = games.filter((m) => m.status !== "finished" && !isOutdated(m, now)).sort(byStart);
  const past = games.filter((m) => m.status === "finished").sort((a, b) => b.startTime.localeCompare(a.startTime));

  return (
    <TeamFrame
      team={team}
      head={
        <>
          <SportBadge sport={team.sport} label={leagueName(team.league)} />
          <h1 className="font-display text-4xl font-black tracking-tight md:text-5xl">{team.name}</h1>
          <div className="mt-1">
            <FollowButton teamId={team.id} />
          </div>
        </>
      }
    >
      <section className="flex flex-col gap-3">
        <TeamH2>À venir</TeamH2>
        {upcoming.length === 0 && <p className="text-sm text-muted">Aucun match programmé.</p>}
        {upcoming.slice(0, 10).map((m) => (
          <MatchCard key={m.id} match={m} now={now} />
        ))}
      </section>

      <section className="flex flex-col gap-3">
        <TeamH2>Derniers résultats</TeamH2>
        {past.length === 0 && <p className="text-sm text-muted">Aucun résultat récent.</p>}
        {past.slice(0, 10).map((m) => (
          <MatchCard key={m.id} match={m} />
        ))}
      </section>
    </TeamFrame>
  );
}
