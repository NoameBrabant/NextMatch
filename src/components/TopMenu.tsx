"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { BallIcon, CalendarIcon, CarIcon, ChartIcon, FlagIcon, GamepadIcon, StarIcon, TrophyIcon } from "./Icons";
import { parseSport, type SportFilter } from "./useSportFilter";

const SPORTS = [
  { sport: "foot", label: "Football", Icon: BallIcon },
  { sport: "lol", label: "League of Legends", Icon: GamepadIcon },
  { sport: "rl", label: "Rocket League", Icon: CarIcon },
  { sport: "f1", label: "Formule 1", Icon: FlagIcon },
] as const;

// `all` : libellé du premier sous-menu (sans filtre). Sans lui, la page n'a pas de filtre par sport.
const MENUS = [
  { href: "/", label: "Calendrier", Icon: CalendarIcon, all: "Tous les matchs" },
  { href: "/equipes", label: "Équipes", Icon: StarIcon, all: "Toutes les équipes" },
  { href: "/recap", label: "Récap", Icon: ChartIcon, all: "Tous les résultats" },
  { href: "/fantasy", label: "Fantasy", Icon: TrophyIcon, all: null },
];

export function TopMenu() {
  const pathname = usePathname();
  const sport = parseSport(useSearchParams().get("sport"));
  return <TopMenuShell pathname={pathname} sport={sport} />;
}

/** Ferme le sous-menu après un clic (il reste sinon ouvert tant que le lien a le focus). */
const blur = (e: React.MouseEvent<HTMLElement>) => e.currentTarget.blur();

const ITEM = "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors";
const itemClass = (on: boolean) => `${ITEM} ${on ? "bg-surface-3 text-ink" : "text-muted hover:bg-surface-3 hover:text-ink"}`;

/** Version sans hook de navigation, utilisée aussi comme fallback de <Suspense>. */
export function TopMenuShell({ pathname, sport }: { pathname: string | null; sport: SportFilter | null }) {
  return (
    <nav className="relative z-50 flex shrink-0 justify-center gap-1 border-b border-line bg-surface px-2" aria-label="Menu principal">
      {MENUS.map(({ href, label, Icon, all }) => {
        const active = href === "/" ? pathname === "/" : !!pathname?.startsWith(href);
        // Le sous-menu coché ne vaut que sur la page elle-même (pas sur la fiche d'une équipe)
        const current = pathname === href ? sport : null;
        return (
          <div key={href} className="group relative">
            <Link
              href={href}
              onClick={blur}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-2 border-b-[3px] px-2.5 pt-3 pb-2.5 font-display text-sm font-bold whitespace-nowrap transition-colors sm:px-4 ${
                active ? "border-accent text-ink" : "border-transparent text-muted group-hover:text-ink"
              }`}
            >
              <Icon size={16} className={`hidden sm:block ${active ? "text-accent-ink" : ""}`} />
              {label}
            </Link>

            {/* Sous-menu : au survol, ou au clavier quand le focus est dans le menu */}
            <div className="invisible absolute top-full left-1/2 -translate-x-1/2 pt-1 opacity-0 transition-all duration-150 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
              <ul className="min-w-52 rounded-xl bg-card p-1.5 shadow-lg shadow-shadow ring-1 ring-line">
                {all ? (
                  <>
                    <li>
                      <Link href={href} onClick={blur} className={itemClass(current === "all")}>
                        <Icon size={16} />
                        {all}
                      </Link>
                    </li>
                    {SPORTS.map((s) => (
                      <li key={s.sport}>
                        <Link href={`${href}?sport=${s.sport}`} onClick={blur} className={itemClass(current === s.sport)}>
                          <s.Icon size={16} />
                          {s.label}
                        </Link>
                      </li>
                    ))}
                  </>
                ) : (
                  <li className={`${ITEM} text-muted`}>Bientôt disponible</li>
                )}
              </ul>
            </div>
          </div>
        );
      })}
    </nav>
  );
}
