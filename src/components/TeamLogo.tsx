import type { Team } from "@/lib/types";
import { SPORT_TONE } from "./SportBadge";

export function TeamLogo({ team, size = 32 }: { team: Team; size?: number }) {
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
  // F1 sans image : pastille cerclée de la couleur de l'écurie
  const ring = team.sport === "f1" && team.color ? `inset 0 0 0 ${Math.max(2, size / 14)}px ${team.color}` : undefined;
  const label = team.sport === "f1" && team.kind === "driver" && team.number != null ? String(team.number) : team.shortName.slice(0, 3);
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full font-bold ${SPORT_TONE[team.sport]}`}
      style={{ width: size, height: size, fontSize: size * 0.32, boxShadow: ring }}
    >
      {label}
    </span>
  );
}
