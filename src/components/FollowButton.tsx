"use client";

import { useApp } from "./AppProvider";
import { CheckIcon } from "./Icons";

export function FollowButton({ teamId, compact = false }: { teamId: string; compact?: boolean }) {
  const { isFollowed, toggleFollow } = useApp();
  const on = isFollowed(teamId);
  return (
    <button
      onClick={(e) => {
        e.preventDefault();
        toggleFollow(teamId);
      }}
      aria-pressed={on}
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border font-semibold transition active:scale-95 ${compact ? "px-3 py-1 text-xs" : "px-5 py-2 text-sm"} ${
        on ? "border-white/20 bg-transparent text-white hover:border-white/50" : "border-transparent bg-white text-black hover:scale-105"
      }`}
    >
      {on ? (
        <>
          Suivi <CheckIcon size={compact ? 12 : 14} />
        </>
      ) : (
        "Suivre"
      )}
    </button>
  );
}
