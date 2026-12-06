"use client";

import { useApp } from "./AppProvider";
import { CheckIcon, PlusIcon } from "./Icons";

export function FollowButton({ teamId, compact = false }: { teamId: string; compact?: boolean }) {
  const { isFollowed, toggleFollow } = useApp();
  const on = isFollowed(teamId);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        toggleFollow(teamId);
      }}
      aria-pressed={on}
      className={`inline-flex shrink-0 items-center gap-1 rounded-full font-semibold transition-all active:scale-95 ${compact ? "px-3 py-1 text-xs" : "px-5 py-2 text-sm"} ${
        on
          ? "bg-transparent text-ink ring-1 ring-line ring-inset hover:bg-surface-3"
          : "bg-accent text-on-accent hover:-translate-y-px hover:brightness-105"
      }`}
    >
      {on ? (
        <>
          Suivi <CheckIcon size={compact ? 12 : 14} />
        </>
      ) : (
        <>
          <PlusIcon size={compact ? 12 : 14} /> Suivre
        </>
      )}
    </button>
  );
}
