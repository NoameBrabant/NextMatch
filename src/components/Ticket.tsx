"use client";

import type { CSSProperties, ReactNode } from "react";
import type { MatchStatus, Sport } from "@/lib/types";
import { timeLabel, untilDayLabel, untilLabel } from "@/lib/format";
import { SportBadge, SportIcon } from "./SportBadge";

/*
 * Habillage « billet d'entrée » commun aux matchs et aux séances de F1 :
 * partie principale (l'affiche) + talon détachable (date, code-barres, statut),
 * séparés par une ligne perforée avec deux encoches.
 * Les placements (tribune, rang, place) et le numéro de série sont décoratifs,
 * dérivés de l'id de l'événement pour rester stables d'un affichage à l'autre.
 * Chaque sport a son billet : foot = billet de stade (code-barres), F1 = pass
 * Grand Prix (damier, livrée de course), LoL = pass arène (pans coupés, QR code),
 * Rocket League = billet de tournoi (terrain en nid d'abeille, demi-terrains
 * aux couleurs des deux camps, jauge de boost). Les styles propres sont dans globals.css
 * (.ticket-f1, .ticket-lol, .ticket-rl).
 */

/** Hachage FNV-1a : un entier stable à partir de l'id */
export function seedOf(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Libellé du billet selon le sport */
export const TICKET_KIND: Record<Sport, string> = {
  foot: "Billet stade",
  lol: "Pass arène",
  f1: "Pass Grand Prix",
  rl: "Billet tournoi",
};

const SEAT_ZONE: Record<Sport, string> = { foot: "Tribune", lol: "Zone", f1: "Tribune", rl: "Section" };

/** Placement décoratif : tribune, rang, place */
export function seatOf(id: string, sport: Sport): { label: ReactNode; value: string } {
  const s = seedOf(id);
  const zone = "ABCDEFGHJK"[s % 10];
  const row = 1 + ((s >>> 4) % 32);
  const seat = 1 + ((s >>> 10) % 60);
  const label = (
    <>
      <span className="sm:hidden">Placement</span>
      <span className="hidden sm:inline">{SEAT_ZONE[sport]} · Rang · Place</span>
    </>
  );
  return { label, value: `${zone} · ${row} · ${seat}` };
}

function serialOf(id: string, sport: Sport): string {
  const s = seedOf(id);
  if (sport === "rl") {
    // Identifiant façon replay : RL-XXXX-XXX en base 36
    const b36 = s.toString(36).toUpperCase().padStart(7, "0");
    return `RL-${b36.slice(0, 4)}-${b36.slice(4, 7)}`;
  }
  if (sport === "lol") {
    // Identifiant façon « pass » numérique : hexadécimal
    const hex = s.toString(16).toUpperCase().padStart(8, "0");
    return `#${hex.slice(0, 4)}-${hex.slice(4)}`;
  }
  const a = String(s % 10000).padStart(4, "0");
  const b = String((s >>> 12) % 1000000).padStart(6, "0");
  return sport === "f1" ? `${a}-${b}` : `${a} ${b}`;
}

/**
 * Petites variations propres à chaque billet (inclinaison au survol, filigrane,
 * tampon, hachures, teinte du papier) : deux billets ne sont jamais tout à fait pareils.
 */
function variantOf(id: string): CSSProperties {
  const s = seedOf(`${id}#v`);
  const r = (n: number, shift: number) => (s >>> shift) % n;
  return {
    "--tk-tilt": `${(r(2, 0) ? 1 : -1) * (0.15 + r(5, 1) * 0.08)}deg`,
    "--wm-rot": `${-26 + r(30, 4)}deg`,
    "--wm-x": `${-22 + r(26, 9)}px`,
    "--wm-y": `${-8 + r(14, 27)}px`,
    "--stamp-rot": `${-25 + r(16, 14)}deg`,
    "--stamp-y": `${68 + r(12, 18)}%`,
    "--hatch": `${120 + r(4, 22) * 10}deg`,
    "--tint": `${r(5, 25)}%`,
  } as CSSProperties;
}

const weekdayFmt = new Intl.DateTimeFormat("fr-FR", { weekday: "short" });
const monthFmt = new Intl.DateTimeFormat("fr-FR", { month: "short" });

/** Code-barres décoratif, propre à chaque billet */
function Barcode({ id, className = "" }: { id: string; className?: string }) {
  let s = seedOf(id) || 1;
  const bars: { x: number; w: number }[] = [];
  let x = 0;
  while (x < 76) {
    // xorshift : suite pseudo-aléatoire reproductible
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    const w = 1 + (s % 3);
    bars.push({ x, w });
    x += w + 1 + ((s >>> 3) % 2);
  }
  return (
    <svg viewBox="0 0 80 22" preserveAspectRatio="none" className={className} aria-hidden="true">
      {bars.map((b, i) => (
        <rect key={i} x={b.x + 2} y={0} width={b.w} height={22} fill="currentColor" />
      ))}
    </svg>
  );
}

/** QR code décoratif (pass LoL) : trois repères d'angle + modules pseudo-aléatoires */
const QR_SIZE = 13;

function qrCells(id: string): [number, number][] {
  const N = QR_SIZE;
  let s = seedOf(`${id}#qr`) || 1;
  const finders = [
    [0, 0],
    [N - 5, 0],
    [0, N - 5],
  ];
  const cells: [number, number][] = [];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const f = finders.find(([fx, fy]) => x >= fx - 1 && x <= fx + 5 && y >= fy - 1 && y <= fy + 5);
      if (f) {
        const lx = x - f[0];
        const ly = y - f[1];
        const inside = lx >= 0 && lx < 5 && ly >= 0 && ly < 5;
        if (inside && (lx === 0 || lx === 4 || ly === 0 || ly === 4 || (lx === 2 && ly === 2))) cells.push([x, y]);
      } else {
        s ^= s << 13;
        s ^= s >>> 17;
        s ^= s << 5;
        s >>>= 0;
        if (s % 2) cells.push([x, y]);
      }
    }
  }
  return cells;
}

