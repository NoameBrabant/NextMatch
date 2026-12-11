"use client";

import { useEffect, useState } from "react";
import type { BracketResponse, Sport } from "@/lib/types";
import { useApp } from "./AppProvider";

/**
 * Arbre et classements d'une compétition, relus à chaque rafraîchissement des données.
 * null : en cours de chargement. `key` vide : rien à charger.
 */
export function useBracket(sport: Sport, key: string | undefined, date?: string): BracketResponse | null {
  const { updatedAt } = useApp();
  const [state, setState] = useState<{ url: string; response: BracketResponse } | null>(null);
  const url = key ? `/api/bracket?${new URLSearchParams({ sport, key, ...(date ? { date } : {}) })}` : null;

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    (async () => {
      let response: BracketResponse;
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        response = (await res.json()) as BracketResponse;
      } catch {
        response = { data: [], error: "Arbre indisponible pour le moment" };
      }
      if (cancelled) return;
      // Un échec n'efface pas un arbre déjà affiché
      setState((prev) => (!response.data.length && prev?.url === url && prev.response.data.length ? prev : { url, response }));
    })();
    return () => {
      cancelled = true;
    };
  }, [url, updatedAt]);

  return state && state.url === url ? state.response : null;
}
