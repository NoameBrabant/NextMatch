import "server-only";

// Visuels de la démo : logos et portraits fictifs dessinés en SVG, servis en data URI
// (aucun fichier ni appel réseau). Les dessins sont déterministes : même équipe, même image.

const uri = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg.replace(/\s+/g, " ").trim())}`;

/** Éclaircit (+) ou assombrit (-) une couleur hex d'un facteur entre -1 et 1. */
function shade(hex: string, f: number): string {
  const h = hex.replace("#", "");
  const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  const out = c.map((v) => Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f)));
  return "#" + out.map((v) => v.toString(16).padStart(2, "0")).join("");
}

const text = (s: string, y: number, size: number, fill: string, extra = "") =>
  `<text x="64" y="${y}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="${size}" fill="${fill}" ${extra}>${s}</text>`;

// --- Football : écussons -------------------------------------------------------
type CrestStyle = "stripes" | "half" | "band" | "chevron";

export function footCrest(short: string, color: string, accent: string, style: CrestStyle): string {
  const shield = "M64 6 L114 20 V62 C114 94 92 112 64 124 C36 112 14 94 14 62 V20 Z";
  const motifs: Record<CrestStyle, string> = {
    stripes: [34, 54, 74, 94].map((x) => `<rect x="${x}" y="0" width="10" height="128" fill="${accent}"/>`).join(""),
    half: `<rect x="64" y="0" width="64" height="128" fill="${accent}"/>`,
    band: `<path d="M0 40 L128 96 V118 L0 62 Z" fill="${accent}"/>`,
    chevron: `<path d="M14 30 L64 62 L114 30 V50 L64 82 L14 50 Z" fill="${accent}"/>`,
  };
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
    <defs><clipPath id="s"><path d="${shield}"/></clipPath></defs>
    <path d="${shield}" fill="${color}"/>
    <g clip-path="url(#s)">${motifs[style]}<rect x="0" y="0" width="128" height="34" fill="${shade(color, -0.35)}"/></g>
    <path d="${shield}" fill="none" stroke="${shade(color, -0.55)}" stroke-width="5"/>
    <circle cx="64" cy="20" r="6" fill="#f4d35e"/>
    <rect x="26" y="66" width="76" height="28" rx="6" fill="${shade(color, -0.5)}" opacity=".85"/>
    ${text(short, 88, 22, "#fff", 'letter-spacing="1"')}
  </svg>`);
}

// --- LoL : emblèmes ---------------------------------------------------------------
type LolEmblem = "star" | "wolf" | "wave" | "aurora";

export function lolEmblem(color: string, emblem: LolEmblem): string {
  const light = shade(color, 0.45);
  const shapes: Record<LolEmblem, string> = {
    star: `<path d="M64 18 L75 50 L108 52 L82 72 L91 106 L64 86 L37 106 L46 72 L20 52 L53 50 Z" fill="${light}"/>
      <circle cx="64" cy="64" r="10" fill="#fff"/>`,
    wolf: `<path d="M28 30 L48 52 L64 44 L80 52 L100 30 L96 74 L64 108 L32 74 Z" fill="${light}"/>
      <path d="M48 70 L58 74 L52 80 Z M80 70 L70 74 L76 80 Z" fill="${shade(color, -0.6)}"/>`,
    wave: `<path d="M18 74 C34 40 52 40 64 64 C76 88 94 88 110 54 V104 H18 Z" fill="${light}"/>
      <path d="M18 52 C34 22 52 22 64 44 C76 66 94 66 110 34" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>`,
    aurora: [0, 1, 2, 3, 4]
      .map((i) => `<rect x="${26 + i * 16}" y="${30 + Math.abs(2 - i) * 12}" width="10" height="${68 - Math.abs(2 - i) * 24}" rx="5" fill="${i === 2 ? "#fff" : light}"/>`)
      .join(""),
  };
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
    <path d="M64 4 L116 34 V94 L64 124 L12 94 V34 Z" fill="${shade(color, -0.45)}"/>
    <path d="M64 12 L109 38 V90 L64 116 L19 90 V38 Z" fill="${color}"/>
    ${shapes[emblem]}
  </svg>`);
}

// --- Rocket League : blasons ------------------------------------------------------
/** Bouclier à pans coupés, traînée de boost en diagonale et initiales */
export function rlBadge(color: string, initials: string): string {
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
    <path d="M24 8 H104 L120 24 V84 L64 122 L8 84 V24 Z" fill="${shade(color, -0.5)}"/>
    <path d="M28 16 H100 L112 28 V80 L64 112 L16 80 V28 Z" fill="${color}"/>
    <path d="M16 70 L70 16 H86 L16 86 Z M30 92 L106 16 H112 V24 L42 100 Z" fill="${shade(color, 0.4)}" opacity=".55"/>
    ${text(initials, 64, 40, "#fff", 'font-style="italic"')}
  </svg>`);
}

