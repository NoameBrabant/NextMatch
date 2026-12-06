import type { Sport } from "@/lib/types";
import { BallIcon, GamepadIcon } from "./Icons";

export function SportBadge({ sport, label }: { sport: Sport; label: string }) {
  const Icon = sport === "foot" ? BallIcon : GamepadIcon;
  return (
    <span
      className={`inline-flex w-fit items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase ${
        sport === "foot" ? "bg-foot-soft text-foot" : "bg-lol-soft text-lol"
      }`}
    >
      <Icon size={12} strokeWidth={2.25} /> {label}
    </span>
  );
}
