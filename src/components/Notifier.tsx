"use client";

import { useEffect, useState } from "react";
import { useApp } from "./AppProvider";
import { readStoredOnce, writeStored } from "@/lib/storage";
import { eventTitle as title, isSession, isTimeTbd, type CalendarEvent } from "@/lib/events";
import { timeLabel } from "@/lib/format";
import { getDesktop } from "@/lib/desktop";
import { BellIcon, CloseIcon } from "./Icons";

const NOTIFIED_KEY = "cs:notified";
const CHECK_MS = 30 * 1000;
/** Durée d'affichage d'une bannière dans l'app */
const TOAST_MS = 15 * 1000;

async function showSystemNotification(m: CalendarEvent, body: string) {
  // App de bureau : notification Windows native, même fenêtre fermée
  const desktop = getDesktop();
  if (desktop) return desktop.notify(title(m), body);

  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const options: NotificationOptions = {
    body,
    icon: (isSession(m) ? null : m.home.team.logo) ?? "/icon.svg",
    tag: m.id,
  };
  // Le service worker permet d'afficher la notif aussi sur mobile / app installée
  const reg = await navigator.serviceWorker?.getRegistration();
  if (reg) await reg.showNotification(title(m), options);
  else new Notification(title(m), options);
}

/**
 * Vérifie toutes les 30 s si un match d'une équipe suivie commence bientôt,
 * et prévient l'utilisateur (notification système + bannière dans l'app).
 */
export function Notifier() {
  const { myMatches, mySessions, alerts, stale } = useApp();
  const [toasts, setToasts] = useState<{ id: string; text: string }[]>([]);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  useEffect(() => {
    // Pas d'alerte à partir des données enregistrées : on attend les données fraîches
    if (!alerts.enabled || stale) return;

    const check = () => {
      const now = Date.now();
      const notified = new Set(readStoredOnce<string[]>(NOTIFIED_KEY, []));
      const due = [...myMatches, ...mySessions].filter((m) => {
        if (m.status !== "upcoming" || isTimeTbd(m) || notified.has(m.id)) return false;
        const start = new Date(m.startTime).getTime();
        return start - alerts.leadMinutes * 60_000 <= now && start > now - 5 * 60_000;
      });
      if (!due.length) return;

      for (const m of due) {
        const body = isSession(m)
          ? `Formule 1 · ${m.name} à ${timeLabel(m.startTime)}`
          : `${m.leagueName} · début à ${timeLabel(m.startTime)}`;
        showSystemNotification(m, body);
        notified.add(m.id);
      }
      setToasts((t) => [...t, ...due.map((m) => ({ id: m.id, text: `${title(m)} commence à ${timeLabel(m.startTime)}` }))]);
      // On ne garde que les 200 derniers identifiants
      writeStored(NOTIFIED_KEY, [...notified].slice(-200));
    };

    check();
    const id = setInterval(check, CHECK_MS);
    return () => clearInterval(id);
  }, [myMatches, mySessions, alerts, stale]);

  const dismiss = (id: string) => setToasts((all) => all.filter((x) => x.id !== id));

  if (!toasts.length) return null;
  return (
    <div className="fixed right-4 bottom-20 z-50 flex flex-col gap-2 md:bottom-4" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="group relative flex animate-toast-in items-center gap-3 overflow-hidden rounded-xl border border-line bg-surface/95 py-3 pr-3 pl-4 text-sm text-ink shadow-2xl shadow-shadow backdrop-blur"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-ink">
            <BellIcon size={16} />
          </span>
          <span className="font-medium">{t.text}</span>
          <button
            onClick={() => dismiss(t.id)}
            className="ml-2 rounded-md p-1 text-muted transition hover:bg-surface-3 hover:text-ink active:scale-90"
            aria-label="Fermer"
          >
            <CloseIcon size={14} />
          </button>
          {/* Barre de temps restant ; se met en pause au survol */}
          <span
            className="absolute bottom-0 left-0 h-0.5 w-full origin-left bg-accent group-hover:[animation-play-state:paused]"
            style={{ animation: `toast-timer ${TOAST_MS}ms linear forwards` }}
            onAnimationEnd={() => dismiss(t.id)}
          />
        </div>
      ))}
    </div>
  );
}
