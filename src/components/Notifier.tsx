"use client";

import { useEffect, useState } from "react";
import { useApp } from "./AppProvider";
import { readStoredOnce, writeStored } from "@/lib/storage";
import type { Match } from "@/lib/types";
import { timeLabel } from "@/lib/format";

const NOTIFIED_KEY = "cs:notified";
const CHECK_MS = 30 * 1000;

function title(m: Match) {
  return `${m.home.team.shortName} vs ${m.away.team.shortName}`;
}

async function showSystemNotification(m: Match, body: string) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const options: NotificationOptions = {
    body,
    icon: m.home.team.logo ?? "/icon.svg",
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
  const { myMatches, alerts } = useApp();
  const [toasts, setToasts] = useState<{ id: string; text: string }[]>([]);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!alerts.enabled) return;

    const check = () => {
      const now = Date.now();
      const notified = new Set(readStoredOnce<string[]>(NOTIFIED_KEY, []));
      const due = myMatches.filter((m) => {
        if (m.status !== "upcoming" || notified.has(m.id)) return false;
        const start = new Date(m.startTime).getTime();
        return start - alerts.leadMinutes * 60_000 <= now && start > now - 5 * 60_000;
      });
      if (!due.length) return;

      for (const m of due) {
        const body = `${m.leagueName} · début à ${timeLabel(m.startTime)}`;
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
  }, [myMatches, alerts]);

  if (!toasts.length) return null;
  return (
    <div className="fixed right-4 bottom-4 z-50 flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="flex items-center gap-3 rounded-lg border border-white/10 bg-panel-2 px-4 py-3 text-sm shadow-2xl"
        >
          <span className="text-lg">🔔</span>
          <span>{t.text}</span>
          <button
            onClick={() => setToasts((all) => all.filter((x) => x.id !== t.id))}
            className="ml-2 text-muted hover:text-white"
            aria-label="Fermer"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
