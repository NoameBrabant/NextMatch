import "server-only";
import { driverPortrait, f1TeamLogo, footCrest, lolEmblem, rlBadge } from "./demoArt";
import type { F1Data, F1Result, F1Session, F1SessionType, Match, MatchStatus, StandingRow, Team } from "./types";

// Mode démo : données fictives générées autour de la date du jour, sans aucun appel d'API.
// Activé par NEXTMATCH_DEMO=1 (bouton « Démo » de la fenêtre de lancement).

export const isDemo = () => process.env.NEXTMATCH_DEMO === "1";

/** Équipes suivies d'office au premier lancement de la démo */
export const DEMO_FOLLOWED = ["foot-demo-1", "foot-demo-5", "lol-demo-1", "rl-demo-1", "f1-demo-d1", "f1-demo-c2"];

const HOUR = 3600_000;
const DAY = 24 * HOUR;

function team(sport: "foot" | "lol" | "rl", n: number, name: string, short: string, league: string, color: string): Team {
  return { id: `${sport}-demo-${n}`, sport, name, shortName: short, logo: null, league, color, colorSecondary: null };
}

/** Écussons (foot) : couleur d'accent et motif */
const CRESTS: Record<number, [string, "stripes" | "half" | "band" | "chevron"]> = {
  1: ["#f4ece0", "stripes"],
  2: ["#f4ece0", "band"],
  3: ["#f4d35e", "chevron"],
  4: ["#1d3557", "half"],
  5: ["#f4ece0", "chevron"],
  6: ["#0f2a4a", "stripes"],
  7: ["#c9a227", "band"],
  8: ["#f4ece0", "half"],
};
const EMBLEMS: Record<number, "star" | "wolf" | "wave" | "aurora"> = { 1: "star", 2: "wolf", 3: "wave", 4: "aurora" };

/** Ajoute les logos dessinés aux équipes fictives */
function withLogo(t: Team, n: number): Team {
  const color = t.color ?? "#888888";
  const logo =
    t.sport === "foot"
      ? footCrest(t.shortName, color, CRESTS[n][0], CRESTS[n][1])
      : t.sport === "rl"
        ? rlBadge(color, t.shortName)
        : lolEmblem(color, EMBLEMS[n]);
  return { ...t, logo };
}

const FOOT: Team[] = [
  team("foot", 1, "Olympique Lumière", "OLU", "FL1", "#db8a74"),
  team("foot", 2, "Racing Atlantique", "RAT", "FL1", "#3a6ea5"),
  team("foot", 3, "AS Montagne", "ASM", "FL1", "#3d6a4c"),
  team("foot", 4, "FC Riviera", "FCR", "FL1", "#c9a227"),
  team("foot", 5, "Northbridge United", "NBU", "PL", "#a8392f"),
  team("foot", 6, "Harbour City", "HAR", "PL", "#5b8fd6"),
  team("foot", 7, "Kingsmoor Rovers", "KMR", "PL", "#444054"),
  team("foot", 8, "Westvale Athletic", "WVA", "PL", "#7a9e3a"),
].map((t, i) => withLogo(t, i + 1));

const LOL: Team[] = [
  team("lol", 1, "Nova Esports", "NOV", "LEC", "#8e5bd6"),
  { ...team("lol", 2, "Iron Wolves", "IRW", "LEC", "#6b6b6b"), colorSecondary: "#d9822b" },
  team("lol", 3, "Crimson Tide Gaming", "CTG", "LEC", "#c0392b"),
  team("lol", 4, "Aurora Five", "AUR", "LEC", "#2bb3a3"),
].map((t, i) => withLogo(t, i + 1));

const RL: Team[] = [
  team("rl", 1, "Boost Brigade", "BB", "RL-EU", "#2b7bd6"),
  team("rl", 2, "Aerial Kings", "AK", "RL-EU", "#d9822b"),
  team("rl", 3, "Demo Squad", "DS", "RL-EU", "#3d6a4c"),
  team("rl", 4, "Flip Reset", "FR", "RL-EU", "#a8392f"),
].map((t, i) => withLogo(t, i + 1));

const LEAGUE_NAMES: Record<string, string> = { FL1: "Ligue 1", PL: "Premier League", LEC: "LEC", "RL-EU": "RLCS Europe" };

