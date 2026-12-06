"use client";

import { useTheme } from "@/lib/theme";
import { MoonIcon, SunIcon } from "./Icons";

/** Bouton jour / nuit. `variant="row"` pour la barre latérale, `"tab"` pour la barre d'onglets mobile. */
export function ThemeToggle({ variant = "row" }: { variant?: "row" | "tab" }) {
  const [theme, setTheme] = useTheme();
  const dark = theme === "dark";
  const next = dark ? "light" : "dark";
  const label = dark ? "Passer en mode jour" : "Passer en mode nuit";

  if (variant === "tab") {
    return (
      <button
        type="button"
        onClick={() => setTheme(next)}
        aria-label={label}
        title={label}
        className="flex flex-1 flex-col items-center gap-1 py-2 text-[11px] font-semibold text-muted transition-colors active:scale-95"
      >
        <span className="relative h-[22px] w-[22px]">
          <SunIcon size={22} className={`absolute inset-0 transition-all duration-300 ${dark ? "scale-50 rotate-90 opacity-0" : "opacity-100"}`} />
          <MoonIcon size={22} className={`absolute inset-0 transition-all duration-300 ${dark ? "opacity-100" : "scale-50 -rotate-90 opacity-0"}`} />
        </span>
        {dark ? "Nuit" : "Jour"}
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1 rounded-full bg-surface-2 p-1" role="radiogroup" aria-label="Thème">
      {(["light", "dark"] as const).map((t) => {
        const on = theme === t;
        const Icon = t === "light" ? SunIcon : MoonIcon;
        return (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => setTheme(t)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all active:scale-95 ${
              on ? "bg-surface text-ink shadow-sm shadow-shadow" : "text-muted hover:text-ink"
            }`}
          >
            <Icon size={14} />
            {t === "light" ? "Jour" : "Nuit"}
          </button>
        );
      })}
    </div>
  );
}
