"use client";

import { useTheme } from "@/lib/theme";
import { MoonIcon, SunIcon } from "./Icons";

/** Choix jour / nuit, affiché dans les paramètres. */
export function ThemeToggle() {
  const [theme, setTheme] = useTheme();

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
              on ? "bg-card text-ink shadow-sm shadow-shadow" : "text-muted hover:text-ink"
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
