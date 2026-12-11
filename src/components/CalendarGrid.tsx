"use client";

import { useMemo, useState } from "react";
import { byStart, isSession, SESSION_SHORT, type CalendarEvent } from "@/lib/events";
import { dayKey, dayLabel, timeLabel } from "@/lib/format";
import { EventCard } from "./EventCard";
import { useApp } from "./AppProvider";
import { ChevronLeftIcon, ChevronRightIcon } from "./Icons";
import { useMatchColors } from "@/lib/teamColor";

const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const monthFmt = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" });
const shortFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
/** Lundi de la semaine de `d` */
function startOfWeek(d: Date) {
  const x = startOfDay(d);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}
function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function useByDay(matches: CalendarEvent[]) {
  return useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const m of [...matches].sort(byStart)) {
      const k = dayKey(m.startTime);
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(m);
    }
    return map;
  }, [matches]);
}

/** Petite pastille d'événement dans une case du calendrier */
function MatchChip({ match }: { match: CalendarEvent }) {
  const { isFollowed } = useApp();
  if (isSession(match)) return <SessionChip session={match} mine={match.participants.some(isFollowed)} />;
  return <GameChip match={match} mine={isFollowed(match.home.team.id) || isFollowed(match.away.team.id)} />;
}

const CHIP =
  "flex items-center gap-1 truncate rounded-lg px-1.5 py-[3px] text-[11px] leading-tight font-semibold text-ink shadow-[inset_0_0_0_1px_var(--line)]";

function GameChip({ match, mine }: { match: Extract<CalendarEvent, { home: unknown }>; mine: boolean }) {
  const [home, away] = useMatchColors(match.home.team, match.away.team);
  const done = match.status === "finished";
  const live = match.status === "live";
  return (
    <div
      className={`${CHIP} ${mine ? "font-bold shadow-[inset_0_0_0_1px_var(--accent)]" : ""}`}
      style={{
        backgroundColor: "var(--card)",
        backgroundImage: `linear-gradient(90deg, color-mix(in oklab, ${home} 30%, transparent), color-mix(in oklab, ${away} 30%, transparent))`,
      }}
      title={`${match.home.team.name} - ${match.away.team.name} · ${match.leagueName}`}
    >
      {live ? (
        <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-live" />
      ) : (
        !done && <span className="shrink-0 font-medium tabular-nums">{match.timeTbd ? "?h" : timeLabel(match.startTime)}</span>
      )}
      <span className="truncate">
        {match.home.team.shortName}
        {done ? ` ${match.home.score ?? ""}-${match.away.score ?? ""} ` : " - "}
        {match.away.team.shortName}
      </span>
    </div>
  );
}

function SessionChip({ session, mine }: { session: Extract<CalendarEvent, { sport: "f1" }>; mine: boolean }) {
  const done = session.status === "finished";
  const live = session.status === "live";
  const winner = done ? session.results?.[0]?.driver.shortName : null;
  return (
    <div
      className={`${CHIP} ${mine ? "font-bold shadow-[inset_0_0_0_1px_var(--accent)]" : ""}`}
      style={{
        backgroundColor: "var(--card)",
        backgroundImage: "linear-gradient(90deg, color-mix(in oklab, var(--projecteur) 28%, transparent), color-mix(in oklab, var(--projecteur) 22%, transparent))",
      }}
      title={`${session.grandPrix} · ${session.name}`}
    >
      {live ? (
        <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-live" />
      ) : (
        !done && <span className="shrink-0 font-medium tabular-nums">{timeLabel(session.startTime)}</span>
      )}
      <span className="truncate">
        F1 {SESSION_SHORT[session.type]}
        {winner ? ` · ${winner}` : ""}
      </span>
    </div>
  );
}

function NavHeader({ title, onPrev, onNext, onToday }: { title: string; onPrev: () => void; onNext: () => void; onToday: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <h2 className="flex-1 font-display text-lg font-bold tracking-tight">{title}</h2>
      <button
        type="button"
        onClick={onToday}
        className="rounded-full bg-surface-2 px-3 py-1 text-sm font-semibold ring-1 ring-line transition-all hover:bg-surface-3 active:scale-95"
      >
        Aujourd&apos;hui
      </button>
      <button
        type="button"
        onClick={onPrev}
        aria-label="Précédent"
        className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-2 ring-1 ring-line transition-all hover:bg-surface-3 active:scale-90"
      >
        <ChevronLeftIcon size={16} />
      </button>
      <button
        type="button"
        onClick={onNext}
        aria-label="Suivant"
        className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-2 ring-1 ring-line transition-all hover:bg-surface-3 active:scale-90"
      >
        <ChevronRightIcon size={16} />
      </button>
    </div>
  );
}

