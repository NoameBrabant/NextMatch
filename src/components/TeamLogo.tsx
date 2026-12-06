import type { Team } from "@/lib/types";

export function TeamLogo({ team, size = 32 }: { team: Team; size?: number }) {
  if (team.logo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={team.logo}
        alt=""
        width={size}
        height={size}
        className="shrink-0 object-contain"
        style={{ width: size, height: size }}
        loading="lazy"
      />
    );
  }
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full font-bold ${
        team.sport === "foot" ? "bg-foot-soft text-foot" : "bg-lol-soft text-lol"
      }`}
      style={{ width: size, height: size, fontSize: size * 0.32 }}
    >
      {team.shortName.slice(0, 3)}
    </span>
  );
}
