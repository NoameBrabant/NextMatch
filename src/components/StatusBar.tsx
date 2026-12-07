"use client";

import { useApp } from "./AppProvider";
import { AlertIcon, InfoIcon } from "./Icons";

export function StatusBar() {
  const { errors, stale, offline, updatedAt } = useApp();
  if (!errors.length && !stale) return null;
  const savedAt = updatedAt ? new Date(updatedAt) : null;
  const savedLabel =
    savedAt && !Number.isNaN(savedAt.getTime())
      ? savedAt.toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })
      : null;
  return (
    <div className="flex flex-col gap-1.5 border-b border-line px-4 py-2.5 text-xs md:px-8">
      {stale && (
        <p className="flex items-center gap-2 font-medium text-muted" role="status" aria-live="polite">
          {offline ? (
            <AlertIcon size={14} className="shrink-0 text-live" />
          ) : (
            <InfoIcon size={14} className="shrink-0 animate-pulse" />
          )}
          {offline
            ? `Serveur injoignable : affichage des données enregistrées${savedLabel ? ` le ${savedLabel}` : ""}.`
            : "Mise à jour des matchs… Les scores des matchs commencés depuis la dernière ouverture s'afficheront dans un instant."}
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
