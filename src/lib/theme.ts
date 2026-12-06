"use client";

import { useEffect, useSyncExternalStore } from "react";
import { THEME_KEY } from "./theme-script";
import { getDesktop } from "./desktop";

export type Theme = "light" | "dark";

function current(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function subscribe(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => obs.disconnect();
}

function apply(theme: Theme, animate: boolean) {
  const root = document.documentElement;
  if (animate) {
    root.classList.add("theme-anim");
    window.setTimeout(() => root.classList.remove("theme-anim"), 300);
  }
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
}

/** Thème affiché (null pendant le rendu serveur). */
export function useTheme(): [Theme | null, (t: Theme) => void] {
  const theme = useSyncExternalStore(subscribe, current, () => null);
  const set = (t: Theme) => {
    try {
      localStorage.setItem(THEME_KEY, t);
    } catch {}
    apply(t, true);
  };
  return [theme, set];
}

/**
 * Suit le thème du système tant que l'utilisateur n'a rien choisi,
 * et prévient l'app de bureau pour accorder la barre de titre.
 */
export function ThemeWatcher() {
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystem = () => {
      let stored: string | null = null;
      try {
        stored = localStorage.getItem(THEME_KEY);
      } catch {}
      if (!stored) apply(media.matches ? "dark" : "light", true);
    };
    media.addEventListener("change", onSystem);

    const notify = () => getDesktop()?.setTheme?.(current());
    notify();
    const unsubscribe = subscribe(notify);
    return () => {
      media.removeEventListener("change", onSystem);
      unsubscribe();
    };
  }, []);
  return null;
}
