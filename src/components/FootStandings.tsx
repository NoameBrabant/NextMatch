"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FOOT_LEAGUES, leagueName } from "@/lib/leagues";
import type { StandingRow, StandingsResponse, Zone } from "@/lib/types";
import { useApp } from "./AppProvider";
import { TeamLogo } from "./TeamLogo";
import { StarIcon, TrophyIcon } from "./Icons";

const TOP = 10;

/** Couleur du liseré et explication de chaque zone du classement */
const ZONES: Record<Zone, { color: string; label: string }> = {
  ucl: { color: "#3b82f6", label: "Ligue des champions" },
  uclQualif: { color: "#38bdf8", label: "Qualifications Ligue des champions" },
  uel: { color: "#f59e0b", label: "Ligue Europa" },
  uecl: { color: "#22c55e", label: "Qualifications Ligue Conférence" },
  relegationPlayoff: { color: "#f472b6", label: "Barrage de relégation" },
  relegation: { color: "#dc2626", label: "Relégation" },
  last16: { color: "#3b82f6", label: "Huitièmes de finale" },
  playoffSeeded: { color: "#22c55e", label: "Barrages (tête de série)" },
  playoff: { color: "#f59e0b", label: "Barrages" },
  out: { color: "#dc2626", label: "Éliminé" },
};

function Legend({ rows }: { rows: StandingRow[] }) {
  const zones = [...new Set(rows.flatMap((r) => (r.zone ? [r.zone] : [])))];
  if (zones.length === 0) return null;
  return (
    <ul aria-label="Légende" className="flex shrink-0 flex-wrap gap-x-3 gap-y-1 border-t border-line px-1 pt-2 text-[11px] text-muted">
      {zones.map((z) => (
        <li key={z} className="flex items-center gap-1.5">
          <span className="h-3 w-1 shrink-0 rounded-full" style={{ background: ZONES[z].color }} />
          {ZONES[z].label}
        </li>
      ))}
    </ul>
  );
}

/** Derniers classements reçus, enregistrés pour être réaffichés tout de suite au lancement suivant */
const STORE_KEY = "nm:standings";
let received: Record<string, StandingsResponse> | null = null;

function lastReceived(): Record<string, StandingsResponse> {
  if (!received) {
    try {
      received = JSON.parse(localStorage.getItem(STORE_KEY) ?? "{}") as Record<string, StandingsResponse>;
    } catch {
      received = {};
    }
  }
  return received;
}

function remember(code: string, response: StandingsResponse) {
  const all = lastReceived();
  all[code] = response;
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(all));
  } catch {
    // Stockage plein ou indisponible : le classement reste seulement en mémoire
  }
}

/**
 * Classement d'une compétition : le dernier connu tout de suite, puis la version du
 * serveur, relue à chaque rafraîchissement des données (null : jamais encore reçu).
 */
