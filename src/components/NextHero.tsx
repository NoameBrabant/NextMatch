"use client";

import type { CSSProperties } from "react";
import type { F1Session, Match, MatchSide } from "@/lib/types";
import { dayLabel, timeLabel, untilDayLabel, untilLabel } from "@/lib/format";
import { readableTeamColor, useMatchColors } from "@/lib/teamColor";
import { SportBadge, SportIcon } from "./SportBadge";
import { SideLogo, TeamLogo } from "./TeamLogo";
import { useApp } from "./AppProvider";

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-xs font-bold tracking-[0.14em] text-ink uppercase">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60 motion-reduce:hidden" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
      </span>
      {children}
    </div>
  );
}

function Clock({ iso, now, timeTbd }: { iso: string; now: number; timeTbd?: boolean }) {
  return (
    <div className="flex flex-col items-center">
      <span className="font-display text-5xl leading-none font-bold tracking-tight tabular-nums md:text-6xl">
        {timeTbd ? "--:--" : timeLabel(iso)}
      </span>
      <span className="mt-2 text-sm font-semibold">{dayLabel(iso)}</span>
      {timeTbd && <span className="text-xs text-muted">Heure à confirmer</span>}
      <span className="mt-3 rounded-full bg-accent px-3 py-1 text-xs font-bold text-on-accent">
        {timeTbd ? untilDayLabel(iso, now) : untilLabel(iso, now)}
      </span>
    </div>
  );
}

function HeroTeam({ side, color }: { side: MatchSide; color: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-3 text-center">
      <span
        className="flex items-center justify-center rounded-full p-2"
        style={{ background: `color-mix(in oklab, ${color} 22%, transparent)`, boxShadow: `0 0 0 1px color-mix(in oklab, ${color} 45%, transparent)` }}
      >
        <SideLogo side={side} size={76} />
      </span>
      <span className="max-w-full truncate font-display text-lg font-bold tracking-tight">{side.team.name}</span>
    </div>
  );
}

export function NextMatchHero({ match, now }: { match: Match; now: number }) {
  const [home, away] = useMatchColors(match.home.team, match.away.team);
  return (
    <section
      aria-label="Prochain match"
      className="tile tile-edge glow-hero p-6 md:p-8"
      style={{ "--tc-a": home, "--tc-b": away } as CSSProperties}
    >
      <div className="mb-6 flex items-center justify-between gap-3">
        <Eyebrow>Prochain match</Eyebrow>
        <SportBadge sport={match.sport} label={match.leagueName} />
      </div>
      <div className="flex items-center justify-between gap-4">
        <HeroTeam side={match.home} color={home} />
        <Clock iso={match.startTime} now={now} timeTbd={match.timeTbd} />
        <HeroTeam side={match.away} color={away} />
      </div>
    </section>
  );
}

export function NextSessionHero({ session, now }: { session: F1Session; now: number }) {
  const { f1, isFollowed } = useApp();
  const fav = [...f1.constructors, ...f1.drivers].find((t) => isFollowed(t.id) && session.participants.includes(t.id));
  const a = fav?.color ? readableTeamColor(fav.color) : "var(--projecteur)";
  return (
    <section
      aria-label="Prochaine séance"
      className="tile tile-edge glow-hero p-6 md:p-8"
      style={{ "--tc-a": a, "--tc-b": "var(--projecteur)" } as CSSProperties}
    >
      <div className="mb-6 flex items-center justify-between gap-3">
        <Eyebrow>Prochaine séance</Eyebrow>
        <SportBadge sport="f1" label={`Manche ${session.round}`} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-6">
        <div className="flex min-w-0 items-center gap-5">
          <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl bg-f1-soft text-f1 shadow-[inset_0_0_0_1px_var(--line)]">
            {fav?.kind === "constructor" && fav.logo ? <TeamLogo team={fav} size={52} /> : <SportIcon sport="f1" size={34} />}
          </span>
          <div className="min-w-0">
            <div className="font-display text-3xl leading-tight font-bold tracking-tight">{session.name}</div>
            <div className="mt-1 truncate text-base font-medium">{session.grandPrix}</div>
            <div className="truncate text-sm">
              {session.circuit} · {session.location}
            </div>
          </div>
        </div>
        <Clock iso={session.startTime} now={now} />
      </div>
    </section>
  );
}