function QrCode({ id, className = "" }: { id: string; className?: string }) {
  const N = QR_SIZE;
  const cells = qrCells(id);
  return (
    <svg viewBox={`0 0 ${N} ${N}`} shapeRendering="crispEdges" className={className} aria-hidden="true">
      {cells.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="currentColor" />
      ))}
    </svg>
  );
}

/** Jauge de boost décorative (billet Rocket League), remplie selon l'id */
function BoostGauge({ id, className = "" }: { id: string; className?: string }) {
  const boost = seedOf(`${id}#boost`) % 101;
  const r = 15;
  const c = 2 * Math.PI * r;
  // Arc de 270° ouvert vers le bas, comme la jauge du jeu
  const track = c * 0.75;
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <g transform="rotate(135 20 20)" fill="none" strokeWidth={4} strokeLinecap="round">
        <circle cx={20} cy={20} r={r} stroke="currentColor" strokeOpacity={0.15} strokeDasharray={`${track} ${c}`} />
        <circle cx={20} cy={20} r={r} style={{ stroke: "var(--tc-a)" }} strokeDasharray={`${(track * boost) / 100} ${c}`} />
      </g>
      <text x={20} y={22.5} textAnchor="middle" fontSize={10} fontWeight={800} fill="currentColor" className="tabular-nums">
        {boost}
      </text>
      <text x={20} y={36} textAnchor="middle" fontSize={5} fontWeight={700} letterSpacing={1} fill="currentColor" opacity={0.6}>
        BOOST
      </text>
    </svg>
  );
}

/** Une case d'information du billet (intitulé + valeur) */
export function TicketField({ label, value, className = "" }: { label: ReactNode; value: ReactNode; className?: string }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <dt className="truncate text-[9px] font-semibold tracking-[0.14em] text-muted uppercase">{label}</dt>
      <dd className="truncate text-xs font-semibold">{value}</dd>
    </div>
  );
}

/** Ce qui change d'un sport à l'autre sur le talon */
const STUB: Record<Sport, { head: string; live: string; used: string; stampLive: string; stampUsed: string }> = {
  foot: { head: "Entrée", live: "Accès ouvert", used: "Utilisé", stampLive: "Direct", stampUsed: "Composté" },
  lol: { head: "Accès", live: "Connecté", used: "Expiré", stampLive: "Live", stampUsed: "Validé" },
  rl: { head: "Kick-off", live: "Ballon en jeu", used: "Expiré", stampLive: "Live", stampUsed: "Validé" },
  f1: { head: "Paddock", live: "Piste ouverte", used: "Drapeau à damier", stampLive: "En piste", stampUsed: "Arrivée" },
};