// --- F1 : écuries ----------------------------------------------------------------
export function f1TeamLogo(color: string, initials: string): string {
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
    <rect x="6" y="6" width="116" height="116" rx="28" fill="#15131c"/>
    <path d="M14 88 L60 40 H114 L68 88 Z" fill="${color}"/>
    <path d="M44 100 L70 74 H114 L88 100 Z" fill="${shade(color, -0.35)}"/>
    ${text(initials, 70, 34, "#fff", 'font-style="italic"')}
  </svg>`);
}

// --- F1 : portraits de pilotes ---------------------------------------------------------
const SKINS = ["#f1c7a5", "#e0ac84", "#c68a62", "#9c6644", "#f6d5bc", "#7a4a2f"];
const HAIRS = ["#2b1d14", "#5a3a22", "#c8a165", "#111111", "#8a4b2a", "#3b2c24"];
type HairStyle = "short" | "quiff" | "buzz" | "curly" | "side" | "long";

export function driverPortrait(color: string, number: number, look: { skin: number; hair: number; style: HairStyle; beard?: boolean }): string {
  const skin = SKINS[look.skin % SKINS.length];
  const hair = HAIRS[look.hair % HAIRS.length];
  const hairShapes: Record<HairStyle, string> = {
    short: `<path d="M38 52 C38 28 90 28 90 52 C86 40 42 40 38 52 Z" fill="${hair}"/>`,
    quiff: `<path d="M38 54 C36 26 70 18 92 36 C96 42 92 50 90 54 C84 40 50 36 38 54 Z" fill="${hair}"/>`,
    buzz: `<path d="M39 52 C40 32 88 32 89 52 C84 44 44 44 39 52 Z" fill="${hair}" opacity=".7"/>`,
    curly: [0, 1, 2, 3, 4, 5].map((i) => `<circle cx="${40 + i * 9.6}" cy="${38 - Math.sin((i / 5) * Math.PI) * 8}" r="9" fill="${hair}"/>`).join(""),
    side: `<path d="M38 56 C34 30 76 22 92 42 L90 56 C80 42 60 38 38 56 Z" fill="${hair}"/><path d="M38 56 L40 44 L46 50 Z" fill="${hair}"/>`,
    long: `<path d="M36 80 C30 14 98 14 92 80 L86 80 C88 36 40 36 42 80 Z" fill="${hair}"/>`,
  };
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
    <rect width="128" height="128" fill="${shade(color, 0.7)}"/>
    <text x="104" y="40" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-style="italic" font-size="34" fill="${color}" opacity=".35">${number}</text>
    <path d="M18 128 C20 98 40 88 64 88 C88 88 108 98 110 128 Z" fill="${color}"/>
    <path d="M52 88 L64 104 L76 88 Z" fill="${shade(color, -0.4)}"/>
    <rect x="56" y="72" width="16" height="18" fill="${shade(skin, -0.12)}"/>
    <ellipse cx="64" cy="58" rx="25" ry="28" fill="${skin}"/>
    <ellipse cx="39" cy="60" rx="4" ry="7" fill="${shade(skin, -0.08)}"/>
    <ellipse cx="89" cy="60" rx="4" ry="7" fill="${shade(skin, -0.08)}"/>
    ${look.beard ? `<path d="M41 62 C42 88 86 88 87 62 C82 76 46 76 41 62 Z" fill="${hair}" opacity=".85"/>` : ""}
    <circle cx="55" cy="58" r="2.8" fill="#222"/>
    <circle cx="73" cy="58" r="2.8" fill="#222"/>
    <path d="M50 51 L59 50 M69 50 L78 51" stroke="${shade(hair, -0.2)}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M57 73 C61 76 67 76 71 73" fill="none" stroke="#8a4a3a" stroke-width="2.4" stroke-linecap="round"/>
    ${hairShapes[look.style]}
  </svg>`);
}
