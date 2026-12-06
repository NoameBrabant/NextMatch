"use client";

import Link from "next/link";
import type { Team } from "@/lib/types";
import { useApp } from "@/components/AppProvider";
import { TeamFrame, TeamH2 } from "@/components/TeamFrame";
import { FollowButton } from "@/components/FollowButton";
import { SessionCard } from "@/components/SessionCard";
import { SportBadge } from "@/components/SportBadge";
import { dayLabel } from "@/lib/format";

/** Fiche d'un pilote ou d'une écurie de F1 */
export function F1TeamView({ team, now }: { team: Team; now: number }) {
  const { f1 } = useApp();
  const isDriver = team.kind === "driver";
  const constructor = isDriver ? f1.constructors.find((c) => c.id === team.teamId) : null;
  const lineup = isDriver ? [] : f1.drivers.filter((d) => d.teamId === team.id);
  const standing = (isDriver ? f1.driverStandings : f1.constructorStandings).find((s) => s.team.id === team.id);

  const sessions = f1.sessions.filter((s) => s.participants.includes(team.id));
  const upcoming = sessions.filter((s) => s.status !== "finished").sort((a, b) => a.startTime.localeCompare(b.startTime));
  const past = sessions
    .filter((s) => s.status === "finished" && s.results?.length)
    .sort((a, b) => b.startTime.localeCompare(a.startTime));

  return (
    <TeamFrame
      team={team}
      head={
        <>
          <SportBadge sport="f1" label={isDriver ? "Pilote" : "Écurie"} />
          <h1 className="font-display text-4xl font-black tracking-tight md:text-5xl">{team.name}</h1>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-ink">
            {isDriver && team.number != null && <span className="font-semibold text-ink">n° {team.number}</span>}
            {constructor && (
              <Link href={`/equipes/${encodeURIComponent(constructor.id)}`} className="font-semibold text-ink underline decoration-[var(--tc-a)] decoration-2 underline-offset-4 hover:decoration-[3px]">
                {constructor.name}
              </Link>
            )}
            {lineup.map((d) => (
              <Link key={d.id} href={`/equipes/${encodeURIComponent(d.id)}`} className="font-semibold text-ink underline decoration-[var(--tc-a)] decoration-2 underline-offset-4 hover:decoration-[3px]">
                {d.name}
              </Link>
            ))}
            {standing && (
              <span>
                P{standing.position} au championnat · {standing.points} pts
              </span>
            )}
          </p>
          <div>
            <FollowButton teamId={team.id} />
          </div>
        </>
      }
    >
      <section className="flex flex-col gap-3">
        <TeamH2>Prochaines séances</TeamH2>
        {upcoming.length === 0 && <p className="text-sm text-muted">Aucune séance programmée.</p>}
        {upcoming.slice(0, 10).map((s) => (
          <SessionCard key={s.id} session={s} now={now} />
        ))}
      </section>

      <section className="flex flex-col gap-3">
        <TeamH2>Derniers résultats</TeamH2>
        {past.length === 0 && <p className="text-sm text-muted">Aucun résultat récent.</p>}
        {past.length > 0 && (
          <ul className="tile flex flex-col divide-y divide-line">
            {past.slice(0, 12).map((s) => {
              const rows = (s.results ?? []).filter((r) => r.driver.id === team.id || r.constructor.id === team.id);
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <div className="text-base font-semibold">
                      {s.name} <span className="font-normal text-muted">· {s.grandPrix}</span>
                    </div>
                    <div className="text-xs text-muted">{dayLabel(s.startTime)}</div>
                  </div>
                  {rows.map((r) => (
                    <span key={r.driver.id} className="flex items-center gap-2">
                      {!isDriver && <span className="text-xs text-muted">{r.driver.shortName}</span>}
                      <span
                        className={`rounded-md px-2 py-0.5 text-xs font-bold tabular-nums ${
                          r.position != null && r.position <= 3 ? "bg-win text-on-win" : "bg-surface-3 text-ink"
                        }`}
                      >
                        {r.position != null ? `P${r.position}` : "Abandon"}
                      </span>
                      {r.points != null && <span className="w-12 text-right text-xs font-semibold tabular-nums">{r.points} pts</span>}
                    </span>
                  ))}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </TeamFrame>
  );
}