function Stub({
  id,
  sport,
  iso,
  timeTbd,
  status,
  now,
  uncertain,
}: {
  id: string;
  sport: Sport;
  iso: string;
  timeTbd?: boolean;
  status: MatchStatus;
  now?: number;
  uncertain?: boolean;
}) {
  const d = new Date(iso);
  const t = STUB[sport];
  return (
    <div className="ticket-stub flex flex-col items-center justify-between gap-2 px-2 py-3 text-center">
      <span className="ticket-stub-head text-[9px] font-bold tracking-[0.2em] text-muted uppercase">{t.head}</span>
      <div className="flex flex-col items-center leading-none">
        <span className="text-[10px] font-semibold tracking-widest text-muted uppercase">{weekdayFmt.format(d)}</span>
        <span className="ticket-day my-0.5 font-display text-3xl font-bold tracking-tight tabular-nums sm:text-[34px]">{d.getDate()}</span>
        <span className="text-[10px] font-semibold tracking-widest uppercase">{monthFmt.format(d)}</span>
        <span className="ticket-time mt-1.5 rounded bg-ink/8 px-1.5 py-0.5 text-[11px] font-bold tabular-nums">{timeTbd ? "--:--" : timeLabel(iso)}</span>
      </div>
      {sport === "rl" ? (
        <BoostGauge id={id} className="h-11 w-11 text-ink/80" />
      ) : sport === "lol" ? (
        <QrCode id={id} className="h-10 w-10 text-ink/75" />
      ) : sport === "f1" ? (
        <span className="ticket-checker h-3 w-full max-w-20" aria-hidden="true" />
      ) : (
        <Barcode id={id} className="h-6 w-full max-w-20 text-ink/70" />
      )}
      {uncertain ? (
        <span className="animate-pulse text-[10px] font-semibold text-muted">Mise à jour…</span>
      ) : status === "upcoming" ? (
        <span className="text-[10px] font-semibold text-muted">{timeTbd ? untilDayLabel(iso, now) : untilLabel(iso, now)}</span>
      ) : (
        <span className="text-[10px] font-semibold text-muted">{status === "live" ? t.live : t.used}</span>
      )}
      {!uncertain && status === "finished" && <span className="ticket-stamp text-accent-ink">{t.stampUsed}</span>}
      {!uncertain && status === "live" && (
        <span className="ticket-stamp flex items-center gap-1 text-live">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-live" /> {t.stampLive}
        </span>
      )}
    </div>
  );
}

export function Ticket({
  id,
  sport,
  leagueName,
  startTime,
  timeTbd,
  status,
  now,
  uncertain = false,
  colorA,
  colorB,
  tags,
  fields,
  children,
}: {
  id: string;
  sport: Sport;
  leagueName: string;
  startTime: string;
  /** Jour connu mais pas l'heure */
  timeTbd?: boolean;
  status: MatchStatus;
  now?: number;
  /** Données enregistrées dépassées : statut inconnu jusqu'à la mise à jour */
  uncertain?: boolean;
  /** Couleurs des deux camps (fondus, filet du haut, talon) */
  colorA: string;
  colorB: string;
  /** Mentions à côté du badge (journée, BO3, manche…) */
  tags?: ReactNode;
  /** Cases d'information en bas du billet */
  fields: ReactNode;
  children: ReactNode;
}) {
  const live = !uncertain && status === "live";
  return (
    <div className="ticket-wrap" style={variantOf(id)}>
      <article
        className={`ticket ticket-${sport} glow-duo ${live ? "ticket-live" : ""} ${!uncertain && status === "finished" ? "ticket-used" : ""}`}
        style={{ "--tc-a": colorA, "--tc-b": colorB } as CSSProperties}
      >
        <div className="ticket-main relative min-w-0 flex-1 px-4 pt-3.5 pb-3 sm:px-5">
          <SportIcon sport={sport} size={120} className="ticket-watermark" />
          {sport === "rl" && <span className="ticket-pitch" aria-hidden="true" />}

          <div className="mb-3 flex items-center justify-between gap-2 text-xs text-muted">
            <div className="flex min-w-0 items-center gap-2">
              <SportBadge sport={sport} label={leagueName} />
              {tags}
            </div>
            <span className="hidden shrink-0 text-[10px] font-semibold tracking-[0.14em] uppercase sm:inline">
              {TICKET_KIND[sport]} · {sport === "lol" ? "" : "N° "}
              {serialOf(id, sport)}
            </span>
            {live && (
              <span className="flex shrink-0 items-center gap-1.5 font-bold text-live sm:hidden">
                <span className="h-2 w-2 animate-pulse rounded-full bg-live" /> EN DIRECT
              </span>
            )}
          </div>

          {children}

          <dl className="ticket-fields mt-3 flex gap-x-5 gap-y-1.5 pt-2.5">{fields}</dl>
        </div>

        <Stub id={id} sport={sport} iso={startTime} timeTbd={timeTbd} status={status} now={now} uncertain={uncertain} />
      </article>
    </div>
  );
}
