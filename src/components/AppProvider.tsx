"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { DataResponse } from "@/app/api/data/route";
import type { F1Data, F1Session, Match, Team } from "@/lib/types";
import { EMPTY_F1_DATA } from "@/lib/events";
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
  /** Formule 1 : séances, pilotes, écuries, classements */
  f1: F1Data;
  /** Séances F1 concernant au moins un pilote ou une écurie suivis */
  mySessions: F1Session[];
  /** Équipes de foot/LoL, pilotes et écuries F1 réunis */
  allTeams: Team[];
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
        prev ?? {
          matches: [],
          teams: [],
          f1: { season: "", sessions: [], drivers: [], constructors: [], driverStandings: [], constructorStandings: [] },
          errors: ["Impossible de joindre le serveur"],
          demo: false,
          updatedAt: "",
        },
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
    const f1 = data?.f1 ?? EMPTY_F1_DATA;
    const allTeams = [...teams, ...f1.drivers, ...f1.constructors];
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
      followedTeams: allTeams.filter((t) => set.has(t.id)),
      myMatches: matches.filter((m) => set.has(m.home.team.id) || set.has(m.away.team.id)),
      f1,
      mySessions: f1.sessions.filter((s) => s.participants.some((id) => set.has(id))),
      allTeams,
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
