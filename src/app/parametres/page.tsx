"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { getDesktop } from "@/lib/desktop";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AlertIcon, CheckIcon } from "@/components/Icons";

const LEADS = [5, 15, 30, 60];

export default function SettingsPage() {
  const { alerts, setAlerts, followed } = useApp();
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setIsDesktop(!!getDesktop());
    setPermission(
      getDesktop() ? "granted" : typeof Notification === "undefined" ? "unsupported" : Notification.permission,
    );
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  async function enable() {
    if (!getDesktop() && typeof Notification !== "undefined" && Notification.permission === "default") {
      setPermission(await Notification.requestPermission());
    }
    setAlerts({ ...alerts, enabled: true });
  }

  async function test() {
    const desktop = getDesktop();
    if (desktop) return desktop.notify("NextMatch", "Les alertes fonctionnent 🎉");
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const reg = await navigator.serviceWorker?.getRegistration();
    const opts = { body: "Les alertes fonctionnent 🎉", icon: "/icon.svg" };
    if (reg) reg.showNotification("NextMatch", opts);
    else new Notification("NextMatch", opts);
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="font-display text-3xl font-bold tracking-tight">Paramètres</h1>
        <p className="mt-0.5 text-sm text-muted">Alertes avant les matchs, apparence et mode de l&apos;application.</p>
      </header>

      <section className="flex flex-col gap-5 rounded-2xl bg-surface-2 p-5 ring-1 ring-line">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-semibold">Notifications avant les matchs</h2>
            <p className="text-sm text-muted">
              {followed.length === 0
                ? "Suis au moins une équipe pour recevoir des alertes."
                : `Pour les matchs de tes ${followed.length} équipe${followed.length > 1 ? "s" : ""}.`}
            </p>
          </div>
          <button
            role="switch"
            aria-checked={alerts.enabled}
            onClick={() => (alerts.enabled ? setAlerts({ ...alerts, enabled: false }) : enable())}
            aria-label="Notifications avant les matchs"
            className={`relative h-7 w-12 shrink-0 rounded-full ring-1 ring-line ring-inset transition ${alerts.enabled ? "bg-accent" : "bg-surface-3"}`}
          >
            <span
              className={`absolute top-1 h-5 w-5 rounded-full shadow-sm shadow-shadow transition-all ${alerts.enabled ? "left-6 bg-on-accent" : "left-1 bg-surface"}`}
            />
          </button>
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold">Me prévenir</h3>
          <div className="flex flex-wrap gap-2">
            {LEADS.map((m) => (
              <button
                key={m}
                onClick={() => setAlerts({ ...alerts, leadMinutes: m })}
                aria-pressed={alerts.leadMinutes === m}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-all active:scale-95 ${
                  alerts.leadMinutes === m ? "bg-ink text-surface" : "bg-surface text-ink ring-1 ring-line ring-inset hover:bg-surface-3"
                }`}
              >
                {m < 60 ? `${m} min avant` : "1 h avant"}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4 text-sm">
          {permission === "granted" && (
            <span className="flex items-center gap-1.5 font-medium text-win">
              <CheckIcon size={14} /> {isDesktop ? "Notifications Windows activées" : "Notifications autorisées par le navigateur"}
            </span>
          )}
          {permission === "denied" && (
            <span className="flex items-center gap-1.5 font-medium text-live">
              <AlertIcon size={14} className="shrink-0" /> Notifications bloquées : autorise-les dans les réglages du site de ton navigateur.
            </span>
          )}
          {permission === "default" && (
            <span className="text-muted">Le navigateur te demandera l&apos;autorisation en activant les alertes.</span>
          )}
          {permission === "unsupported" && <span className="font-medium text-live">Ce navigateur ne gère pas les notifications.</span>}
          {permission === "granted" && (
            <button onClick={test} className="ml-auto rounded-full bg-surface px-4 py-1.5 font-semibold ring-1 ring-line ring-inset transition-all hover:bg-surface-3 active:scale-95">
              Tester
            </button>
          )}
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-surface-2 p-5 ring-1 ring-line">
        <div>
          <h2 className="font-semibold">Apparence</h2>
          <p className="text-sm text-muted">Mode jour ou mode nuit. Par défaut, l&apos;app suit le thème de ton système.</p>
        </div>
        <div className="w-44">
          <ThemeToggle />
        </div>
      </section>

      {isDesktop ? (
        <section className="flex items-center justify-between gap-4 rounded-2xl bg-surface-2 p-5 ring-1 ring-line">
          <div>
            <h2 className="font-semibold">Mode de l&apos;application</h2>
            <p className="text-sm text-muted">
              Passer du mode démo aux vraies données, ou changer ta clé football-data.org.
            </p>
          </div>
          <button
            onClick={() => getDesktop()?.changeMode()}
            className="shrink-0 rounded-full bg-accent px-4 py-1.5 text-sm font-semibold text-on-accent transition-all hover:-translate-y-px hover:brightness-105 active:scale-95"
          >
            Changer de mode
          </button>
        </section>
      ) : null}

      <p className="text-xs text-muted">
        {isDesktop
          ? "Quand tu fermes la fenêtre, l'app reste active dans la zone de notification (près de l'horloge) pour t'envoyer les alertes. Clic droit sur son icône pour la quitter."
          : "Dans le navigateur, les alertes partent seulement quand l'app est ouverte. Utilise l'app de bureau pour être prévenu même fenêtre fermée."}
      </p>
    </div>
  );
}
