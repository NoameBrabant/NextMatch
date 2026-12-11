"use client";

import type { Match } from "@/lib/types";
import { LeagueStandings } from "./FootStandings";
import { SidePanel } from "./SidePanel";

/** Classement de la compétition du match de foot sélectionné dans le calendrier. */
export function StandingsPanel({ match, onClose }: { match: Match; onClose: () => void }) {
  return (
    <SidePanel title={match.leagueName} label={`Classement ${match.leagueName}`} onClose={onClose}>
      <LeagueStandings key={match.league} code={match.league} highlight={[match.home.team.id, match.away.team.id]} compact />
    </SidePanel>
  );
}
