"use client";

import { useApp } from "./AppProvider";
import { AlertIcon } from "./Icons";

export function StatusBar() {
  const { errors } = useApp();
  if (!errors.length) return null;
  return (
    <div className="flex flex-col gap-1.5 border-b border-line px-4 py-2.5 text-xs md:px-8">
      {errors.map((e) => (
        <p key={e} className="flex items-center gap-2 font-medium text-live">
          <AlertIcon size={14} className="shrink-0" />
          {e}
        </p>
      ))}
    </div>
  );
}
