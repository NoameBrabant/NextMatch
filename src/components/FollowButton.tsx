"use client";

import { useApp } from "./AppProvider";

export function FollowButton({ teamId, compact = false }: { teamId: string; compact?: boolean }) {
  const { isFollowed, toggleFollow } = useApp();
  const on = isFollowed(teamId);
  return (
    <button
      onClick={(e) => {
        e.preventDefault();
        toggleFollow(teamId);
      }}
      className={`shrink-0 rounded-full border font-semibold transition ${compact ? "px-3 py-1 text-xs" : "px-5 py-2 text-sm"} ${
        on ? "border-white/20 bg-transparent text-white hover:border-white/50" : "border-transparent bg-white text-black hover:scale-105"
      }`}
    >
      {on ? "Suivi ✓" : "Suivre"}
    </button>
  );
}
