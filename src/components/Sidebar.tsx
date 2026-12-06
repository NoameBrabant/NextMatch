"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "./AppProvider";
import { TeamLogo } from "./TeamLogo";
import { CalendarIcon, ChartIcon, PlusIcon, SettingsIcon, StarIcon } from "./Icons";

const NAV = [
  { href: "/", label: "Calendrier", Icon: CalendarIcon },
  { href: "/recap", label: "Récap", Icon: ChartIcon },
  { href: "/equipes", label: "Équipes", Icon: StarIcon },
  { href: "/parametres", label: "Paramètres", Icon: SettingsIcon },
];

function isActive(href: string, pathname: string | null) {
  return href === "/" ? pathname === "/" : !!pathname?.startsWith(href);
}

export function Sidebar() {
  return <SidebarShell pathname={usePathname()} />;
}

/** Version sans hook de navigation, utilisée aussi comme fallback de <Suspense>. */
export function SidebarShell({ pathname }: { pathname: string | null }) {
  const { followedTeams, alerts } = useApp();

  return (
    <>
      <aside className="hidden shrink-0 flex-col gap-2 md:flex md:h-full md:w-64 md:py-2 md:pl-2">
        {/* Navigation principale */}
        <nav className="flex flex-col gap-0.5 rounded-xl bg-panel p-2">
          <div className="flex items-center gap-2 px-3 pt-2 pb-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.svg" alt="" className="h-7 w-7" />
            <span className="text-lg font-bold">Calendrier</span>
          </div>
          {NAV.map(({ href, label, Icon }) => {
            const active = isActive(href, pathname);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                  active ? "bg-panel-3 text-white" : "text-muted hover:bg-panel-2 hover:text-white"
                }`}
              >
                {/* Pastille à gauche de l'onglet actif, façon Discord */}
                <span
                  className={`absolute top-1/2 -left-2 w-1 -translate-y-1/2 rounded-r-full bg-white transition-all ${
                    active ? "h-5" : "h-0 group-hover:h-2"
                  }`}
                />
                <Icon size={18} className={active ? "text-accent" : ""} />
                <span>{label}</span>
                {href === "/parametres" && alerts.enabled && (
                  <span className="ml-auto h-2 w-2 rounded-full bg-foot" title="Alertes actives" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Bibliothèque : équipes suivies */}
        <section className="flex min-h-0 flex-1 flex-col rounded-xl bg-panel">
          <div className="flex items-center justify-between px-4 pt-4 pb-2">
            <h2 className="text-sm font-semibold text-muted">
              Mes équipes
              {followedTeams.length > 0 && (
                <span className="ml-2 rounded-full bg-panel-3 px-1.5 py-0.5 text-[11px] text-white/80">
                  {followedTeams.length}
                </span>
              )}
            </h2>
            <Link
              href="/equipes"
              className="flex h-7 w-7 items-center justify-center rounded-full text-muted transition hover:bg-panel-2 hover:text-white"
              title="Ajouter des équipes"
              aria-label="Ajouter des équipes"
            >
              <PlusIcon size={16} />
            </Link>
          </div>
          <ul className="flex-1 overflow-y-auto px-2 pb-2">
            {followedTeams.length === 0 && (
              <li className="mx-2 rounded-lg bg-panel-2 p-4 text-sm text-muted">
                Tu ne suis aucune équipe pour l&apos;instant.{" "}
                <Link href="/equipes" className="font-semibold text-white underline">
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
                    className={`flex items-center gap-3 rounded-lg px-2 py-2 transition-colors ${
                      active ? "bg-panel-3" : "hover:bg-panel-2"
                    }`}
                  >
                    <TeamLogo team={t} size={36} />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{t.name}</div>
                      <div className="text-xs text-muted">
                        {t.sport === "foot" ? "Football" : "LoL"} · {t.league}
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </aside>

      {/* Petit écran : barre d'onglets en bas, façon appli mobile */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-white/5 bg-panel/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {NAV.map(({ href, label, Icon }) => {
          const active = isActive(href, pathname);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-1 flex-col items-center gap-1 py-2 text-[11px] font-semibold transition-colors ${
                active ? "text-white" : "text-muted"
              }`}
            >
              <Icon size={22} className={active ? "text-accent" : ""} />
              {label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
