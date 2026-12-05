"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Préférences stockées dans le navigateur (localStorage), synchronisées
 * entre onglets et entre composants.
 */
const listeners = new Set<() => void>();
const memo = new Map<string, { raw: string | null; value: unknown }>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = () => cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function read<T>(key: string, fallback: T): T {
  const raw = window.localStorage.getItem(key);
  const prev = memo.get(key);
  if (prev && prev.raw === raw) return prev.value as T;
  let value: T = fallback;
  if (raw != null) {
    try {
      value = JSON.parse(raw) as T;
    } catch {
      value = fallback;
    }
  }
  memo.set(key, { raw, value });
  return value;
}

export function writeStored<T>(key: string, value: T) {
  window.localStorage.setItem(key, JSON.stringify(value));
  listeners.forEach((l) => l());
}

export function useStored<T>(key: string, fallback: T): [T, (next: T | ((prev: T) => T)) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => read(key, fallback),
    () => fallback,
  );
  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      const prev = read(key, fallback);
      const resolved = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
      writeStored(key, resolved);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
  return [value, set];
}

/** Lecture ponctuelle (hors rendu React). */
export function readStoredOnce<T>(key: string, fallback: T): T {
  return read(key, fallback);
}
