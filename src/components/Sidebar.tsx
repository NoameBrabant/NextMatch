"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "./AppProvider";
import { TeamLogo } from "./TeamLogo";

const NAV = [
  { href: "/", label: "Calendrier", icon: "📅" },
  { href: "/recap", label: "Récap", icon: "📊" },
  { href: "/equipes", label: "Équipes", icon: "⭐" },
  { href: "/parametres", label: "Alertes", icon: "🔔" },
];

export function Sidebar() {
  return <SidebarShell pathname={usePathname()} />;
}

/** Version sans hook de navigation, utilisée aussi comme fallback de <Suspense>. */
export function SidebarShell({ pathname }: { pathname: string | null }) {
  const { followedTeams, alerts } = useApp();

  return (
    <aside className="flex shrink-0 flex-col gap-2 md:h-full md:w-64 md:py-2 md:pl-2">
      {/* Navigation principale */}
      <nav className="flex items-center gap-1 bg-panel p-2 md:flex-col md:items-stretch md:rounded-xl">
        <div className="hidden items-center gap-2 px-3 pt-2 pb-3 md:flex">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" className="h-7 w-7" />
          <span className="text-lg font-bold">Calendrier</span>
        </div>
        {NAV.map((item) => {
          const active = item.href === "/" ? pathname === "/" : !!pathname?.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-1 items-center justify-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold transition md:flex-none md:justify-start ${
                active ? "bg-panel-3 text-white" : "text-muted hover:bg-panel-2 hover:text-white"
              }`}
            >
              <span className="text-base">{item.icon}</span>
              <span className="hidden sm:inline">{item.label}</span>
              {item.href === "/parametres" && alerts.enabled && (
                <span className="ml-auto hidden h-2 w-2 rounded-full bg-foot md:block" title="Alertes actives" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Bibliothèque : équipes suivies */}
      <section className="hidden min-h-0 flex-1 flex-col bg-panel md:flex md:rounded-xl">
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <h2 className="text-sm font-semibold text-muted">Mes équipes</h2>
          <Link href="/equipes" className="text-lg leading-none text-muted hover:text-white" title="Ajouter des équipes">
            +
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
          {followedTeams.map((t) => (
            <li key={t.id}>
              <Link
                href={`/equipes/${encodeURIComponent(t.id)}`}
                className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-panel-2"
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
          ))}
        </ul>
      </section>
    </aside>
  );
}
