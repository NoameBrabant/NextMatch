"use client";

import Link from "next/link";
import { useState } from "react";
import type { Match, MatchSide } from "@/lib/types";
import { useApp } from "./AppProvider";
import { TeamLogo } from "./TeamLogo";
import { StarIcon, TrophyIcon } from "./Icons";

function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

function TeamName({ side, reverse }: { side: MatchSide; reverse?: boolean }) {
  const { isFollowed } = useApp();
  return (
    <Link
      href={`/equipes/${encodeURIComponent(side.team.id)}`}
      className={`flex min-w-0 flex-1 items-center gap-2 hover:underline ${reverse ? "flex-row-reverse text-right" : ""} ${
        side.winner ? "font-bold" : "text-muted"
      }`}
    >
      <TeamLogo team={side.team} size={22} />
      <span className="truncate">
        <span className="hidden sm:inline">{side.team.name}</span>
        <span className="sm:hidden">{side.team.shortName}</span>
      </span>
      {isFollowed(side.team.id) && <StarIcon size={11} className="shrink-0 fill-current text-accent-ink" aria-label="Suivie" />}
    </Link>
  );
}

function Row({ match }: { match: Match }) {
  return (
    <li className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm">
      <span className="w-14 shrink-0 text-xs text-muted tabular-nums">{shortDate(match.startTime)}</span>
      <TeamName side={match.home} reverse />
      <span className="w-12 shrink-0 text-center font-display font-bold tabular-nums">
        {match.home.score ?? "-"} – {match.away.score ?? "-"}
      </span>
      <TeamName side={match.away} />
    </li>
  );
}

/** Bilan des derniers Worlds de LoL : le champion et tous les résultats, phase par phase */
export function LolWorlds() {
  const { matches } = useApp();
  const [all, setAll] = useState(false);

  const played = matches
    .filter((m) => m.league === "WORLDS" && m.status === "finished")
    .sort((a, b) => b.startTime.localeCompare(a.startTime));
  if (played.length === 0) return null;

  // Seulement la dernière édition
  const year = played[0].startTime.slice(0, 4);
  const edition = played.filter((m) => m.startTime.startsWith(year));
  const final = edition.find((m) => m.round === "Finale") ?? null;
  const champion = final ? (final.home.winner ? final.home : final.away) : null;

  // Phases de la plus récente à la plus ancienne
  const phases = new Map<string, Match[]>();
  for (const m of edition) {
    const name = m.round ?? "Matchs";
    phases.set(name, [...(phases.get(name) ?? []), m]);
  }

  return (
    <section className="flex flex-col gap-3" aria-label={`Worlds ${year}`}>
      <h2 className="flex items-center gap-2 font-display text-lg font-bold tracking-tight">
        <TrophyIcon size={18} className="text-accent-ink" /> Worlds {year}
      </h2>
      <div className="tile flex min-w-0 flex-col gap-2 p-3">
        {champion && final && (
          <>
            <div className="flex items-center gap-3 px-2 pt-1">
              <TeamLogo team={champion.team} size={44} />
              <div className="min-w-0">
                <div className="text-xs font-bold tracking-wider text-muted uppercase">Champion du monde</div>
                <div className="truncate font-display text-xl font-bold tracking-tight">{champion.team.name}</div>
              </div>
            </div>
            {!all && (
              <ul>
                <Row match={final} />
              </ul>
            )}
          </>
        )}
        {(all || !final) &&
          [...phases].map(([name, games]) => (
            <div key={name}>
              <h3 className="px-2 pt-1 pb-1 text-xs font-bold tracking-wider text-muted uppercase">{name}</h3>
              <ul className="flex flex-col gap-0.5">
                {games.map((m) => (
                  <Row key={m.id} match={m} />
                ))}
              </ul>
            </div>
          ))}
        {final && (
          <button
            type="button"
            onClick={() => setAll((v) => !v)}
            className="self-start rounded-full px-3 py-1 text-xs font-semibold text-accent-ink transition-all hover:bg-surface-3 active:scale-95"
          >
            {all ? "Réduire" : `Voir les ${edition.length} matchs`}
          </button>
        )}
      </div>
    </section>
  );
}
