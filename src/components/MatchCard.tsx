"use client";

import type { Match, MatchSide } from "@/lib/types";
import { timeLabel, untilLabel } from "@/lib/format";
import { TeamLogo } from "./TeamLogo";
import { SportBadge } from "./SportBadge";
import { useApp } from "./AppProvider";

function Side({ side, align, followed }: { side: MatchSide; align: "left" | "right"; followed: boolean }) {
  return (
    <div className={`flex min-w-0 flex-1 items-center gap-3 ${align === "right" ? "flex-row-reverse text-right" : ""}`}>
      <TeamLogo team={side.team} size={36} />
      <div className="min-w-0">
        <div className={`truncate text-sm font-semibold ${followed ? "text-white" : "text-white/80"}`}>
          <span className="hidden sm:inline">{side.team.name}</span>
          <span className="sm:hidden">{side.team.shortName}</span>
          {followed && <span className="ml-1 text-accent">★</span>}
        </div>
      </div>
    </div>
  );
}

export function MatchCard({ match, now }: { match: Match; now?: number }) {
  const { isFollowed } = useApp();
  const finished = match.status === "finished";
  const live = match.status === "live";

  return (
    <article className={`group rounded-xl bg-panel-2 px-4 py-3 transition hover:bg-panel-3 ${live ? "ring-1 ring-live/40" : ""}`}>
      <div className="mb-2 flex items-center justify-between gap-2 text-xs text-muted">
        <div className="flex items-center gap-2">
          <SportBadge sport={match.sport} label={match.leagueName} />
          {match.round && <span className="truncate">{match.round}</span>}
          {match.bestOf && <span>· BO{match.bestOf}</span>}
        </div>
        {live ? (
          <span className="flex items-center gap-1 font-bold text-live">
            <span className="h-2 w-2 animate-pulse rounded-full bg-live" /> EN DIRECT
          </span>
        ) : finished ? (
          <span>Terminé</span>
        ) : (
          <span>{untilLabel(match.startTime, now)}</span>
        )}
      </div>

      <div className="flex items-center gap-3">
        <Side side={match.home} align="left" followed={isFollowed(match.home.team.id)} />
        <div className="w-20 shrink-0 text-center">
          {finished || live ? (
            <div className="text-xl font-bold tabular-nums">
              <span className={finished && match.away.winner ? "text-muted" : ""}>{match.home.score ?? "-"}</span>
              <span className="mx-1 text-muted">:</span>
              <span className={finished && match.home.winner ? "text-muted" : ""}>{match.away.score ?? "-"}</span>
            </div>
          ) : (
            <div className="rounded-md bg-bg/60 px-2 py-1 text-sm font-bold tabular-nums">
              {timeLabel(match.startTime)}
            </div>
          )}
        </div>
        <Side side={match.away} align="right" followed={isFollowed(match.away.team.id)} />
      </div>
    </article>
  );
}
