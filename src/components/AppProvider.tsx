"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { DataResponse } from "@/app/api/data/route";
import type { F1Data, F1Session, Match, Team } from "@/lib/types";
import { EMPTY_F1_DATA, type CalendarEvent } from "@/lib/events";
import { useStored } from "@/lib/storage";

export interface AlertSettings {
  enabled: boolean;
  /** Minutes avant le début du match */
  leadMinutes: number;
}

interface AppState {
  loading: boolean;
  /**
   * Vrai tant que l'écran montre la dernière réponse enregistrée (lancement)
   * et pas encore des données fraîches du serveur.
   */
  stale: boolean;
  /** Le serveur n'a pas pu être joint alors qu'on affiche des données enregistrées */
  offline: boolean;
  /**
   * Données enregistrées seulement : le match a pu commencer ou finir depuis
   * (score, statut incertains). Toujours faux avec des données fraîches.
   */
  isUncertain: (event: CalendarEvent) => boolean;
  matches: Match[];
  teams: Team[];
  errors: string[];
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

/** Dernière réponse de /api/data, réaffichée tout de suite au lancement suivant. */
const CACHE_KEY = "nm:data-cache";

function loadCachedData(): DataResponse | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as DataResponse) : null;
  } catch {
    return null;
  }
}

function saveCachedData(data: DataResponse) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // Stockage plein ou indisponible : on se passe du cache
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<DataResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [stale, setStale] = useState(false);
  const [offline, setOffline] = useState(false);
  const [followed, setFollowed] = useStored<string[]>("cs:followed", []);
  const [alerts, setAlerts] = useStored<AlertSettings>("cs:alerts", { enabled: false, leadMinutes: 15 });

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/data");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as DataResponse;
      // Démo : premier lancement, on suit quelques équipes pour que le calendrier soit rempli
      if (json.demoFollowed && localStorage.getItem("cs:followed") === null) setFollowed(json.demoFollowed);
      setData(json);
      setStale(false);
      setOffline(false);
      // Une réponse vide (toutes les sources en panne) n'écrase pas la précédente
      if (json.matches.length || json.f1.sessions.length) saveCachedData(json);
    } catch {
      setOffline(true);
      setData((prev) =>
        prev ?? {
          matches: [],
          teams: [],
          f1: { season: "", sessions: [], drivers: [], constructors: [], driverStandings: [], constructorStandings: [] },
          errors: ["Impossible de joindre le serveur"],
          updatedAt: "",
        },
      );
    } finally {
      setLoading(false);
    }
  }, [setFollowed]);

  useEffect(() => {
    // Lancement : on affiche tout de suite la dernière réponse enregistrée,
    // puis les données fraîches la remplacent dès qu'elles arrivent.
    const cachedData = loadCachedData();
    if (cachedData) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setData((prev) => prev ?? cachedData);
      setStale(true);
      setLoading(false);
    }
    // Premier chargement puis rafraîchissement régulier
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
      stale,
      offline: stale && offline,
      isUncertain: (e) => stale && e.status !== "finished" && new Date(e.startTime).getTime() <= Date.now(),
      matches,
      teams,
      errors: data?.errors ?? [],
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
  }, [data, loading, stale, offline, followed, setFollowed, alerts, setAlerts, refresh]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useApp doit être utilisé dans <AppProvider>");
  return ctx;
}
