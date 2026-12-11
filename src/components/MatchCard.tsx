"use client";

import type { Match, MatchSide } from "@/lib/types";
import { timeLabel } from "@/lib/format";
import { useMatchColors } from "@/lib/teamColor";
import { SideLogo } from "./TeamLogo";
import { useApp } from "./AppProvider";
import { StarIcon } from "./Icons";
import { Ticket, TicketField, seatOf } from "./Ticket";

function Side({
  side,
  align,
  followed,
  dim,
  role,
  finished,
}: {
  side: MatchSide;
  align: "left" | "right";
  followed: boolean;
  dim: boolean;
  role: string | null;
  finished: boolean;
}) {
  return (
    <div
      className={`flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center sm:gap-3 ${align === "right" ? "sm:flex-row-reverse sm:text-right" : "sm:flex-row sm:text-left"}`}
    >
      <SideLogo side={side} size={44} />
      <div className={`max-w-full min-w-0 ${dim ? "text-muted" : ""}`}>
        <div className={`flex items-center justify-center gap-1.5 ${align === "right" ? "sm:flex-row-reverse sm:justify-start" : "sm:justify-start"}`}>
          <span className={`truncate text-base leading-tight ${followed ? "font-bold" : "font-semibold"}`}>
            <span className="hidden sm:inline">{side.team.name}</span>
            <span className="sm:hidden">{side.team.shortName}</span>
          </span>
          {followed && <StarIcon size={12} className="shrink-0 fill-current text-accent-ink" aria-label="Suivie" />}
        </div>
        {((finished && side.winner) || role || side.team.placeholder) && (
          <div className="mt-0.5 hidden text-[10px] font-semibold tracking-[0.14em] text-muted uppercase sm:block">
            {finished && side.winner ? "Vainqueur" : side.team.placeholder ? "Adversaire à venir" : role}
          </div>
        )}
      </div>
    </div>
  );
}

export function MatchCard({ match, now }: { match: Match; now?: number }) {
  const { isFollowed, isUncertain } = useApp();
  const [home, away] = useMatchColors(match.home.team, match.away.team);
  // Données enregistrées dépassées : on ne montre ni score ni statut avant la mise à jour
  const uncertain = isUncertain(match);
  const finished = !uncertain && match.status === "finished";
  const live = !uncertain && match.status === "live";
  const foot = match.sport === "foot";
  const seat = seatOf(match.id, match.sport);

  return (
    <Ticket
      id={match.id}
      sport={match.sport}
      leagueName={match.leagueName}
      startTime={match.startTime}
      timeTbd={match.timeTbd}
      status={match.status}
      now={now}
      uncertain={uncertain}
      colorA={home}
      colorB={away}
      tags={
        <>
          {match.round && <span className="truncate">{match.round}</span>}
          {match.bestOf && <span className="shrink-0">· BO{match.bestOf}</span>}
        </>
      }
      fields={
        <>
          <TicketField label="Compétition" value={match.leagueName} className="hidden sm:block" />
          <TicketField label={foot ? "Coup d'envoi" : "Début"} value={match.timeTbd ? "À confirmer" : timeLabel(match.startTime)} className="hidden sm:block" />
          <TicketField
            label={foot ? "Journée" : "Format"}
            value={foot ? (match.round?.replace(/^Journée\s*/i, "") ?? "—") : match.bestOf ? `Best of ${match.bestOf}` : "—"}
          />
          <TicketField label={seat.label} value={seat.value} className="ml-auto text-right" />
        </>
      }
    >
      <div className="flex items-center gap-2 sm:gap-4">
        <Side
          side={match.home}
          align="left"
          followed={isFollowed(match.home.team.id)}
          dim={finished && match.away.winner}
          role={foot ? "Domicile" : null}
          finished={finished}
        />
        <div className="w-[4.5rem] shrink-0 text-center sm:w-24">
          {uncertain ? (
            <div className="flex flex-col items-center gap-1">
              <span className="text-[10px] font-bold tracking-[0.3em] text-muted">VS</span>
              <span className="animate-pulse text-xs font-semibold text-muted">Mise à jour…</span>
            </div>
          ) : finished || live ? (
            <div className="font-display text-2xl leading-none sm:text-[28px] font-bold tracking-tight tabular-nums">
              <span className={finished && match.away.winner ? "text-muted" : ""}>{match.home.score ?? "-"}</span>
              <span className="mx-1 text-muted sm:mx-1.5">–</span>
              <span className={finished && match.home.winner ? "text-muted" : ""}>{match.away.score ?? "-"}</span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1">
              <span className="text-[10px] font-bold tracking-[0.3em] text-muted">VS</span>
              {match.timeTbd ? (
                <span className="text-xs leading-tight font-semibold text-muted">Heure à confirmer</span>
              ) : (
                <span className="font-display text-2xl leading-none font-bold tracking-tight tabular-nums">
                  {timeLabel(match.startTime)}
                </span>
              )}
            </div>
          )}
        </div>
        <Side
          side={match.away}
          align="right"
          followed={isFollowed(match.away.team.id)}
          dim={finished && match.home.winner}
          role={foot ? "Extérieur" : null}
          finished={finished}
        />
      </div>
    </Ticket>
  );
}
