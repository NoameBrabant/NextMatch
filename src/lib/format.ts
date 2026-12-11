const dayFmt = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const timeFmt = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });

export function dayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function dayLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (dayKey(iso) === dayKey(today.toISOString())) return "Aujourd'hui";
  if (dayKey(iso) === dayKey(tomorrow.toISOString())) return "Demain";
  if (dayKey(iso) === dayKey(yesterday.toISOString())) return "Hier";
  const s = dayFmt.format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function timeLabel(iso: string): string {
  return timeFmt.format(new Date(iso));
}

export function untilLabel(iso: string, now = Date.now()): string {
  const diff = new Date(iso).getTime() - now;
  if (diff <= 0) return "maintenant";
  const min = Math.round(diff / 60_000);
  if (min < 60) return `dans ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `dans ${h} h ${String(min % 60).padStart(2, "0")}`;
  const d = Math.round(h / 24);
  return `dans ${d} jour${d > 1 ? "s" : ""}`;
}

/** Comme `untilLabel`, en jours seulement, pour un match dont l'heure n'est pas connue */
export function untilDayLabel(iso: string, now = Date.now()): string {
  const midnight = (t: number) => new Date(t).setHours(0, 0, 0, 0);
  const d = Math.round((midnight(new Date(iso).getTime()) - midnight(now)) / 86_400_000);
  if (d <= 0) return "aujourd'hui";
  return d === 1 ? "demain" : `dans ${d} jours`;
}

export function groupByDay<T extends { startTime: string }>(items: T[]): { key: string; label: string; items: T[] }[] {
  const groups = new Map<string, { key: string; label: string; items: T[] }>();
  for (const it of items) {
    const key = dayKey(it.startTime);
    if (!groups.has(key)) groups.set(key, { key, label: dayLabel(it.startTime), items: [] });
    groups.get(key)!.items.push(it);
  }
  return [...groups.values()];
}
