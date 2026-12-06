"use client";

import { useApp } from "./AppProvider";

export function StatusBar() {
  const { errors, demo } = useApp();
  if (!errors.length && !demo) return null;
  return (
    <div className="flex flex-col gap-1 border-b border-white/5 px-4 py-2 text-xs md:px-8">
      {demo && (
        <p className="text-accent">Mode démo : les matchs affichés sont fictifs. Change de mode dans Paramètres.</p>
      )}
      {errors.map((e) => (
        <p key={e} className="text-amber-300">
          ⚠️ {e}
        </p>
      ))}
    </div>
  );
}
