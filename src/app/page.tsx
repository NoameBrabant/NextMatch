"use client";

import { Suspense, useCallback, useMemo, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { useSportFilter } from "@/components/useSportFilter";
import { EmptyState } from "@/components/EmptyState";
import { useNow } from "@/components/useNow";
import { MatchListSkeleton } from "@/components/Skeleton";
import { HORIZON_DAYS, UpcomingList } from "@/components/UpcomingList";
import { MatchPanel } from "@/components/MatchPanel";
import type { CalendarEvent } from "@/lib/events";

export default function CalendarPage() {
  // useSearchParams impose une limite Suspense au prérendu
  return (
    <Suspense>
      <Calendar />
    </Suspense>
  );
}

function Calendar() {
  const { loading, myMatches, mySessions, followed } = useApp();
  const sport = useSportFilter();
  const now = useNow();

  // Matchs et séances F1 des équipes suivies
  const events = useMemo<CalendarEvent[]>(() => [...myMatches, ...mySessions], [myMatches, mySessions]);

  // Événement cliqué : son panneau (classement ou carte du match) s'ouvre à droite, refermé si le filtre le masque
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = events.find((e) => e.id === selectedId && (sport === "all" || e.sport === sport)) ?? null;
  const close = useCallback(() => setSelectedId(null), []);

  return (
    // data-wide élargit la colonne centrale (layout.tsx) pour loger le classement
    <div className="flex flex-col gap-6" data-wide={selected ? "" : undefined}>
      <header className="text-center">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Calendrier</h1>
          <p className="mt-0.5 text-sm text-muted">Les {HORIZON_DAYS} prochains jours de tes équipes</p>
        </div>
      </header>

      {loading || !now ? (
        <MatchListSkeleton count={4} />
      ) : followed.length === 0 ? (
        <EmptyState
          title="Choisis tes équipes"
          text="Suis tes clubs de foot, tes équipes LoL et Rocket League, tes pilotes et écuries de F1 pour voir leurs prochains matchs ici et être prévenu avant le coup d'envoi."
          cta={{ href: "/equipes", label: "Choisir des équipes" }}
        />
      ) : (
        <div className={selected ? "flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-4" : ""}>
          <div className="flex min-w-0 flex-col gap-6">
            <UpcomingList
              events={events}
              sport={sport}
              now={now}
              selectedId={selected?.id}
              onSelect={(m) => setSelectedId((id) => (id === m.id ? null : m.id))}
            />
          </div>
          {selected && <MatchPanel event={selected} onClose={close} />}
        </div>
      )}
    </div>
  );
}
