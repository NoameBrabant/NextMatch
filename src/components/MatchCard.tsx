"use client";

import type { CSSProperties } from "react";
import type { Match, MatchSide } from "@/lib/types";
import { timeLabel, untilLabel } from "@/lib/format";
import { useMatchColors } from "@/lib/teamColor";
import { TeamLogo } from "./TeamLogo";
import { SportBadge } from "./SportBadge";
import { useApp } from "./AppProvider";
import { StarIcon } from "./Icons";

function Side({
  side,
  align,
  followed,
  dim,
}: {
  side: MatchSide;
  align: "left" | "right";
  followed: boolean;
  dim: boolean;
}) {
  return (
    <div className={`flex min-w-0 flex-1 items-center gap-3 ${align === "right" ? "flex-row-reverse text-right" : ""}`}>
      <TeamLogo team={side.team} size={44} />
      <div className={`min-w-0 ${dim ? "text-muted" : ""}`}>
        <div className={`flex items-center gap-1.5 ${align === "right" ? "flex-row-reverse" : ""}`}>
          <span className={`truncate text-base leading-tight ${followed ? "font-bold" : "font-semibold"}`}>
            <span className="hidden sm:inline">{side.team.name}</span>
            <span className="sm:hidden">{side.team.shortName}</span>
          </span>
          {followed && <StarIcon size={12} className="shrink-0 fill-current text-accent-ink" aria-label="Suivie" />}
        </div>
      </div>
    </div>
  );
}

export function MatchCard({ match, now }: { match: Match; now?: number }) {
  const { isFollowed } = useApp();
  const [home, away] = useMatchColors(match.home.team, match.away.team);
  const finished = match.status === "finished";
  const live = match.status === "live";

  return (
    <article
      className={`tile tile-link tile-edge glow-duo px-5 pt-4 pb-4 ${live ? "outline-2 -outline-offset-2 outline-live/60" : ""}`}
      style={{ "--tc-a": home, "--tc-b": away } as CSSProperties}
    >
      <div className="mb-3 flex items-center justify-between gap-2 text-xs text-muted">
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
          <span className="shrink-0 font-medium">Terminé</span>
        ) : (
          <span className="shrink-0 font-medium">{untilLabel(match.startTime, now)}</span>
        )}
      </div>

      <div className="flex items-center gap-4">
        <Side
          side={match.home}
          align="left"
          followed={isFollowed(match.home.team.id)}
          dim={finished && match.away.winner}
        />
        <div className="w-24 shrink-0 text-center">
          {finished || live ? (
            <div className="font-display text-[28px] leading-none font-bold tracking-tight tabular-nums">
              <span className={finished && match.away.winner ? "text-muted" : ""}>{match.home.score ?? "-"}</span>
              <span className="mx-1.5 text-muted">–</span>
              <span className={finished && match.home.winner ? "text-muted" : ""}>{match.away.score ?? "-"}</span>
            </div>
          ) : (
            <div className="font-display text-2xl leading-none font-bold tracking-tight tabular-nums">
              {timeLabel(match.startTime)}
            </div>
          )}
        </div>
        <Side
          side={match.away}
          align="right"
          followed={isFollowed(match.away.team.id)}
          dim={finished && match.home.winner}
        />
      </div>
    </article>
  );
}
