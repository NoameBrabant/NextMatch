"use client";

import { useEffect, type ReactNode } from "react";

/**
 * Cadre du panneau ouvert au clic sur un match du calendrier.
 * À droite de la liste sur un écran large, au-dessus quand la fenêtre est étroite.
 */
export function SidePanel({ title, label, onClose, children }: { title: string; label: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    // Le « sticky » est sur une enveloppe : .tile impose position: relative et l'annulerait
    <div className="sticky top-0 z-20 order-first min-w-0 lg:top-4 lg:order-none lg:self-start">
      <aside aria-label={label} className="tile flex max-h-[55vh] animate-fade-in flex-col gap-2 p-3 lg:max-h-[calc(100vh-12rem)]">
        <div className="relative">
          {/* Même marge des deux côtés : le titre reste centré malgré la croix */}
          <h2 className="px-8 text-center font-display text-lg leading-7 font-bold tracking-tight">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le panneau"
            className="absolute top-0 right-0 flex h-7 w-7 items-center justify-center rounded-full text-lg leading-none text-muted transition hover:bg-surface-3 hover:text-ink active:scale-90"
          >
            ×
          </button>
        </div>
        {children}
      </aside>
    </div>
  );
}
