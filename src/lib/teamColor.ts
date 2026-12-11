"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { Team } from "./types";

/**
 * Couleur d'une équipe, pour les fondus et accents qui lui sont liés.
 * - Team.color quand les données la fournissent (F1, foot, LoL).
 * - Sinon : couleur dominante du logo (lue via /api/logo, sans blocage CORS),
 *   mise en cache dans localStorage.
 * - Repli : une couleur de la palette de l'app.
 * Les couleurs sont ramenées dans une plage de luminosité lisible.
 */

const CACHE_KEY = "nm:team-colors";
const FALLBACKS = ["#f5cb84", "#c98a5b", "#4d8f72", "#6f82b8"];

type Rgb = [number, number, number];

const hexToRgb = (hex: string): Rgb => {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as Rgb;
};
const rgbToHex = ([r, g, b]: Rgb) => "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

function rgbToHsl([r, g, b]: Rgb): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb(h: number, s: number, l: number): Rgb {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

const luminance = (c: Rgb) => {
  const [r, g, b] = c.map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/**
 * Ramène une couleur dans une plage lisible pour un fondu : ni trop claire ni trop sombre,
 * et une luminance plafonnée (un jaune vif est assombri) pour que le texte posé
 * sur le fondu garde un contraste AA dans les deux modes.
 */
export function readableTeamColor(hex: string): string {
  const [h, s, l] = rgbToHsl(hexToRgb(hex));
  const sat = s < 0.12 ? s : Math.max(s, 0.5);
  let rgb = hslToRgb(h, Math.min(sat, 0.9), Math.min(0.6, Math.max(0.42, l)));
  for (let i = 0; i < 40 && luminance(rgb) > 0.25; i++) rgb = rgb.map((v) => v * 0.97) as Rgb;
  return rgbToHex(rgb);
}

/** Écarte la couleur `b` de `a` si les deux sont trop proches (deux équipes en bleu, par exemple). */
export function distinctFrom(a: string, b: string): string {
  const [h1, s1, l1] = rgbToHsl(hexToRgb(a));
  const [h2, s2, l2] = rgbToHsl(hexToRgb(b));
  const dh = Math.min(Math.abs(h1 - h2), 360 - Math.abs(h1 - h2)) / 180;
  const close = (s1 < 0.12 && s2 < 0.12) || (dh < 0.1 && Math.abs(l1 - l2) < 0.15 && Math.abs(s1 - s2) < 0.35);
  if (!close) return b;
  // Même famille de teinte : on décale franchement la luminosité, sinon la teinte
  const l = l1 >= 0.5 ? Math.max(0.3, l2 - 0.2) : Math.min(0.72, l2 + 0.2);
  return rgbToHex(hslToRgb(s2 < 0.12 ? (h1 + 180) % 360 : h2, Math.max(s2, 0.45), l));
}

function fallbackColor(id: string): string {
  let n = 0;
  for (const c of id) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return FALLBACKS[n % FALLBACKS.length];
}

// --- Cache partagé ------------------------------------------------------------
const colors = new Map<string, string>();
const pending = new Set<string>();
const listeners = new Set<() => void>();
let version = 0;
let loaded = false;

function loadCache() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "{}") as Record<string, string>;
    for (const [k, v] of Object.entries(raw)) if (/^#([0-9a-f]{3}){1,2}$/i.test(v)) colors.set(k, v);
  } catch {}
}

function save(key: string, hex: string) {
  colors.set(key, hex);
  version++;
  try {
    const all = Object.fromEntries([...colors].slice(-400));
    localStorage.setItem(CACHE_KEY, JSON.stringify(all));
  } catch {}
  listeners.forEach((l) => l());
}

/** Couleur dominante d'une image : on ignore transparence, blanc, noir et gris. */
async function dominantColor(src: string): Promise<string | null> {
  const img = new Image();
  img.decoding = "async";
  // Logo servi par l'app (public/) : même origine, pas besoin du relais
  img.src = src.startsWith("/") ? src : `/api/logo?u=${encodeURIComponent(src)}`;
  await img.decode();
  const size = 40;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
    if (a < 160) continue;
    const [, s, l] = rgbToHsl([r, g, b]);
    if (l > 0.9 || l < 0.1 || s < 0.18) continue;
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const cur = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    // Les couleurs vives pèsent un peu plus que les teintes ternes
    const w = 0.6 + s;
    cur.n += w;
    cur.r += r * w;
    cur.g += g * w;
    cur.b += b * w;
    buckets.set(key, cur);
  }
  let best: { n: number; r: number; g: number; b: number } | null = null;
  for (const v of buckets.values()) if (!best || v.n > best.n) best = v;
  if (!best || best.n < 12) return null;
  return rgbToHex([best.r / best.n, best.g / best.n, best.b / best.n]);
}

function request(team: Team) {
  const key = team.logo;
  if (!key || colors.has(key) || pending.has(key)) return;
  pending.add(key);
  dominantColor(key)
    .then((hex) => save(key, hex ?? fallbackColor(team.id)))
    .catch(() => save(key, fallbackColor(team.id)))
    .finally(() => pending.delete(key));
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Couleur brute (non ajustée) connue pour une équipe, sans déclencher de calcul. */
function rawColor(team: Team): string {
  // Blanc, noir ou gris donnent un fondu terne : on préfère une couleur franche
  const given = [team.color, team.colorSecondary].filter((c): c is string => !!c && /^#([0-9a-f]{3}){1,2}$/i.test(c));
  const vivid = given.find((c) => !isNeutral(c));
  if (vivid) return vivid;
  loadCache();
  const fromLogo = team.logo ? colors.get(team.logo) : undefined;
  if (fromLogo && !isNeutral(fromLogo)) return fromLogo;
  return given[0] ?? fromLogo ?? fallbackColor(team.id);
}

function isNeutral(hex: string): boolean {
  const [, s, l] = rgbToHsl(hexToRgb(hex));
  return s < 0.12 || l > 0.92 || l < 0.08;
}

/** Couleur lisible d'une équipe ; se met à jour quand celle du logo est calculée. */
export function useTeamColor(team: Team | null | undefined): string {
  useSyncExternalStore(
    subscribe,
    () => version,
    () => 0,
  );
  useEffect(() => {
    if (team && ![team.color, team.colorSecondary].some((c) => c && /^#([0-9a-f]{3}){1,2}$/i.test(c) && !isNeutral(c))) {
      loadCache();
      request(team);
    }
  }, [team]);
  return team ? readableTeamColor(rawColor(team)) : FALLBACKS[0];
}

/** Couleurs des deux côtés d'un match, écartées si elles se ressemblent trop. */
export function useMatchColors(home: Team, away: Team): [string, string] {
  const a = useTeamColor(home);
  const b = useTeamColor(away);
  if (distinctFrom(a, b) === b) return [a, b];
  // Trop proches : on tente d'abord la couleur secondaire de l'adversaire
  if (away.colorSecondary) {
    const c = readableTeamColor(away.colorSecondary);
    if (distinctFrom(a, c) === c) return [a, c];
  }
  return [a, readableTeamColor(distinctFrom(a, b))];
}
