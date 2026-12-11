"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { dayLabel, timeLabel } from "@/lib/format";
import { FOOT_LEAGUES, LOL_INTERNATIONAL, LOL_LEAGUES } from "@/lib/leagues";
import type { BracketNode, Match, Sport, TournamentBracket } from "@/lib/types";
import { useApp } from "./AppProvider";
import { TrophyIcon } from "./Icons";
import { TeamLogo } from "./TeamLogo";
import { useBracket } from "./useBracket";
import { useNow } from "./useNow";

/** Un tournoi reste proposé tant qu'un de ses matchs est à moins de ce délai */
const RECENT_MS = 14 * 24 * 60 * 60 * 1000;

/** Dimensions de l'arbre, en pixels */
const CARD_W = 148;
const CARD_H = 62;
const COL_GAP = 24;
const ROW_H = CARD_H + 12;
const HEAD_H = 24;

const isLower = (n: BracketNode) => /lower/i.test(n.round);

/** « Lower Bracket Round 2 » → « Tour 2 » (le tableau est déjà indiqué par l'onglet) */
function roundLabel(round: string): string {
  // Foot et LoL : noms déjà en français
  if (!/bracket|grand final/i.test(round)) return round;
  if (/grand final/i.test(round)) return "Grande finale";
  const number = round.match(/round (\d+)/i)?.[1];
  if (number) return `Tour ${number}`;
  if (/quarter/i.test(round)) return "Quarts";
  if (/semi/i.test(round)) return "Demies";
  if (/final/i.test(round)) return "Finale";
  return round;
}

/** Le match du calendrier dans l'arbre : les mêmes équipes, à la date la plus proche */
function findNode(nodes: BracketNode[], match: Match | undefined): BracketNode | undefined {
  if (!match) return undefined;
  const ids = [match.home, match.away].filter((s) => !s.team.placeholder).map((s) => s.team.id);
  const gap = (n: BracketNode) => (n.startTime ? Math.abs(Date.parse(n.startTime) - Date.parse(match.startTime)) : Infinity);
  return nodes
    .filter((n) => ids.length > 0 && ids.every((id) => n.sides.some((s) => s.team?.id === id)))
    .sort((a, b) => gap(a) - gap(b))[0];
}

function NodeCard({ node, current }: { node: BracketNode; current: boolean }) {
  const { isFollowed } = useApp();
  const when = node.startTime
    ? node.timeTbd
      ? dayLabel(node.startTime)
      : `${dayLabel(node.startTime)} · ${timeLabel(node.startTime)}`
    : node.sides.some((s) => s.winner)
      ? "Terminé"
      : "Date à venir";
  return (
    <div
      title={when}
      aria-current={current ? "true" : undefined}
      className={`flex h-full flex-col justify-center gap-1 overflow-hidden rounded-lg bg-surface-2 px-2 ring-1 ${current ? "ring-2 ring-accent" : "ring-line"}`}
    >
      {node.sides.map((side, i) => (
        <div
          key={i}
          className={`flex items-center gap-1.5 text-xs ${side.winner ? "font-bold" : node.sides.some((s) => s.winner) ? "text-muted" : ""}`}
        >
          {side.team ? <TeamLogo team={side.team} size={16} /> : <span className="h-4 w-4 shrink-0 rounded-full bg-surface-3" />}
          <span
            className={`min-w-0 flex-1 truncate ${side.team && isFollowed(side.team.id) ? "text-accent-ink" : side.team ? "" : "text-muted"}`}
            title={side.team?.name}
          >
            {side.team?.name ?? "À déterminer"}
          </span>
          <span className="shrink-0 tabular-nums">{side.score ?? ""}</span>
        </div>
      ))}
      <p className="truncate text-[9px] leading-none text-muted">{when}</p>
    </div>
  );
}

