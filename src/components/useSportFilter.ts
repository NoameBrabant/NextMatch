"use client";

import { useSearchParams } from "next/navigation";
import type { Sport } from "@/lib/types";

export type SportFilter = "all" | Sport;

export function parseSport(value: string | null): SportFilter {
  return value === "foot" || value === "lol" || value === "rl" || value === "f1" ? value : "all";
}

/**
 * Sport choisi dans les sous-menus du haut, lu dans l'adresse (?sport=…).
 * Le composant qui l'utilise doit être dans une limite <Suspense>.
 */
export function useSportFilter(): SportFilter {
  return parseSport(useSearchParams().get("sport"));
}
