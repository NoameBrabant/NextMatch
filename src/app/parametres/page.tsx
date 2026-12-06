"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { getDesktop } from "@/lib/desktop";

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
    if (desktop) return desktop.notify("Calendrier Sport", "Les alertes fonctionnent 🎉");
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const reg = await navigator.serviceWorker?.getRegistration();
    const opts = { body: "Les alertes fonctionnent 🎉", icon: "/icon.svg" };
    if (reg) reg.showNotification("Calendrier Sport", opts);
    else new Notification("Calendrier Sport", opts);
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-3xl font-bold">Paramètres</h1>
        <p className="text-sm text-muted">Alertes avant les matchs et mode de l&apos;application.</p>
      </header>

      <section className="flex flex-col gap-5 rounded-xl bg-panel-2 p-5">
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
            className={`relative h-7 w-12 shrink-0 rounded-full transition ${alerts.enabled ? "bg-foot" : "bg-panel-3"}`}
          >
            <span
              className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${alerts.enabled ? "left-6" : "left-1"}`}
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
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                  alerts.leadMinutes === m ? "bg-white text-black" : "bg-panel-3 text-white hover:bg-white/20"
                }`}
              >
                {m < 60 ? `${m} min avant` : "1 h avant"}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-white/5 pt-4 text-sm">
          {permission === "granted" && (
            <span className="text-foot">
              ✓ {isDesktop ? "Notifications Windows activées" : "Notifications autorisées par le navigateur"}
            </span>
          )}
          {permission === "denied" && (
            <span className="text-amber-300">
              Notifications bloquées : autorise-les dans les réglages du site de ton navigateur.
            </span>
          )}
          {permission === "default" && (
            <span className="text-muted">Le navigateur te demandera l&apos;autorisation en activant les alertes.</span>
          )}
          {permission === "unsupported" && <span className="text-amber-300">Ce navigateur ne gère pas les notifications.</span>}
          {permission === "granted" && (
            <button onClick={test} className="ml-auto rounded-full bg-panel-3 px-4 py-1.5 font-medium hover:bg-white/20">
              Tester
            </button>
          )}
        </div>
      </section>

      {isDesktop ? (
        <section className="flex items-center justify-between gap-4 rounded-xl bg-panel-2 p-5">
          <div>
            <h2 className="font-semibold">Mode de l&apos;application</h2>
            <p className="text-sm text-muted">
              Passer du mode démo aux vraies données, ou changer ta clé football-data.org.
            </p>
          </div>
          <button
            onClick={() => getDesktop()?.changeMode()}
            className="shrink-0 rounded-full bg-panel-3 px-4 py-1.5 text-sm font-medium hover:bg-white/20"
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
