"use client";

import type { Match, MatchSide } from "@/lib/types";
import { timeLabel, untilLabel } from "@/lib/format";
import { TeamLogo } from "./TeamLogo";
import { SportBadge } from "./SportBadge";
import { useApp } from "./AppProvider";
import { StarIcon } from "./Icons";

function Side({ side, align, followed }: { side: MatchSide; align: "left" | "right"; followed: boolean }) {
  return (
    <div className={`flex min-w-0 flex-1 items-center gap-3 ${align === "right" ? "flex-row-reverse text-right" : ""}`}>
      <TeamLogo team={side.team} size={36} />
      <div className="min-w-0">
        <div
          className={`flex items-center gap-1 truncate text-sm ${align === "right" ? "flex-row-reverse" : ""} ${
            followed ? "font-bold text-ink" : "font-semibold text-ink/85"
          }`}
        >
          <span className="hidden truncate sm:inline">{side.team.name}</span>
          <span className="truncate sm:hidden">{side.team.shortName}</span>
          {followed && <StarIcon size={12} className="shrink-0 fill-current text-accent-ink" aria-label="Suivie" />}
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
    <article
      className={`group rounded-xl bg-surface-2 px-4 py-3 ring-1 ring-inset transition-all duration-200 hover:-translate-y-0.5 hover:bg-surface-3 hover:shadow-lg hover:shadow-shadow ${
        live ? "ring-live/50" : "ring-line"
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-2 text-xs text-muted">
        <div className="flex min-w-0 items-center gap-2">
          <SportBadge sport={match.sport} label={match.leagueName} />
          {match.round && <span className="truncate">{match.round}</span>}
          {match.bestOf && <span className="shrink-0">· BO{match.bestOf}</span>}
        </div>
        {live ? (
          <span className="flex shrink-0 items-center gap-1.5 font-bold text-live">
            <span className="h-2 w-2 animate-pulse rounded-full bg-live" /> EN DIRECT
          </span>
        ) : finished ? (
          <span className="shrink-0">Terminé</span>
        ) : (
          <span className="shrink-0">{untilLabel(match.startTime, now)}</span>
        )}
      </div>

      <div className="flex items-center gap-3">
        <Side side={match.home} align="left" followed={isFollowed(match.home.team.id)} />
        <div className="w-20 shrink-0 text-center">
          {finished || live ? (
            <div className="font-display text-xl font-bold tabular-nums">
              <span className={finished && match.away.winner ? "text-muted" : ""}>{match.home.score ?? "-"}</span>
              <span className="mx-1 text-muted">:</span>
              <span className={finished && match.home.winner ? "text-muted" : ""}>{match.away.score ?? "-"}</span>
            </div>
          ) : (
            <div className="rounded-lg bg-surface px-2 py-1 text-sm font-bold tabular-nums ring-1 ring-line">
              {timeLabel(match.startTime)}
            </div>
          )}
        </div>
        <Side side={match.away} align="right" followed={isFollowed(match.away.team.id)} />
      </div>
    </article>
  );
}
