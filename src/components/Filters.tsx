"use client";

import type { Sport } from "@/lib/types";

export type SportFilter = "all" | Sport;

const OPTIONS: { value: SportFilter; label: string }[] = [
  { value: "all", label: "Tout" },
  { value: "foot", label: "⚽ Football" },
  { value: "lol", label: "🎮 LoL" },
];

export function Filters({ value, onChange }: { value: SportFilter; onChange: (v: SportFilter) => void }) {
  return (
    <div className="flex gap-2">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${
            value === o.value ? "bg-white text-black" : "bg-panel-2 text-white hover:bg-panel-3"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
