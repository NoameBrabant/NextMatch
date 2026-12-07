import type { Sport } from "@/lib/types";
import { BallIcon, CarIcon, FlagIcon, GamepadIcon } from "./Icons";

export const SPORT_LABEL: Record<Sport, string> = { foot: "Football", lol: "LoL", f1: "F1", rl: "Rocket League" };

/** Classes de couleur (fond doux + texte) propres à chaque sport */
export const SPORT_TONE: Record<Sport, string> = {
  foot: "bg-foot-soft text-foot",
  lol: "bg-lol-soft text-lol",
  f1: "bg-f1-soft text-f1",
  rl: "bg-rl-soft text-rl",
};

const SPORT_ICON = { foot: BallIcon, lol: GamepadIcon, f1: FlagIcon, rl: CarIcon } satisfies Record<Sport, unknown>;

export function SportIcon({ sport, size = 14, className }: { sport: Sport; size?: number; className?: string }) {
  const Icon = SPORT_ICON[sport];
  return <Icon size={size} strokeWidth={2.25} className={className} />;
}

export function SportBadge({ sport, label }: { sport: Sport; label: string }) {
  return (
    <span
      className={`inline-flex w-fit items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase ${SPORT_TONE[sport]}`}
    >
      <SportIcon sport={sport} size={12} /> {label}
    </span>
  );
}
