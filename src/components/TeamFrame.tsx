"use client";

import type { CSSProperties } from "react";
import type { Team } from "@/lib/types";
import { useTeamColor } from "@/lib/teamColor";
import { TeamLogo } from "./TeamLogo";

/**
 * Page d'une équipe : en-tête et accents à la couleur de l'équipe.
 * `head` : ce qui s'affiche à côté du logo (badge, nom, infos, bouton).
 */
export function TeamFrame({ team, head, children }: { team: Team; head: React.ReactNode; children: React.ReactNode }) {
  const color = useTeamColor(team);
  return (
    <div className="flex flex-col gap-8" style={{ "--tc-a": color } as CSSProperties}>
      <header className="band-team -mx-4 -mt-6 flex items-end gap-6 px-4 pt-14 pb-7 md:-mx-8 md:px-8">
        <span
          className="flex shrink-0 items-center justify-center rounded-[28px] p-3"
          style={{
            background: `color-mix(in oklab, ${color} 20%, var(--card))`,
            boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${color} 40%, transparent), 0 18px 40px -22px ${color}`,
          }}
        >
          <TeamLogo team={team} size={88} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-2">{head}</div>
      </header>
      {children}
    </div>
  );
}

/** Titre de section avec un trait à la couleur de l'équipe de la page */
export function TeamH2({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight">
      <span className="h-5 w-1.5 rounded-full" style={{ background: "var(--tc-a)" }} />
      {children}
    </h2>
  );
}
