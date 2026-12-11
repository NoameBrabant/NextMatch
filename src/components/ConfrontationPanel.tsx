"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { byStart } from "@/lib/events";
import { dayLabel, timeLabel } from "@/lib/format";
import type { Match, MatchSide, Team } from "@/lib/types";
import { useApp } from "./AppProvider";
import { SidePanel } from "./SidePanel";
import { SideLogo, TeamLogo } from "./TeamLogo";

const DAY = 24 * 60 * 60 * 1000;
/** Au-delà de cet écart, un match du même nom appartient à une autre édition (une coupe de foot s'étale sur la saison) */
const SAME_EVENT_MS: Record<string, number> = { foot: 300 * DAY, lol: 60 * DAY, rl: 14 * DAY };

const when = (m: Match) => (m.timeTbd ? dayLabel(m.startTime) : `${dayLabel(m.startTime)} · ${timeLabel(m.startTime)}`);

const involves = (m: Match, id: string) => m.home.team.id === id || m.away.team.id === id;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5 border-t border-line pt-2">
      <h3 className="text-[10px] font-bold tracking-wider text-muted uppercase">{title}</h3>
      {children}
    </section>
  );
}

/** Une des deux équipes de l'affiche : logo au-dessus du nom */
function Opponent({ side }: { side: MatchSide }) {
  const content = (
    <>
      <SideLogo side={side} size={44} />
      <span className="line-clamp-2 text-center text-sm leading-tight font-bold">{side.team.name}</span>
    </>
  );
  const className = "flex min-w-0 flex-col items-center gap-1.5";
  return side.team.placeholder ? (
    <div className={className}>{content}</div>
  ) : (
    <Link href={`/equipes/${encodeURIComponent(side.team.id)}`} className={`${className} hover:underline`}>
      {content}
    </Link>
  );
}

/** Parcours d'une équipe : ses matchs déjà joués dans le tournoi */
function Path({ team, played }: { team: Team; played: Match[] }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="flex items-center gap-2 text-sm font-bold">
        <TeamLogo team={team} size={18} />
        <span className="truncate">{team.name}</span>
      </p>
      {played.length === 0 ? (
        <p className="pl-6 text-xs text-muted">Premier match dans ce tournoi</p>
      ) : (
        <ul className="flex flex-col gap-0.5 pl-6">
          {played.map((m) => {
            const [own, other] = m.home.team.id === team.id ? [m.home, m.away] : [m.away, m.home];
            return (
              <li key={m.id} className="flex items-center gap-2 text-sm">
                <span
                  className={`w-4 shrink-0 text-center text-xs font-bold ${own.winner ? "text-accent-ink" : "text-muted"}`}
                  title={own.winner ? "Victoire" : other.winner ? "Défaite" : "Résultat inconnu"}
                >
                  {own.winner ? "V" : other.winner ? "D" : "–"}
                </span>
                <span className="min-w-0 flex-1 truncate text-muted">{other.team.name}</span>
                <span className="shrink-0 tabular-nums">
                  {own.score ?? "–"} – {other.score ?? "–"}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/**
 * Match à élimination directe : l'affiche, la suite pour le vainqueur et le parcours
 * des deux équipes. `tree` : compétition dont l'arbre est visible dans le Récap.
 */
export function ConfrontationPanel({ match, tree, onClose }: { match: Match; tree?: string; onClose: () => void }) {
  const { matches } = useApp();
  const start = Date.parse(match.startTime);
  const others = matches
    .filter((m) => m.id !== match.id && m.sport === match.sport && m.leagueName === match.leagueName)
    .filter((m) => Math.abs(Date.parse(m.startTime) - start) <= SAME_EVENT_MS[match.sport])
    .sort(byStart);

  const sides = [match.home, match.away];
  // Adversaire pas encore connu : on montre le parcours des deux équipes qui peuvent l'être
  const teams = sides.flatMap((s) => s.candidates ?? (s.team.placeholder ? [] : [s.team]));

  // Match suivant : celui dont un adversaire sera le vainqueur de ce match
  const known = sides.every((s) => !s.team.placeholder);
  const next = known
    ? others.find((m) =>
        [m.home, m.away].some((s) => sides.every(({ team }) => s.candidates?.some((c) => c.id === team.id))),
      )
    : undefined;
  const nextOpponent = next && [next.home, next.away].find((s) => !s.candidates?.some((c) => c.id === match.home.team.id));

  const hasScore = match.status !== "upcoming" && match.home.score !== null && match.away.score !== null;

  return (
    <SidePanel title={match.leagueName} label={`Confrontation ${match.home.team.name} - ${match.away.team.name}`} onClose={onClose}>
      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto">
        <div className="flex flex-col gap-2">
          {match.round && <p className="text-center text-xs font-semibold text-muted">{match.round}</p>}
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2">
            <Opponent side={match.home} />
            <span className="pt-2 font-display text-xl font-bold tabular-nums">
              {hasScore ? `${match.home.score} – ${match.away.score}` : "vs"}
            </span>
            <Opponent side={match.away} />
          </div>
          <p className={`text-center text-xs ${match.status === "live" ? "font-bold text-live" : "text-muted"}`}>
            {match.status === "live" ? "En direct" : when(match)}
            {match.bestOf ? ` · BO${match.bestOf}` : ""}
          </p>
        </div>

        {next && nextOpponent && (
          <Section title="Pour le vainqueur">
            <p className="flex items-center gap-2 text-sm">
              <SideLogo side={nextOpponent} size={24} />
              <span className="min-w-0">
                <span className="block truncate font-semibold">contre {nextOpponent.team.name}</span>
                <span className="block text-xs text-muted">{when(next)}</span>
              </span>
            </p>
          </Section>
        )}

        {teams.length > 0 && (
          <Section title="Parcours dans le tournoi">
            {teams.map((team) => (
              <Path
                key={team.id}
                team={team}
                played={others.filter((m) => m.status === "finished" && involves(m, team.id) && Date.parse(m.startTime) <= start)}
              />
            ))}
          </Section>
        )}
      </div>

      {tree && (
        <Link
          href={{ pathname: "/recap", query: { sport: match.sport, tournoi: tree, match: match.id } }}
          className="shrink-0 rounded-full bg-accent px-4 py-2 text-center text-sm font-semibold text-on-accent transition-all hover:brightness-110 active:scale-95"
        >
          Voir l&apos;arbre
        </Link>
      )}
    </SidePanel>
  );
}
