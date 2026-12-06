"use client";

import Link from "next/link";
import { useState } from "react";
import type { F1Standing } from "@/lib/types";
import { useApp } from "./AppProvider";
import { TeamLogo } from "./TeamLogo";
import { StarIcon, TrophyIcon } from "./Icons";

const TOP = 10;

function Table({ title, rows }: { title: string; rows: F1Standing[] }) {
  const { isFollowed } = useApp();
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, TOP);
  return (
    <div className="flex min-w-0 flex-col rounded-xl bg-surface-2 p-2 ring-1 ring-line">
      <h3 className="px-2 pt-1 pb-2 text-xs font-bold tracking-wider text-muted uppercase">{title}</h3>
      {rows.length === 0 ? (
        <p className="px-2 pb-2 text-sm text-muted">Classement pas encore disponible.</p>
      ) : (
        <ol className="flex flex-col gap-0.5">
          {shown.map((r) => {
            const fav = isFollowed(r.team.id);
            return (
              <li key={r.team.id}>
                <Link
                  href={`/equipes/${encodeURIComponent(r.team.id)}`}
                  className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-surface-3 ${
                    fav ? "bg-accent-soft font-semibold" : ""
                  }`}
                >
                  <span className="w-5 shrink-0 text-right font-display font-bold text-muted tabular-nums">{r.position}</span>
                  <span className="h-4 w-1 shrink-0 rounded-full" style={{ background: r.team.color ?? "currentColor" }} />
                  <TeamLogo team={r.team} size={22} />
                  <span className="min-w-0 flex-1 truncate">
                    {r.team.name}
                    {fav && <StarIcon size={11} className="ml-1 inline fill-current align-baseline text-accent-ink" aria-label="Suivi" />}
                  </span>
                  <span className="shrink-0 text-xs font-bold tabular-nums">{r.points} pts</span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
      {rows.length > TOP && (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          className="mt-1 self-start rounded-full px-3 py-1 text-xs font-semibold text-accent-ink transition-all hover:bg-surface-3 active:scale-95"
        >
          {all ? "Réduire" : `Voir les ${rows.length}`}
        </button>
      )}
    </div>
  );
}

/** Classements pilotes et constructeurs de la saison de F1 */
export function F1Standings() {
  const { f1 } = useApp();
  if (!f1.season && f1.driverStandings.length === 0) return null;
  return (
    <section className="flex flex-col gap-3" aria-label="Championnat de F1">
      <h2 className="flex items-center gap-2 font-display text-lg font-bold tracking-tight">
        <TrophyIcon size={18} className="text-accent-ink" /> Championnat F1 {f1.season}
      </h2>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Table title="Pilotes" rows={f1.driverStandings} />
        <Table title="Constructeurs" rows={f1.constructorStandings} />
      </div>
    </section>
  );
}