function useStandings(code: string): StandingsResponse | null {
  const { updatedAt } = useApp();
  const [state, setState] = useState<{ code: string; response: StandingsResponse } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let response: StandingsResponse;
      try {
        const res = await fetch(`/api/standings?league=${encodeURIComponent(code)}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        response = (await res.json()) as StandingsResponse;
      } catch {
        response = { data: [], error: "Classement indisponible pour le moment" };
      }
      // Un échec n'efface pas un classement déjà connu
      const previous = lastReceived()[code];
      if (response.data.length) remember(code, response);
      else if (previous) response = previous;
      if (!cancelled) setState({ code, response });
    })();
    return () => {
      cancelled = true;
    };
  }, [code, updatedAt]);

  return state?.code === code ? state.response : (lastReceived()[code] ?? null);
}

/**
 * Tableau d'un classement. `highlight` : équipes du match sélectionné.
 * `compact` : colonnes réduites pour le panneau à côté du calendrier.
 * `limit` : nombre de lignes affichées (toutes si absent).
 */
function Table({ rows, highlight = [], compact = false, limit }: { rows: StandingRow[]; highlight?: string[]; compact?: boolean; limit?: number }) {
  const { isFollowed } = useApp();
  const columns: { label: string; title: string; value: (r: StandingRow) => string | number; wide?: boolean }[] = [
    { label: "J", title: "Matchs joués", value: (r) => r.played },
    { label: "G", title: "Gagnés", value: (r) => r.won, wide: true },
    { label: "N", title: "Nuls", value: (r) => r.drawn, wide: true },
    { label: "P", title: "Perdus", value: (r) => r.lost, wide: true },
    { label: "Diff", title: "Différence de buts", value: (r) => (r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff) },
  ];
  const shown = columns.filter((c) => !compact || !c.wide);
  // Sur un petit écran, le tableau complet perd les colonnes G, N et P
  const cell = (wide?: boolean) => `w-9 px-1 text-center tabular-nums ${wide ? "hidden sm:table-cell" : ""}`;

  return (
    <table className="w-full table-fixed text-sm">
      <thead>
        <tr className="text-[10px] font-bold tracking-wider text-muted uppercase">
          <th scope="col" className="w-8 pb-1.5 text-center">
            #
          </th>
          <th scope="col" className="pb-1.5 text-left">
            Équipe
          </th>
          {shown.map((c) => (
            <th key={c.label} scope="col" title={c.title} className={`pb-1.5 ${cell(c.wide)}`}>
              {c.label}
            </th>
          ))}
          <th scope="col" title="Points" className="w-10 pb-1.5 text-center">
            Pts
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.slice(0, limit).map((r) => {
          const fav = isFollowed(r.team.id);
          const playing = highlight.includes(r.team.id);
          const zone = r.zone ? ZONES[r.zone] : null;
          return (
            <tr
              key={r.team.id}
              aria-current={playing ? "true" : undefined}
              className={`border-t border-line ${playing ? "bg-accent-soft font-bold" : fav ? "font-semibold" : ""}`}
            >
              <td
                title={zone?.label}
                className={`py-1.5 text-center font-display font-bold tabular-nums ${playing ? "" : "text-muted"}`}
                style={zone ? { boxShadow: `inset 3px 0 0 ${zone.color}` } : undefined}
              >
                {r.position}
              </td>
              <td className="py-1.5 pr-1">
                <Link href={`/equipes/${encodeURIComponent(r.team.id)}`} className="flex min-w-0 items-center gap-2 hover:underline">
                  <TeamLogo team={r.team} size={20} />
                  <span className="truncate" title={r.team.name}>
                    {compact ? r.team.shortName : r.team.name}
                  </span>
                  {fav && <StarIcon size={11} className="shrink-0 fill-current text-accent-ink" aria-label="Suivie" />}
                </Link>
              </td>
              {shown.map((c) => (
                <td key={c.label} className={`py-1.5 text-muted ${cell(c.wide)}`}>
                  {c.value(r)}
                </td>
              ))}
              <td className="py-1.5 text-center font-bold tabular-nums">{r.points}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Message({ children }: { children: React.ReactNode }) {
  return <p className="px-2 py-4 text-center text-sm text-muted">{children}</p>;
}

/** Classement d'une compétition, avec ses états de chargement et d'erreur */
export function LeagueStandings({ code, highlight, compact, collapsible }: { code: string; highlight?: string[]; compact?: boolean; collapsible?: boolean }) {
  const response = useStandings(code);
  const [all, setAll] = useState(false);

  if (!response) return <Message>Chargement du classement…</Message>;
  if (response.data.length === 0) return <Message>{response.error ?? "Classement pas encore disponible."}</Message>;
  const rows = response.data;

  return (
    <div className="flex min-h-0 flex-col gap-2">
      {/* Dans le panneau, seul le tableau défile : la légende reste visible en bas */}
      <div className="min-h-0 overflow-y-auto">
        <Table rows={rows} highlight={highlight} compact={compact} limit={collapsible && !all ? TOP : undefined} />
      </div>
      {collapsible && rows.length > TOP && (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          className="self-start rounded-full px-3 py-1 text-xs font-semibold text-accent-ink transition-all hover:bg-surface-3 active:scale-95"
        >
          {all ? "Réduire" : `Voir les ${rows.length}`}
        </button>
      )}
      <Legend rows={rows} />
    </div>
  );
}

/** Récap : les classements de foot, une compétition à la fois */
export function FootStandings() {
  const { followedTeams } = useApp();
  const [chosen, setChosen] = useState<string | null>(null);
  // Par défaut : le championnat de la première équipe de foot suivie
  const favorite = followedTeams.find((t) => t.sport === "foot" && FOOT_LEAGUES.some((l) => l.code === t.league && !l.espn))?.league;
  const code = chosen ?? favorite ?? "FL1";

  return (
    <section className="flex flex-col gap-3" aria-label="Classements de foot">
      <h2 className="flex items-center gap-2 font-display text-lg font-bold tracking-tight">
        <TrophyIcon size={18} className="text-accent-ink" /> Classements foot
      </h2>
      <div className="flex flex-wrap gap-1.5">
        {FOOT_LEAGUES.filter((l) => !l.espn).map((l) => (
          <button
            key={l.code}
            type="button"
            onClick={() => setChosen(l.code)}
            aria-pressed={l.code === code}
            className={`rounded-full px-3 py-1 text-sm font-semibold ring-1 ring-line transition-all active:scale-95 ${
              l.code === code ? "bg-accent text-on-accent" : "bg-surface-2 hover:bg-surface-3"
            }`}
          >
            {leagueName(l.code)}
          </button>
        ))}
      </div>
      <div className="tile min-w-0 p-3">
        <LeagueStandings key={code} code={code} collapsible />
      </div>
    </section>
  );
}
