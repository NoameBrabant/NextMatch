"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { DataResponse } from "@/app/api/data/route";
import type { Match, Team } from "@/lib/types";
import { useStored } from "@/lib/storage";

export interface AlertSettings {
  enabled: boolean;
  /** Minutes avant le début du match */
  leadMinutes: number;
}

interface AppState {
  loading: boolean;
  matches: Match[];
  teams: Team[];
  errors: string[];
  demo: boolean;
  updatedAt: string | null;
  refresh: () => void;
  followed: string[];
  isFollowed: (teamId: string) => boolean;
  toggleFollow: (teamId: string) => void;
  /** Équipes suivies, avec leurs infos (logo, nom...) */
  followedTeams: Team[];
  /** Matchs impliquant au moins une équipe suivie */
  myMatches: Match[];
  alerts: AlertSettings;
  setAlerts: (s: AlertSettings) => void;
}

const Ctx = createContext<AppState | null>(null);

const REFRESH_MS = 2 * 60 * 1000;

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<DataResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [followed, setFollowed] = useStored<string[]>("cs:followed", []);
  const [alerts, setAlerts] = useStored<AlertSettings>("cs:alerts", { enabled: false, leadMinutes: 15 });

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/data");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setData((await res.json()) as DataResponse);
    } catch {
      setData((prev) =>
        prev ?? { matches: [], teams: [], errors: ["Impossible de joindre le serveur"], demo: false, updatedAt: "" },
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Premier chargement puis rafraîchissement régulier
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
    const id = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(id);
  }, [refresh]);

  const value = useMemo<AppState>(() => {
    const matches = data?.matches ?? [];
    const teams = data?.teams ?? [];
    const set = new Set(followed);
    return {
      loading,
      matches,
      teams,
      errors: data?.errors ?? [],
      demo: data?.demo ?? false,
      updatedAt: data?.updatedAt ?? null,
      refresh,
      followed,
      isFollowed: (id) => set.has(id),
      toggleFollow: (id) =>
        setFollowed((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])),
      followedTeams: teams.filter((t) => set.has(t.id)),
      myMatches: matches.filter((m) => set.has(m.home.team.id) || set.has(m.away.team.id)),
      alerts,
      setAlerts,
    };
  }, [data, loading, followed, setFollowed, alerts, setAlerts, refresh]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useApp doit être utilisé dans <AppProvider>");
  return ctx;
}