/** Une colonne par tour, les matchs répartis sur la hauteur et reliés à ceux qui les alimentent */
function Tree({ nodes, currentId }: { nodes: BracketNode[]; currentId?: string }) {
  const scroller = useRef<HTMLDivElement>(null);
  const rounds = [...new Set(nodes.map((n) => n.round))].map((name) => ({ name, nodes: nodes.filter((n) => n.round === name) }));
  const height = Math.max(...rounds.map((r) => r.nodes.length)) * ROW_H;
  const width = rounds.length * (CARD_W + COL_GAP) - COL_GAP;

  const position = new Map<string, { x: number; y: number }>();
  rounds.forEach((r, col) =>
    r.nodes.forEach((n, row) =>
      position.set(n.id, { x: col * (CARD_W + COL_GAP), y: HEAD_H + ((row + 0.5) * height) / r.nodes.length }),
    ),
  );

  // À l'ouverture, on fait défiler jusqu'au match choisi (ou au premier pas encore joué)
  const focusId = currentId ?? nodes.find((n) => !n.sides.some((s) => s.winner))?.id;
  const focus = focusId ? position.get(focusId) : undefined;
  const focusX = focus?.x;
  useEffect(() => {
    const el = scroller.current;
    if (!el || focusX === undefined) return;
    el.scrollTo({ left: focusX - (el.clientWidth - CARD_W) / 2 });
  }, [focusX]);

  return (
    <div ref={scroller} className="overflow-x-auto">
      <div className="relative mx-auto my-1" style={{ width, height: height + HEAD_H }}>
        <svg aria-hidden className="absolute inset-0 text-line" width={width} height={height + HEAD_H} fill="none" stroke="currentColor" strokeWidth={2}>
          {nodes.flatMap((n) =>
            n.from.map((id) => {
              const a = position.get(id);
              const b = position.get(n.id);
              if (!a || !b) return null; // match de l'autre tableau : pas de trait
              const start = a.x + CARD_W;
              return <path key={`${id}-${n.id}`} d={`M ${start} ${a.y} H ${b.x - COL_GAP / 2} V ${b.y} H ${b.x}`} />;
            }),
          )}
        </svg>
        {rounds.map((r, col) => (
          <h3
            key={r.name}
            className="absolute top-0 text-center text-[10px] font-bold tracking-wider text-muted uppercase"
            style={{ left: col * (CARD_W + COL_GAP), width: CARD_W }}
          >
            {roundLabel(r.name)}
          </h3>
        ))}
        {nodes.map((n) => {
          const p = position.get(n.id)!;
          return (
            <div key={n.id} className="absolute" style={{ left: p.x, top: p.y - CARD_H / 2, width: CARD_W, height: CARD_H }}>
              <NodeCard node={n} current={n.id === currentId} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Les phases à élimination d'une compétition, une à la fois (onglets s'il y en a plusieurs) */
function Brackets({ brackets, match }: { brackets: TournamentBracket[]; match?: Match }) {
  // Double élimination (Rocket League) : un onglet par tableau
  const views = brackets
    .filter((b) => b.matches.length > 0)
    .flatMap((b) =>
      b.matches.some(isLower)
        ? [
            { name: "Tableau principal", matches: b.matches.filter((n) => !isLower(n)) },
            { name: "Repêchage", matches: b.matches.filter(isLower) },
          ]
        : [{ name: b.name ?? "Arbre", matches: b.matches }],
    );
  const found = views.findIndex((v) => findNode(v.matches, match));
  const [chosen, setChosen] = useState<number | null>(null);
  // Par défaut : la phase du match choisi, sinon la dernière
  const index = chosen ?? (found >= 0 ? found : views[0]?.name === "Tableau principal" ? 0 : views.length - 1);
  const view = views[index] ?? views[0];
  if (!view) return <Message>Pas de phase à élimination dans cette compétition.</Message>;

  return (
    <>
      {views.length > 1 && (
        <div className="flex flex-wrap justify-center gap-1.5">
          {views.map((v, i) => (
            <Chip key={i} active={v === view} onClick={() => setChosen(i)}>
              {v.name}
            </Chip>
          ))}
        </div>
      )}
      <Tree key={index} nodes={view.matches} currentId={findNode(view.matches, match)?.id} />
    </>
  );
}

function Message({ children }: { children: ReactNode }) {
  return <p className="px-2 py-4 text-center text-sm text-muted">{children}</p>;
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full px-3 py-1 text-sm font-semibold ring-1 ring-line transition-all active:scale-95 ${
        active ? "bg-accent text-on-accent" : "bg-surface-2 hover:bg-surface-3"
      }`}
    >
      {children}
    </button>
  );
}

interface Competition {
  sport: Sport;
  /** Code de la compétition, ou page Liquipedia en Rocket League */
  key: string;
  name: string;
}

function Section({ sport }: { sport: Sport }) {
  const { matches } = useApp();
  const params = useSearchParams();
  const wanted = params.get("tournoi");
  const matchId = params.get("match");
  const match = matches.find((m) => m.id === matchId);
  const [chosen, setChosen] = useState<string | null>(null);
  const section = useRef<HTMLElement>(null);
  const now = useNow();

  // Tournois Rocket League du moment (page Liquipedia → nom), le plus récemment joué en premier
  const recent = matches
    .filter((m) => m.tournamentPage && Math.abs(now - Date.parse(m.startTime)) <= RECENT_MS)
    .sort((a, b) => Number(a.status === "upcoming") - Number(b.status === "upcoming") || b.startTime.localeCompare(a.startTime));
  const rl = new Map(recent.map((m) => [m.tournamentPage!, m.leagueName]));

  const competitions: Competition[] = [
    ...[...rl].map(([key, name]): Competition => ({ sport: "rl", key, name })),
    ...FOOT_LEAGUES.filter((l) => l.cup).map((l): Competition => ({ sport: "foot", key: l.code, name: l.name })),
    ...[...LOL_LEAGUES, ...LOL_INTERNATIONAL].map((l): Competition => ({ sport: "lol", key: l.code, name: l.name })),
  ].filter((c) => c.sport === sport);

  const current = competitions.find((c) => c.key === (chosen ?? wanted)) ?? competitions[0];
  const forMatch = current && match && (match.tournamentPage ?? match.league) === current.key ? match : undefined;
  const response = useBracket(current?.sport ?? "foot", current?.key, current?.sport === "lol" ? forMatch?.startTime : undefined);

  // Arrivée par le bouton « Voir l'arbre » : on descend jusqu'à lui
  const shown = !!current;
  useEffect(() => {
    if (wanted && shown) section.current?.scrollIntoView({ block: "start" });
  }, [wanted, shown]);

  if (!current) return null;
  const title = response?.title ?? current.name;

  return (
    <section ref={section} className="flex scroll-mt-4 flex-col gap-3" aria-label="Arbres des compétitions">
      <div className="flex flex-wrap justify-center gap-1.5">
        {competitions.map((c) => (
          <Chip key={c.key} active={c === current} onClick={() => setChosen(c.key)}>
            {c.name}
          </Chip>
        ))}
      </div>
      <h2 className="flex items-center justify-center gap-2 text-center font-display text-lg font-bold tracking-tight">
        <TrophyIcon size={18} className="shrink-0 text-accent-ink" /> {title}
      </h2>
      <div className="tile flex min-w-0 flex-col gap-3 p-3">
        {!response ? (
          <Message>Chargement de l&apos;arbre…</Message>
        ) : response.data.length === 0 ? (
          <Message>{response.error ?? "Pas d'arbre pour cette compétition."}</Message>
        ) : (
          <Brackets key={`${current.key}-${forMatch?.id}`} brackets={response.data} match={forMatch} />
        )}
      </div>
    </section>
  );
}

/** Récap, onglet d'un sport : les arbres de ses compétitions à élimination directe */
export function TournamentTrees({ sport }: { sport: Sport }) {
  // useSearchParams impose une limite Suspense au prérendu
  return (
    <Suspense>
      <Section sport={sport} />
    </Suspense>
  );
}
