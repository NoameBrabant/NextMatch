/** Point d'interrogation affiché à la place du logo d'une équipe qui n'en a pas. */
export function UnknownLogo({ size = 32 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 100 110"
      width={size}
      height={size}
      // Marine le jour, abricot la nuit : l'abricot ressort mal sur le papier clair
      className="shrink-0 text-ink dark:text-accent"
      style={{ width: size, height: size }}
      fill="currentColor"
      aria-hidden
    >
      <g transform="translate(50 55) skewX(-8) translate(-50 -55)">
        <path d="M27 31L39 15H65L78 28V45L59 59V67H42V50L61 36V33L57 30H48L44 34V41H27Z" />
        <path d="M50 73L61 84L50 95L39 84Z" />
      </g>
    </svg>
  );
}
