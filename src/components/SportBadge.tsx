import type { Sport } from "@/lib/types";

export function SportBadge({ sport, label }: { sport: Sport; label: string }) {
  return (
    <span
      className={`inline-flex w-fit items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase ${
        sport === "foot" ? "bg-foot/10 text-foot" : "bg-lol/10 text-lol"
      }`}
    >
      {sport === "foot" ? "⚽" : "🎮"} {label}
    </span>
  );
}
