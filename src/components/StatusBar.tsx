"use client";

import { useApp } from "./AppProvider";
import { AlertIcon, InfoIcon } from "./Icons";

export function StatusBar() {
  const { errors, demo } = useApp();
  if (!errors.length && !demo) return null;
  return (
    <div className="flex flex-col gap-1.5 border-b border-line px-4 py-2.5 text-xs md:px-8">
      {demo && (
        <p className="flex items-center gap-2 font-medium text-accent-ink">
          <InfoIcon size={14} className="shrink-0" />
          Mode démo : les matchs affichés sont fictifs. Change de mode dans Paramètres.
        </p>
      )}
      {errors.map((e) => (
        <p key={e} className="flex items-center gap-2 font-medium text-live">
          <AlertIcon size={14} className="shrink-0" />
          {e}
        </p>
      ))}
    </div>
  );
}
