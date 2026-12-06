"use client";

import type { Sport } from "@/lib/types";
import { Segmented } from "./Segmented";
import { BallIcon, GamepadIcon } from "./Icons";

export type SportFilter = "all" | Sport;

const OPTIONS: { value: SportFilter; label: React.ReactNode }[] = [
  { value: "all", label: "Tout" },
  {
    value: "foot",
    label: (
      <>
        <BallIcon size={14} /> Football
      </>
    ),
  },
  {
    value: "lol",
    label: (
      <>
        <GamepadIcon size={14} /> LoL
      </>
    ),
  },
];

export function Filters({ value, onChange }: { value: SportFilter; onChange: (v: SportFilter) => void }) {
  return <Segmented options={OPTIONS} value={value} onChange={onChange} label="Sport" />;
}