function DayDetail({ day, matches, now }: { day: string; matches: CalendarEvent[]; now: number }) {
  return (
    <section key={day} className="flex animate-fade-in flex-col gap-2">
      <h3 className="text-xs font-bold tracking-wider text-muted uppercase">{dayLabel(`${day}T12:00:00`)}</h3>
      {matches.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">Aucun match ce jour-là.</p>
      ) : (
        matches.map((m) => <EventCard key={m.id} event={m} now={now} />)
      )}
    </section>
  );
}

export function MonthView({ matches, now }: { matches: CalendarEvent[]; now: number }) {
  const today = useMemo(() => new Date(now), [now]);
  const [cursor, setCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState(() => dayKey(today.toISOString()));
  const byDay = useByDay(matches);
  const todayKey = dayKey(today.toISOString());

  const first = startOfWeek(cursor);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(first, i));
  // On retire la dernière ligne si elle est entièrement dans le mois suivant
  const visible = cells[35].getMonth() !== cursor.getMonth() ? cells.slice(0, 35) : cells;

  const move = (n: number) => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + n, 1));

  return (
    <div className="flex flex-col gap-4">
      <NavHeader
        title={capitalize(monthFmt.format(cursor))}
        onPrev={() => move(-1)}
        onNext={() => move(1)}
        onToday={() => {
          setCursor(new Date(today.getFullYear(), today.getMonth(), 1));
          setSelected(todayKey);
        }}
      />
      <div className="tile">
        <div className="grid grid-cols-7 border-b border-line text-center text-xs font-bold tracking-wider text-muted uppercase">
          {WEEKDAYS.map((d) => (
            <div key={d} className="py-2">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {visible.map((d) => {
            const k = dayKey(d.toISOString());
            const list = byDay.get(k) ?? [];
            const outside = d.getMonth() !== cursor.getMonth();
            const isToday = k === todayKey;
            const isSel = k === selected;
            return (
              <button
                key={k}
                onClick={() => setSelected(k)}
                type="button"
                aria-pressed={isSel}
                aria-label={`${d.getDate()} ${capitalize(monthFmt.format(d))}, ${list.length} match${list.length > 1 ? "s" : ""}`}
                className={`flex min-h-24 flex-col gap-1 border-r border-b border-line p-1.5 text-left transition-colors [&:nth-child(7n)]:border-r-0 ${
                  isSel ? "bg-accent-soft" : "hover:bg-card-hover"
                } ${outside ? "opacity-60" : ""}`}
              >
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                    isToday ? "bg-accent text-on-accent" : isSel ? "text-ink" : "text-muted"
                  }`}
                >
                  {d.getDate()}
                </span>
                {list.slice(0, 3).map((m) => (
                  <MatchChip key={m.id} match={m} />
                ))}
                {list.length > 3 && <span className="px-1 text-[11px] text-muted">+{list.length - 3} autres</span>}
              </button>
            );
          })}
        </div>
      </div>
      <DayDetail day={selected} matches={byDay.get(selected) ?? []} now={now} />
    </div>
  );
}

export function WeekView({ matches, now }: { matches: CalendarEvent[]; now: number }) {
  const today = useMemo(() => new Date(now), [now]);
  const [start, setStart] = useState(() => startOfWeek(today));
  const byDay = useByDay(matches);
  const todayKey = dayKey(today.toISOString());
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));

  return (
    <div className="flex flex-col gap-4">
      <NavHeader
        title={`Semaine du ${shortFmt.format(days[0])} au ${shortFmt.format(days[6])}`}
        onPrev={() => setStart((s) => addDays(s, -7))}
        onNext={() => setStart((s) => addDays(s, 7))}
        onToday={() => setStart(startOfWeek(today))}
      />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-7">
        {days.map((d, i) => {
          const k = dayKey(d.toISOString());
          const list = byDay.get(k) ?? [];
          const isToday = k === todayKey;
          return (
            <div
              key={k}
              className={`tile flex min-h-44 flex-col gap-1.5 p-2 ${isToday ? "shadow-[inset_0_0_0_1.5px_var(--accent)]" : ""}`}
            >
              <div className="mb-1 flex items-baseline justify-between px-0.5">
                <span className={`text-xs font-semibold ${isToday ? "text-accent-ink" : "text-muted"}`}>{WEEKDAYS[i]}</span>
                <span className="font-display text-lg font-bold text-ink">{d.getDate()}</span>
              </div>
              {list.length === 0 && <span className="px-0.5 text-[11px] text-muted" aria-label="Aucun match">—</span>}
              {list.map((m) => (
                <MatchChip key={m.id} match={m} />
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
