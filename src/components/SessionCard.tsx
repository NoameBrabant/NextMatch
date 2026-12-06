"use client";

import type { F1Result, F1Session } from "@/lib/types";
import { timeLabel, untilLabel } from "@/lib/format";
import { SportBadge } from "./SportBadge";
import { TeamLogo } from "./TeamLogo";
import { useApp } from "./AppProvider";
import { StarIcon } from "./Icons";
import type { CSSProperties } from "react";
import { readableTeamColor } from "@/lib/teamColor";

function isFav(r: F1Result, isFollowed: (id: string) => boolean) {
  return isFollowed(r.driver.id) || isFollowed(r.constructor.id);
}

/** Ligne de classement : position, pilote, écurie, temps et points */
export function ResultRow({ r, fav }: { r: F1Result; fav: boolean }) {
  return (
    <li
      className={`flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm ${fav ? "bg-accent-soft font-semibold" : ""}`}
    >
      <span className="w-6 shrink-0 text-right font-display font-bold text-muted tabular-nums">{r.position ?? "–"}</span>
      <span className="h-4 w-1 shrink-0 rounded-full" style={{ background: r.constructor.color ?? "currentColor" }} />
      <TeamLogo team={r.driver} size={24} />
      <span className="min-w-0 flex-1 truncate">
        {r.driver.name}
        {fav && <StarIcon size={11} className="ml-1 inline fill-current align-baseline text-accent-ink" aria-label="Suivi" />}
        <span className="ml-2 text-xs font-normal text-muted">{r.constructor.name}</span>
      </span>
      <span className="shrink-0 text-xs text-muted tabular-nums">{r.time ?? ""}</span>
      {r.points != null && <span className="w-12 shrink-0 text-right text-xs font-bold tabular-nums">{r.points} pts</span>}
    </li>
  );
}

export function SessionCard({ session, now, full = false }: { session: F1Session; now?: number; full?: boolean }) {
  const { isFollowed, f1 } = useApp();
  // Fondu à la couleur de l'écurie suivie qui participe, sinon aux couleurs de l'app
  const favTeam = [...f1.constructors, ...f1.drivers].find((t) => isFollowed(t.id) && session.participants.includes(t.id));
  const glow = favTeam?.color ? readableTeamColor(favTeam.color) : "var(--coral)";
  const finished = session.status === "finished";
  const live = session.status === "live";
  const results = session.results ?? [];
  const podium = results.slice(0, 3);
  const favs = results.filter((r) => isFav(r, isFollowed) && (r.position ?? 99) > 3);
  const isMain = session.type === "race" || session.type === "sprint";

  return (
    <article
      className={`tile tile-link tile-edge glow-duo px-5 pt-4 pb-4 ${live ? "outline-2 -outline-offset-2 outline-live/60" : ""}`}
      style={{ "--tc-a": glow, "--tc-b": "var(--peach)" } as CSSProperties}
    >
      <div className="mb-3 flex items-center justify-between gap-2 text-xs text-muted">
        <div className="flex min-w-0 items-center gap-2">
          <SportBadge sport="f1" label={session.leagueName} />
          <span className="truncate">Manche {session.round}</span>
        </div>
        {live ? (
          <span className="flex shrink-0 items-center gap-1.5 font-bold text-live">
            <span className="h-2 w-2 animate-pulse rounded-full bg-live" /> EN DIRECT
          </span>
        ) : finished ? (
          <span className="shrink-0 font-medium">Terminé</span>
        ) : (
          <span className="shrink-0 font-medium">{untilLabel(session.startTime, now)}</span>
        )}
      </div>

      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <div className={`font-display leading-tight tracking-tight ${isMain ? "text-xl font-bold" : "text-lg font-semibold"}`}>{session.name}</div>
          <div className="mt-0.5 truncate text-sm text-muted">
            {session.grandPrix} · {session.location}
          </div>
        </div>
        {finished && podium.length > 0 && !full ? (
          <ol className="flex shrink-0 items-center gap-3" aria-label="Podium">
            {podium.map((r) => (
              <li key={r.driver.id} className="flex items-center gap-1.5 text-sm font-semibold">
                <span className="text-xs font-bold text-muted">P{r.position}</span>
                <TeamLogo team={r.driver} size={30} />
                <span className={`hidden sm:inline ${isFav(r, isFollowed) ? "text-accent-ink" : ""}`}>{r.driver.shortName}</span>
              </li>
            ))}
          </ol>
        ) : !finished ? (
          <div className="w-24 shrink-0 text-center font-display text-2xl leading-none font-bold tracking-tight tabular-nums">
            {timeLabel(session.startTime)}
          </div>
        ) : null}
      </div>

      {finished && !full && favs.length > 0 && (
        <p className="mt-3 border-t border-line pt-2.5 text-sm text-muted">
          Tes favoris :{" "}
          {favs.map((r, i) => (
            <span key={r.driver.id} className="font-semibold text-ink">
              {i > 0 && ", "}P{r.position} {r.driver.shortName}
            </span>
          ))}
        </p>
      )}

      {full && results.length > 0 && (
        <ol className="mt-3 flex flex-col gap-0.5 border-t border-line pt-2">
          {results.map((r) => (
            <ResultRow key={r.driver.id} r={r} fav={isFav(r, isFollowed)} />
          ))}
        </ol>
      )}
    </article>
  );
}

