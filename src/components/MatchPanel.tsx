"use client";

import Link from "next/link";
import { isSession, type CalendarEvent } from "@/lib/events";
import { FOOT_LEAGUES } from "@/lib/leagues";
import type { LolRankRow, Match } from "@/lib/types";
import { useApp } from "./AppProvider";
import { ConfrontationPanel } from "./ConfrontationPanel";
import { F1Panel } from "./F1Standings";
import { SidePanel } from "./SidePanel";
import { StandingsPanel } from "./StandingsPanel";
import { TeamLogo } from "./TeamLogo";
import { useBracket } from "./useBracket";

/** Coupe nationale, ou coupe d'Europe une fois la phase de ligue passée */
function isFootKnockout(match: Match): boolean {
  const league = FOOT_LEAGUES.find((l) => l.code === match.league);
  if (league?.espn) return true;
  return !!league?.cup && !!match.round && !/^(Journée|Phase de ligue)/.test(match.round);
}

function LolTable({ rows, highlight }: { rows: LolRankRow[]; highlight: string[] }) {
  const { isFollowed } = useApp();
  return (
    <div className="min-h-0 overflow-y-auto">
      <table className="w-full table-fixed text-sm">
        <thead>
          <tr className="text-[10px] font-bold tracking-wider text-muted uppercase">
            <th scope="col" className="w-8 pb-1.5 text-center">
              #
            </th>
            <th scope="col" className="pb-1.5 text-left">
              Équipe
            </th>
            <th scope="col" title="Victoires" className="w-10 pb-1.5 text-center">
              V
            </th>
            <th scope="col" title="Défaites" className="w-10 pb-1.5 text-center">
              D
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const playing = highlight.includes(r.team.id);
            return (
              <tr
                key={r.team.id}
                aria-current={playing ? "true" : undefined}
                className={`border-t border-line ${playing ? "bg-accent-soft font-bold" : isFollowed(r.team.id) ? "font-semibold" : ""}`}
              >
                <td className="py-1.5 text-center font-display font-bold text-muted tabular-nums">{r.position}</td>
                <td className="py-1.5 pr-1">
                  <Link href={`/equipes/${encodeURIComponent(r.team.id)}`} className="flex min-w-0 items-center gap-2 hover:underline">
                    <TeamLogo team={r.team} size={20} />
                    <span className="truncate">{r.team.name}</span>
                  </Link>
                </td>
                <td className="py-1.5 text-center tabular-nums">{r.wins}</td>
                <td className="py-1.5 text-center text-muted tabular-nums">{r.losses}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** LoL : le classement si le match compte pour une phase de ligue, sinon la carte du match */
function LolPanel({ match, onClose }: { match: Match; onClose: () => void }) {
  const response = useBracket("lol", match.league, match.startTime);
  if (!response) {
    return (
      <SidePanel title={match.leagueName} label={match.leagueName} onClose={onClose}>
        <p className="px-2 py-4 text-center text-sm text-muted">Chargement…</p>
      </SidePanel>
    );
  }
  const phase = response.data.find((p) => p.matchIds?.includes(match.id));
  if (phase?.table) {
    return (
      <SidePanel title={match.leagueName} label={`Classement ${match.leagueName}`} onClose={onClose}>
        <p className="text-center text-xs font-semibold text-muted">{phase.name}</p>
        <LolTable rows={phase.table} highlight={[match.home.team.id, match.away.team.id]} />
      </SidePanel>
    );
  }
  return <ConfrontationPanel match={match} tree={response.data.length ? match.league : undefined} onClose={onClose} />;
}

/** Panneau du match ou de la séance F1 sélectionnés dans le calendrier */
export function MatchPanel({ event, onClose }: { event: CalendarEvent; onClose: () => void }) {
  if (isSession(event)) return <F1Panel participants={event.participants} onClose={onClose} />;
  if (event.sport === "lol") return <LolPanel key={event.id} match={event} onClose={onClose} />;
  if (event.sport === "rl") return <ConfrontationPanel match={event} tree={event.tournamentPage} onClose={onClose} />;
  if (isFootKnockout(event)) return <ConfrontationPanel match={event} tree={event.league} onClose={onClose} />;
  return <StandingsPanel match={event} onClose={onClose} />;
}