/** Pseudo-aléatoire stable : mêmes scores à chaque rafraîchissement */
function rand(seed: number) {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function status(start: number, durationMs: number, now: number): MatchStatus {
  if (now < start) return "upcoming";
  return now < start + durationMs ? "live" : "finished";
}

function makeMatches(teams: Team[], sport: "foot" | "lol" | "rl", today: number, now: number): Match[] {
  const matches: Match[] = [];
  const byLeague = new Map<string, Team[]>();
  for (const t of teams) byLeague.set(t.league, [...(byLeague.get(t.league) ?? []), t]);

  // Une journée tous les 3 jours, de -9 à +18 jours ; chaque équipe joue une fois par journée
  for (let d = -9, round = 1; d <= 18; d += 3, round++) {
    for (const [league, list] of byLeague) {
      const rot = round % (list.length - 1);
      const order = [list[0], ...list.slice(1).slice(rot), ...list.slice(1).slice(0, rot)];
      for (let i = 0; i < order.length / 2; i++) {
        const home = order[i];
        const away = order[order.length - 1 - i];
        const hour = sport === "foot" ? 17 + i * 3 : sport === "rl" ? 16 + i * 2 : 18 + i * 2;
        const start = today + d * DAY + hour * HOUR;
        const st = status(start, sport === "foot" ? 2 * HOUR : 3 * HOUR, now);
        const seed = round * 100 + i + league.length;
        let hs: number | null = null;
        let as: number | null = null;
        if (st !== "upcoming") {
          if (sport === "foot") {
            hs = Math.floor(rand(seed) * 4);
            as = Math.floor(rand(seed + 1) * 3);
          } else {
            // Esport : premier à 2 manches (LoL, BO3) ou à 3 (Rocket League, BO5)
            const win = sport === "rl" ? 3 : 2;
            hs = rand(seed) > 0.5 ? win : Math.floor(rand(seed + 2) * win);
            as = hs === win ? Math.floor(rand(seed + 1) * win) : win;
          }
        }
        const done = st === "finished";
        matches.push({
          id: `${sport}-demo-m${round}-${league}-${i}`,
          sport,
          league,
          leagueName: LEAGUE_NAMES[league] ?? league,
          round: sport === "foot" ? `Journée ${round}` : `Semaine ${round}`,
          startTime: new Date(start).toISOString(),
          status: st,
          home: { team: home, score: hs, winner: done && hs !== null && as !== null && hs > as },
          away: { team: away, score: as, winner: done && hs !== null && as !== null && as > hs },
          bestOf: sport === "lol" ? 3 : sport === "rl" ? 5 : null,
        });
      }
    }
  }
  // Un match de foot en direct maintenant, pour montrer l'affichage « live »
  if (sport === "foot") matches.push({
    id: "foot-demo-live",
    sport: "foot",
    league: "FL1",
    leagueName: "Ligue 1",
    round: "Match en retard",
    startTime: new Date(now - 35 * 60_000).toISOString(),
    status: "live",
    home: { team: teams[0], score: 1, winner: false },
    away: { team: teams[3], score: 0, winner: false },
    bestOf: null,
  });
  return matches;
}

// --- Formule 1 ---------------------------------------------------------------
const CONSTRUCTORS: Team[] = [
  { id: "f1-demo-c1", sport: "f1", kind: "constructor", name: "Velocità Racing", shortName: "Velocità", logo: f1TeamLogo("#e8002d", "VR"), league: "F1", color: "#e8002d" },
  { id: "f1-demo-c2", sport: "f1", kind: "constructor", name: "Silverline F1 Team", shortName: "Silverline", logo: f1TeamLogo("#27f4d2", "SL"), league: "F1", color: "#27f4d2" },
  { id: "f1-demo-c3", sport: "f1", kind: "constructor", name: "Bleu Horizon", shortName: "Horizon", logo: f1TeamLogo("#0093cc", "BH"), league: "F1", color: "#0093cc" },
];

type Look = Parameters<typeof driverPortrait>[2];

function driver(n: number, name: string, short: string, num: number, c: Team, look: Look): Team {
  const logo = driverPortrait(c.color ?? "#888888", num, look);
  return { id: `f1-demo-d${n}`, sport: "f1", kind: "driver", name, shortName: short, logo, league: "F1", number: num, teamId: c.id, color: c.color };
}

const DRIVERS: Team[] = [
  driver(1, "Léo Marchetti", "MAR", 7, CONSTRUCTORS[0], { skin: 0, hair: 0, style: "quiff" }),
  driver(2, "Sam Holloway", "HOL", 22, CONSTRUCTORS[0], { skin: 4, hair: 2, style: "side" }),
  driver(3, "Jonas Weber", "WEB", 11, CONSTRUCTORS[1], { skin: 0, hair: 1, style: "short", beard: true }),
  driver(4, "Kai Tanaka", "TAN", 3, CONSTRUCTORS[1], { skin: 1, hair: 3, style: "buzz" }),
  driver(5, "Hugo Delaunay", "DEL", 18, CONSTRUCTORS[2], { skin: 2, hair: 4, style: "long" }),
  driver(6, "Mateo Ruiz", "RUI", 40, CONSTRUCTORS[2], { skin: 3, hair: 3, style: "curly" }),
];

const constructorOf = (d: Team) => CONSTRUCTORS.find((c) => c.id === d.teamId)!;

const SESSIONS: { type: F1SessionType; name: string; dayOffset: number; hour: number; duration: number }[] = [
  { type: "fp1", name: "Essais libres 1", dayOffset: 0, hour: 12, duration: HOUR },
  { type: "fp2", name: "Essais libres 2", dayOffset: 0, hour: 16, duration: HOUR },
  { type: "fp3", name: "Essais libres 3", dayOffset: 1, hour: 11, duration: HOUR },
  { type: "qualifying", name: "Qualifications", dayOffset: 1, hour: 15, duration: HOUR },
  { type: "race", name: "Course", dayOffset: 2, hour: 14, duration: 2 * HOUR },
];

const GPS = [
  { grandPrix: "Grand Prix de Valmont", circuit: "Circuit de Valmont", location: "Valmont", country: "France", weekOffset: -1 },
  { grandPrix: "Grand Prix de Port Aurelia", circuit: "Aurelia Street Circuit", location: "Port Aurelia", country: "Italie", weekOffset: 0 },
  { grandPrix: "Grand Prix de Norrhavn", circuit: "Norrhavn Ring", location: "Norrhavn", country: "Danemark", weekOffset: 2 },
];

const RACE_POINTS = [25, 18, 15, 12, 10, 8];

function makeF1(today: number, now: number): F1Data {
  // Vendredi du week-end en cours (ou du prochain) : début du week-end de course
  const weekday = new Date(today).getDay();
  const friday = today + (weekday >= 5 || weekday === 0 ? -((weekday + 2) % 7) : 5 - weekday) * DAY;
  const sessions: F1Session[] = [];
  const points = new Map<string, number>();

  GPS.forEach((gp, gi) => {
    const round = gi + 20;
    for (const s of SESSIONS) {
      const start = friday + gp.weekOffset * 7 * DAY + s.dayOffset * DAY + s.hour * HOUR;
      const st = status(start, s.duration, now);
      let results: F1Result[] | null = null;
      if (st === "finished" && (s.type === "qualifying" || s.type === "race")) {
        const order = [...DRIVERS].sort((a, b) => rand(round * 10 + DRIVERS.indexOf(a) + s.hour) - rand(round * 10 + DRIVERS.indexOf(b) + s.hour));
        results = order.map((d, i) => {
          const pts = s.type === "race" ? RACE_POINTS[i] : null;
          if (pts) {
            points.set(d.id, (points.get(d.id) ?? 0) + pts);
            const c = constructorOf(d);
            points.set(c.id, (points.get(c.id) ?? 0) + pts);
          }
          const time =
            s.type === "race" ? (i === 0 ? "1:32:14.507" : `+${(i * 4.213).toFixed(3)}`) : `1:${(18 + i * 0.137).toFixed(3)}`;
          return { position: i + 1, driver: d, constructor: constructorOf(d), time, points: pts };
        });
      }
      sessions.push({
        id: `f1-demo-${round}-${s.type}`,
        sport: "f1",
        league: "F1",
        leagueName: "Formule 1",
        season: String(new Date(today).getFullYear()),
        round,
        grandPrix: gp.grandPrix,
        circuit: gp.circuit,
        location: gp.location,
        country: gp.country,
        type: s.type,
        name: s.name,
        startTime: new Date(start).toISOString(),
        status: st,
        results,
        participants: [...DRIVERS, ...CONSTRUCTORS].map((t) => t.id),
      });
    }
  });

  const standings = (list: Team[]) =>
    [...list]
      .map((t, i) => ({ team: t, points: 200 - i * 23 + (points.get(t.id) ?? 0) }))
      .sort((a, b) => b.points - a.points)
      .map((s, i) => ({ ...s, position: i + 1 }));

  return {
    season: String(new Date(today).getFullYear()),
    sessions,
    drivers: DRIVERS,
    constructors: CONSTRUCTORS,
    driverStandings: standings(DRIVERS),
    constructorStandings: standings(CONSTRUCTORS),
  };
}

export function demoData(): { matches: Match[]; f1: F1Data } {
  const now = Date.now();
  const d = new Date(now);
  const today = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const matches = [
    ...makeMatches(FOOT, "foot", today, now),
    ...makeMatches(LOL, "lol", today, now),
    ...makeMatches(RL, "rl", today, now),
  ].sort((a, b) => a.startTime.localeCompare(b.startTime));
  return { matches, f1: makeF1(today, now) };
}

/** Classement fictif, calculé sur les matchs de foot terminés de la démo */
export function demoStandings(league: string): StandingRow[] {
  const rows = new Map<string, StandingRow>(
    FOOT.filter((t) => t.league === league).map((team) => [team.id, { position: 0, team, played: 0, won: 0, drawn: 0, lost: 0, goalDiff: 0, points: 0 }]),
  );
  for (const m of demoData().matches) {
    if (m.league !== league || m.status !== "finished") continue;
    for (const [side, other] of [[m.home, m.away], [m.away, m.home]]) {
      const row = rows.get(side.team.id);
      if (!row) continue;
      const diff = (side.score ?? 0) - (other.score ?? 0);
      row.played++;
      row.goalDiff += diff;
      if (diff > 0) row.won++;
      else if (diff < 0) row.lost++;
      else row.drawn++;
      row.points += diff > 0 ? 3 : diff === 0 ? 1 : 0;
    }
  }
  return [...rows.values()]
    .sort((a, b) => b.points - a.points || b.goalDiff - a.goalDiff)
    .map((r, i, all) => ({ ...r, position: i + 1, zone: i === 0 ? "ucl" : i === 1 ? "uel" : i === all.length - 1 ? "relegation" : null }));
}
