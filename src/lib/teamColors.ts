/**
 * Couleurs des équipes (hex), pour les fondus de l'interface.
 *  - Foot : champ `clubColors` de football-data.org (ex. "Red / White"),
 *    traduit avec une table couleur → hex, corrigé pour les grands clubs.
 *  - LoL : table fixe des équipes LEC, LCK et LPL (par code d'équipe).
 * Couleur inconnue : null.
 */
export interface TeamColors {
  color: string | null;
  colorSecondary: string | null;
}

const NONE: TeamColors = { color: null, colorSecondary: null };

/** Mots utilisés par football-data.org dans clubColors */
const COLOR_WORDS: Record<string, string> = {
  black: "#111111",
  blue: "#1E4FA3",
  brown: "#7A4A2A",
  claret: "#7A1E3A",
  crimson: "#B0102D",
  gold: "#C9A227",
  green: "#1E8C45",
  maroon: "#7A1F2B",
  "navy blue": "#14213D",
  navy: "#14213D",
  orange: "#F07D00",
  purple: "#5B2C83",
  red: "#D7141A",
  "royal blue": "#1D4ED8",
  "sky blue": "#6CABDD",
  violet: "#6A3D9A",
  white: "#FFFFFF",
  yellow: "#F7D117",
};

/** Couleurs officielles des clubs les plus suivis (id football-data.org) */
const FOOT_OVERRIDES: Record<number, [string, string]> = {
  57: ["#EF0107", "#FFFFFF"], // Arsenal
  61: ["#034694", "#FFFFFF"], // Chelsea
  64: ["#C8102E", "#00B2A9"], // Liverpool
  65: ["#6CABDD", "#1C2C5B"], // Manchester City
  66: ["#DA291C", "#FBE122"], // Manchester United
  73: ["#132257", "#FFFFFF"], // Tottenham
  78: ["#CB3524", "#272E61"], // Atlético de Madrid
  81: ["#A50044", "#004D98"], // FC Barcelone
  86: ["#FEBE10", "#00529F"], // Real Madrid
  98: ["#FB090B", "#000000"], // AC Milan
  100: ["#8E1F2F", "#F0BC42"], // AS Rome
  108: ["#010E80", "#000000"], // Inter
  109: ["#000000", "#FFFFFF"], // Juventus
  110: ["#87D8F7", "#FFFFFF"], // Lazio
  113: ["#12A0D7", "#FFFFFF"], // Naples
  4: ["#FDE100", "#000000"], // Dortmund
  5: ["#DC052D", "#0066B2"], // Bayern Munich
  3: ["#E32221", "#000000"], // Leverkusen
  721: ["#DD0741", "#FFFFFF"], // RB Leipzig
  516: ["#2FAEE0", "#FFFFFF"], // Marseille
  524: ["#004170", "#DA291C"], // Paris SG
  523: ["#DA0812", "#1B3F8B"], // Lyon
  521: ["#E01E13", "#1E2C5B"], // Lille
  546: ["#FFD100", "#E31E24"], // Lens
  548: ["#E51B22", "#FFFFFF"], // Monaco
  522: ["#C8102E", "#000000"], // Nice
  529: ["#E13327", "#000000"], // Rennes
  511: ["#5B2C83", "#FFFFFF"], // Toulouse
};

export function footballColors(teamId: number, clubColors: string | null | undefined): TeamColors {
  const override = FOOT_OVERRIDES[teamId];
  if (override) return { color: override[0], colorSecondary: override[1] };
  if (!clubColors) return NONE;
  const hex = clubColors
    .split("/")
    .map((w) => COLOR_WORDS[w.trim().toLowerCase()])
    .filter((c): c is string => !!c);
  if (!hex.length) return NONE;
  // Un fondu blanc ne se voit pas : on met le blanc en second si possible
  if (hex[0] === "#FFFFFF" && hex.length > 1) hex.push(hex.shift()!);
  return { color: hex[0], colorSecondary: hex[1] ?? null };
}

/** Équipes LoL (code lolesports) : [principale, secondaire] */
const LOL_COLORS: Record<string, [string, string]> = {
  // LEC
  G2: ["#F04E23", "#111111"],
  FNC: ["#FF5900", "#111111"],
  KC: ["#0B2A6F", "#00B7FF"],
  MKOI: ["#7B2CBF", "#00A1DE"],
  NAVI: ["#FFE600", "#111111"],
  VIT: ["#FFE600", "#111111"],
  GX: ["#E6007E", "#111111"],
  TH: ["#D4A017", "#111111"],
  SK: ["#111111", "#FFFFFF"],
  SHFT: ["#00C2A8", "#111111"],
  // LCK
  T1: ["#E2012D", "#111111"],
  GEN: ["#AA8A00", "#111111"],
  HLE: ["#F37321", "#111111"],
  DK: ["#1E9AB0", "#111111"],
  KT: ["#E2012D", "#111111"],
  KRX: ["#0055A4", "#E31837"],
  BFX: ["#F5C400", "#111111"],
  BRO: ["#1B5E20", "#FFFFFF"],
  NS: ["#DE2027", "#111111"],
  DNS: ["#00A3E0", "#111111"],
  // LPL
  BLG: ["#00A1D6", "#FFFFFF"],
  TES: ["#E3622A", "#111111"],
  JDG: ["#C8102E", "#111111"],
  AL: ["#E4002B", "#111111"],
  WBG: ["#E6162D", "#111111"],
  IG: ["#111111", "#FFFFFF"],
  LNG: ["#0057B8", "#FFFFFF"],
  NIP: ["#111111", "#FFFFFF"],
  WE: ["#C8102E", "#111111"],
  EDG: ["#111111", "#FFFFFF"],
  OMG: ["#D7141A", "#111111"],
  UP: ["#7B2CBF", "#111111"],
  TT: ["#F5A623", "#111111"],
  LGD: ["#1E4FA3", "#FFFFFF"],
};

export function lolColors(code: string): TeamColors {
  const c = LOL_COLORS[code];
  return c ? { color: c[0], colorSecondary: c[1] } : NONE;
}
