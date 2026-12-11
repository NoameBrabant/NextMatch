import { useId } from "react";

/**
 * Logo de jeu stylisé (trait seul, à la manière d'un écusson), affiché à la place
 * du logo d'une équipe esport qui n'en a pas. Dessiné en `currentColor`.
 */
export function GameLogo({ game, size = 32, color }: { game: "lol" | "rl"; size?: number; color?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className="shrink-0"
      style={{ width: size, height: size, color }}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {game === "rl" ? <RocketLeague id={id} /> : <LeagueOfLegends id={id} />}
    </svg>
  );
}

/** Écusson, ballon en haut à gauche, voiture qui s'envole et traînée de boost. */
function RocketLeague({ id }: { id: string }) {
  return (
    <>
      <defs>
        {/* Le ballon passe devant l'écusson : on efface ce qui se trouve dessous */}
        <mask id={`${id}-ball`} maskUnits="userSpaceOnUse">
          <rect width="100" height="100" fill="#fff" />
          <circle cx="25" cy="25" r="15.5" fill="#000" />
        </mask>
        {/* Les roues passent devant la carrosserie */}
        <mask id={`${id}-wheels`} maskUnits="userSpaceOnUse">
          <rect width="100" height="100" fill="#fff" />
          <circle cx="40" cy="60" r="7.5" fill="#000" />
          <circle cx="62" cy="52" r="7.5" fill="#000" />
        </mask>
      </defs>
      <g mask={`url(#${id}-ball)`}>
        {/* Écusson */}
        <path d="M18 30 C40 22 62 18 82 19 L88 26 C88 56 74 78 50 93 C28 80 14 62 14 40 Z" strokeWidth="5" />
        {/* Arête du bord droit */}
        <path d="M82 19 L82 27 C82 54 70 74 51 87" strokeWidth="2.5" />
        {/* Couture en pointillés le long du haut */}
        <path d="M34 30 C50 26 64 24 76 25" strokeWidth="2.5" strokeDasharray="6 5" />
        {/* Courbes du terrain en bas */}
        <path d="M20 58 C36 56 52 62 62 78" strokeWidth="2.5" />
        <path d="M24 68 C38 67 50 74 56 86" strokeWidth="2.5" />
        {/* Traînée de boost */}
        <path d="M70 52 C78 56 80 64 74 72" strokeWidth="2.5" />
        <path d="M73 46 C83 50 86 60 80 70" strokeWidth="2.5" />
        {/* Voiture, nez vers le haut à gauche */}
        <g mask={`url(#${id}-wheels)`}>
          <path d="M28 56 L33 49 L45 46 L52 39 L62 36 L70 40 L74 46 L68 53 L36 64 Z" strokeWidth="3" fill="currentColor" fillOpacity="0.12" />
          <path d="M47 46 L58 43 L60 38" strokeWidth="2.5" />
        </g>
        <circle cx="40" cy="60" r="5.5" strokeWidth="3" />
        <circle cx="62" cy="52" r="5.5" strokeWidth="3" />
      </g>
      {/* Ballon */}
      <circle cx="25" cy="25" r="12" strokeWidth="5" />
      <path d="M28 20 A6 6 0 1 0 28 30" strokeWidth="3" />
    </>
  );
}

/** Anneau ouvert façon hextech et grand « L » qui déborde à gauche. */
function LeagueOfLegends({ id }: { id: string }) {
  return (
    <>
      <defs>
        {/* Le « L » passe devant les anneaux */}
        <mask id={`${id}-l`} maskUnits="userSpaceOnUse">
          <rect width="100" height="100" fill="#fff" />
          <path d="M20 14 L40 14 L40 66 L76 66 L66 84 L20 84 Z" fill="#000" stroke="#000" strokeWidth="8" strokeLinejoin="round" />
        </mask>
      </defs>
      <g mask={`url(#${id}-l)`}>
        {/* Anneau extérieur, ouvert en bas à gauche */}
        <path d="M50 10 A40 40 0 1 1 21.7 78.3" strokeWidth="5" />
        {/* Anneau intérieur plus fin */}
        <path d="M50 20 A30 30 0 1 1 28.8 71.2" strokeWidth="2.5" />
        {/* Ornements hextech sur l'anneau */}
        <path d="M86 50 L94 50 M50 86 L50 94 M76 24 L82 18" strokeWidth="3" />
      </g>
      {/* « L » */}
      <path d="M20 14 L40 14 L40 66 L76 66 L66 84 L20 84 Z" strokeWidth="5" fill="currentColor" fillOpacity="0.12" />
      <path d="M28 20 L28 78" strokeWidth="2.5" />
    </>
  );
}
