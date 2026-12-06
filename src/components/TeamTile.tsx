"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import type { Team } from "@/lib/types";
import { useTeamColor } from "@/lib/teamColor";
import { useApp } from "./AppProvider";
import { FollowButton } from "./FollowButton";
import { TeamLogo } from "./TeamLogo";

/** Tuile d'une équipe, d'un pilote ou d'une écurie, avec un fondu à sa couleur. */
export function TeamTile({ team, sub }: { team: Team; sub?: string }) {
  const { isFollowed } = useApp();
  const color = useTeamColor(team);
  const on = isFollowed(team.id);
  return (
    <Link
      href={`/equipes/${encodeURIComponent(team.id)}`}
      className={`tile tile-link glow-solo flex items-center gap-3.5 p-3.5 ${on ? "tile-edge" : ""}`}
      style={{ "--tc-a": color } as CSSProperties}
    >
      <span
        className="flex shrink-0 items-center justify-center rounded-2xl p-1.5"
        style={{ background: `color-mix(in oklab, ${color} 16%, transparent)` }}
      >
        <TeamLogo team={team} size={40} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base leading-tight font-semibold">{team.name}</span>
        {sub && <span className="mt-0.5 block truncate text-sm text-muted">{sub}</span>}
      </span>
      <FollowButton teamId={team.id} compact />
    </Link>
  );
}

/** Tuile de forme du Récap : équipe, ligne d'info et série de résultats. */
export function FormTile({ team, sub, children }: { team: Team; sub: string; children: React.ReactNode }) {
  const color = useTeamColor(team);
  return (
    <Link
      href={`/equipes/${encodeURIComponent(team.id)}`}
      className="tile tile-link tile-edge glow-solo flex items-center gap-3.5 p-4"
      style={{ "--tc-a": color } as CSSProperties}
    >
      <span
        className="flex shrink-0 items-center justify-center rounded-2xl p-1.5"
        style={{ background: `color-mix(in oklab, ${color} 16%, transparent)` }}
      >
        <TeamLogo team={team} size={40} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base leading-tight font-semibold">{team.name}</span>
        <span className="mt-0.5 block truncate text-sm text-muted">{sub}</span>
      </span>
      <span className="flex gap-1">{children}</span>
    </Link>
  );
}
