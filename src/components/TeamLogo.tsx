"use client";

import type { Team } from "@/lib/types";
import { useTeamColor } from "@/lib/teamColor";

export function TeamLogo({ team, size = 32 }: { team: Team; size?: number }) {
  const color = useTeamColor(team);
  if (team.logo && team.logoDark) {
    // Deux versions du logo (Rocket League) : une par thème, le CSS montre la bonne
    const style = { width: size, height: size };
    return (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={team.logo} alt="" width={size} height={size} className="shrink-0 object-contain dark:hidden" style={style} loading="lazy" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={team.logoDark} alt="" width={size} height={size} className="hidden shrink-0 object-contain dark:block" style={style} loading="lazy" />
      </>
    );
  }
  if (team.logo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={team.logo}
        alt=""
        width={size}
        height={size}
        className={`shrink-0 object-contain ${team.kind === "driver" ? "rounded-full bg-surface-3 object-top" : ""}`}
        style={{
          width: size,
          height: size,
          // Pilote : photo cerclée de la couleur de son écurie
          boxShadow: team.kind === "driver" && team.color ? `0 0 0 2px ${team.color}` : undefined,
          objectFit: team.kind === "driver" ? "cover" : "contain",
        }}
        loading="lazy"
      />
    );
  }
  // Sans image : pastille teintée à la couleur de l'équipe (cerclée pour la F1)
  const ring = team.sport === "f1" ? `inset 0 0 0 ${Math.max(2, size / 14)}px ${color}` : `inset 0 0 0 1px color-mix(in oklab, ${color} 45%, transparent)`;
  const label = team.sport === "f1" && team.kind === "driver" && team.number != null ? String(team.number) : team.shortName.slice(0, 3);
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full font-bold text-ink"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.32,
        boxShadow: ring,
        background: `color-mix(in oklab, ${color} 24%, var(--card))`,
      }}
    >
      {label}
    </span>
  );
}
