"use client";

import { useState } from "react";
import type { MatchSide, Team } from "@/lib/types";
import { useTeamColor } from "@/lib/teamColor";
import { UnknownLogo } from "./UnknownLogo";

export function TeamLogo({ team, size = 32 }: { team: Team; size?: number }) {
  const color = useTeamColor(team);
  // Image qui ne charge pas (introuvable, refusée…) : on bascule sur le repli sans image
  const [broken, setBroken] = useState<string | null>(null);
  const failed = broken !== null && broken === team.logo;
  const onError = () => setBroken(team.logo);

  if (team.logo && team.logoDark && !failed) {
    // Deux versions du logo (Rocket League) : une par thème, le CSS montre la bonne
    const style = { width: size, height: size };
    return (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={team.logo} alt="" width={size} height={size} className="shrink-0 object-contain dark:hidden" style={style} loading="lazy" referrerPolicy="no-referrer" onError={onError} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={team.logoDark} alt="" width={size} height={size} className="hidden shrink-0 object-contain dark:block" style={style} loading="lazy" referrerPolicy="no-referrer" onError={onError} />
      </>
    );
  }
  if (team.logo && !failed) {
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
        // Liquipedia refuse les images demandées depuis un autre site (403) : pas de Referer
        referrerPolicy="no-referrer"
        onError={onError}
      />
    );
  }
  // Pilote sans photo : son numéro, dans une pastille cerclée de la couleur de son écurie
  if (team.kind === "driver") {
    return (
      <span
        className="flex shrink-0 items-center justify-center rounded-full font-bold text-ink"
        style={{
          width: size,
          height: size,
          fontSize: size * 0.32,
          boxShadow: `inset 0 0 0 ${Math.max(2, size / 14)}px ${color}`,
          background: `color-mix(in oklab, ${color} 24%, var(--card))`,
        }}
      >
        {team.number ?? team.shortName.slice(0, 3)}
      </span>
    );
  }
  // Équipe sans logo
  return <UnknownLogo size={size} />;
}

/**
 * Logo d'un côté de match. Adversaire pas encore connu : les logos des deux équipes
 * qui peuvent prendre la place, en diagonale dans le même carré.
 */
export function SideLogo({ side, size = 32 }: { side: MatchSide; size?: number }) {
  const [a, b] = side.candidates ?? [];
  if (!a || !b) return <TeamLogo team={side.team} size={size} />;
  const small = Math.round(size * 0.64);
  return (
    <span className="relative flex shrink-0" style={{ width: size, height: size }} title={side.team.name}>
      <span className="absolute top-0 left-0 flex">
        <TeamLogo team={a} size={small} />
      </span>
      <span className="absolute right-0 bottom-0 flex">
        <TeamLogo team={b} size={small} />
      </span>
    </span>
  );
}
