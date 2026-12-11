"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "./AppProvider";
import { TeamLogo } from "./TeamLogo";
import { SPORT_LABEL } from "./SportBadge";
import { PlusIcon, SettingsIcon } from "./Icons";

// Calendrier, Équipes, Récap et Fantasy sont dans les menus du haut (TopMenu)
export function Sidebar() {
  return <SidebarShell pathname={usePathname()} />;
}

/** Version sans hook de navigation, utilisée aussi comme fallback de <Suspense>. */
export function SidebarShell({ pathname }: { pathname: string | null }) {
  const { followedTeams } = useApp();
  const settingsActive = !!pathname?.startsWith("/parametres");

  return (
    <>
      <aside className="hidden shrink-0 flex-col gap-3.5 md:flex md:h-full md:w-64 md:py-3.5 md:pl-3.5">
        {/* Bibliothèque : équipes suivies */}
        <section className="flex min-h-0 flex-1 flex-col rounded-2xl bg-surface ring-1 ring-line">
          <div className="flex items-center justify-between px-4 pt-4 pb-2">
            <h2 className="text-xs font-bold tracking-wider text-muted uppercase">
              Mes équipes
              {followedTeams.length > 0 && (
                <span className="ml-2 rounded-full bg-surface-3 px-1.5 py-0.5 text-[11px] text-ink">
                  {followedTeams.length}
                </span>
              )}
            </h2>
            <Link
              href="/equipes"
              className="flex h-7 w-7 items-center justify-center rounded-full text-muted transition hover:bg-surface-3 hover:text-ink active:scale-90"
              title="Ajouter des équipes"
              aria-label="Ajouter des équipes"
            >
              <PlusIcon size={16} />
            </Link>
          </div>
          <ul className="flex-1 overflow-y-auto px-2 pb-2">
            {followedTeams.length === 0 && (
              <li className="mx-2 rounded-xl bg-surface-2 p-4 text-sm text-muted">
                Tu ne suis aucune équipe pour l&apos;instant.{" "}
                <Link href="/equipes" className="font-semibold text-accent-ink underline underline-offset-2">
                  Choisis-en
                </Link>
                .
              </li>
            )}
            {followedTeams.map((t) => {
              const href = `/equipes/${encodeURIComponent(t.id)}`;
              const active = pathname === href;
              return (
                <li key={t.id}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-xl px-2 py-2 transition-colors ${
                      active ? "bg-surface-3" : "hover:bg-surface-2"
                    }`}
                  >
                    <TeamLogo team={t} size={34} />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{t.name}</div>
                      <div className="text-xs text-muted">
                        {t.sport === "f1" ? (t.kind === "constructor" ? "F1 · Écurie" : "F1 · Pilote") : `${SPORT_LABEL[t.sport]} · ${t.league.replace(/^RL-/, "")}`}
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
          <nav className="border-t border-line p-2" aria-label="Réglages">
            <Link
              href="/parametres"
              aria-current={settingsActive ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
                settingsActive ? "bg-surface-3 text-ink" : "text-muted hover:bg-surface-2 hover:text-ink"
              }`}
            >
              <SettingsIcon size={18} className={settingsActive ? "text-accent-ink" : ""} />
              Paramètres
            </Link>
          </nav>
        </section>
      </aside>

      {/* Petit écran : Paramètres en bas à gauche */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        aria-label="Réglages"
      >
        <Link
          href="/parametres"
          aria-current={settingsActive ? "page" : undefined}
          className={`flex flex-col items-center gap-1 px-5 py-2 text-[11px] font-semibold transition-colors ${
            settingsActive ? "text-ink" : "text-muted"
          }`}
        >
          <SettingsIcon size={22} className={settingsActive ? "text-accent-ink" : ""} />
          Paramètres
        </Link>
      </nav>
    </>
  );
}
