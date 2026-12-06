import { constructorLogos } from "./f1";
import type { F1Data, F1Result, F1Session, F1SessionType, Match, Team } from "./types";

/**
 * Données fictives pour tester l'interface sans clé d'API (DEMO_MODE=1).
 */
const T = (sport: "foot" | "lol", league: string, code: string, name: string, color?: string): Team => ({
  id: `${sport}-demo-${code}`,
  sport,
  name,
  shortName: code,
  logo: null,
  league,
  color: color ?? null,
});

const TEAMS: Record<string, Team[]> = {
  PL: [T("foot", "PL", "ARS", "Arsenal", "#EF0107"), T("foot", "PL", "LIV", "Liverpool", "#C8102E"), T("foot", "PL", "MCI", "Manchester City", "#6CABDD"), T("foot", "PL", "CHE", "Chelsea", "#034694")],
  PD: [T("foot", "PD", "RMA", "Real Madrid", "#FEBE10"), T("foot", "PD", "FCB", "FC Barcelone", "#A50044"), T("foot", "PD", "ATM", "Atlético Madrid", "#CB3524")],
  SA: [T("foot", "SA", "INT", "Inter", "#0068A8"), T("foot", "SA", "MIL", "AC Milan", "#FB090B"), T("foot", "SA", "NAP", "Naples", "#12A0D7")],
  BL1: [T("foot", "BL1", "BAY", "Bayern Munich", "#DC052D"), T("foot", "BL1", "BVB", "Dortmund", "#FDE100"), T("foot", "BL1", "B04", "Leverkusen", "#E32221")],
  FL1: [T("foot", "FL1", "PSG", "Paris SG", "#004170"), T("foot", "FL1", "OM", "Marseille", "#2FAEE0"), T("foot", "FL1", "OL", "Lyon", "#1D428A"), T("foot", "FL1", "LOSC", "Lille", "#E01E13")],
  LEC: [T("lol", "LEC", "G2", "G2 Esports", "#E3242B"), T("lol", "LEC", "FNC", "Fnatic", "#FF5900"), T("lol", "LEC", "KC", "Karmine Corp", "#2E7BF6"), T("lol", "LEC", "VIT", "Team Vitality", "#FFE500")],
  LCK: [T("lol", "LCK", "T1", "T1", "#E2012D"), T("lol", "LCK", "GEN", "Gen.G", "#AA8A00"), T("lol", "LCK", "HLE", "Hanwha Life Esports", "#F37321")],
  LPL: [T("lol", "LPL", "BLG", "Bilibili Gaming", "#00A1D6"), T("lol", "LPL", "JDG", "JD Gaming", "#C8102E"), T("lol", "LPL", "TES", "Top Esports", "#FF6A13")],
};

const NAMES: Record<string, string> = {
  PL: "Premier League", PD: "LaLiga", SA: "Serie A", BL1: "Bundesliga", FL1: "Ligue 1",
  LEC: "LEC", LCK: "LCK", LPL: "LPL",
};

export function demoMatches(): Match[] {
  const now = Date.now();
  const hour = 3600_000;
  const out: Match[] = [];
  let n = 0;
  for (const [league, teams] of Object.entries(TEAMS)) {
    const sport = teams[0].sport;
    for (let i = 0; i < teams.length; i++) {
      for (let j = i + 1; j < teams.length; j++) {
        n++;
        // Répartit les matchs entre -14 jours et +14 jours
        const offset = ((n * 37) % 56) - 28;
        const start = new Date(now + offset * 12 * hour + (n % 3) * hour);
        start.setMinutes(0, 0, 0);
        const finished = start.getTime() + 2 * hour < now;
        const live = !finished && start.getTime() < now;
        const bestOf = sport === "lol" ? (n % 2 ? 3 : 5) : null;
        const sh = finished ? (sport === "lol" ? Math.ceil((bestOf ?? 3) / 2) : n % 4) : live ? 1 : null;
        const sa = finished ? (sport === "lol" ? n % 2 : (n * 7) % 3) : live ? 0 : null;
        out.push({
          id: `demo-${n}`,
          sport,
          league,
          leagueName: NAMES[league],
          round: sport === "foot" ? `Journée ${10 + (n % 8)}` : `Semaine ${1 + (n % 4)}`,
          startTime: start.toISOString(),
          status: finished ? "finished" : live ? "live" : "upcoming",
          bestOf,
          home: { team: teams[i], score: sh, winner: finished && (sh ?? 0) > (sa ?? 0) },
          away: { team: teams[j], score: sa, winner: finished && (sa ?? 0) > (sh ?? 0) },
        });
      }
    }
  }
  // Un match qui commence bientôt, pour tester les alertes
  const soon = out.find((m) => m.status === "upcoming");
  if (soon) soon.startTime = new Date(now + 16 * 60_000).toISOString();
  return out;
}

// --- Formule 1 (démo) ------------------------------------------------------------
const F1_TEAMS: Team[] = [
  ["mercedes", "Mercedes", "#27F4D2"],
  ["red_bull", "Red Bull", "#3671C6"],
  ["mclaren", "McLaren", "#FF8000"],
  ["ferrari", "Ferrari", "#E8002D"],
  ["alpine", "Alpine", "#0093CC"],
].map(([id, name, color]) => ({
  id: `f1-team-demo-${id}`,
  sport: "f1",
  kind: "constructor",
  name,
  shortName: name,
  ...constructorLogos(id),
  league: "F1",
  color,
}));

const F1_DRIVERS: Team[] = [
  ["ANT", "Kimi Antonelli", 12, 0],
  ["RUS", "George Russell", 63, 0],
  ["VER", "Max Verstappen", 1, 1],
  ["HAD", "Isack Hadjar", 6, 1],
  ["NOR", "Lando Norris", 4, 2],
  ["PIA", "Oscar Piastri", 81, 2],
  ["LEC", "Charles Leclerc", 16, 3],
  ["HAM", "Lewis Hamilton", 44, 3],
  ["GAS", "Pierre Gasly", 10, 4],
  ["COL", "Franco Colapinto", 43, 4],
].map(([code, name, number, team]) => ({
  id: `f1-driver-demo-${String(code).toLowerCase()}`,
  sport: "f1",
  kind: "driver",
  name: String(name),
  shortName: String(code),
  logo: null,
  league: "F1",
  number: Number(number),
  teamId: F1_TEAMS[Number(team)].id,
  color: F1_TEAMS[Number(team)].color,
}));

const F1_GPS = ["Grand Prix de Démo-Ville", "Grand Prix de Test-sur-Mer", "Grand Prix d'Exemple"];
const F1_POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const F1_NAMES: Record<F1SessionType, string> = {
  fp1: "Essais libres 1",
  fp2: "Essais libres 2",
  fp3: "Essais libres 3",
  sprintQualifying: "Qualifications sprint",
  sprint: "Sprint",
  qualifying: "Qualifications",
  race: "Course",
};

export function demoF1(): F1Data {
  const now = Date.now();
  const hour = 3600_000;
  const day = 24 * hour;
  const participants = [...F1_DRIVERS, ...F1_TEAMS].map((t) => t.id);
  const sessions: F1Session[] = [];
  // 3 week-ends : il y a 7 jours, en cours (course demain), dans 14 jours
  [-8, -1, 13].forEach((offsetDays, gp) => {
    const weekend: [F1SessionType, number][] = [
      ["fp1", 0],
      ["fp2", 4],
      ["fp3", 24],
      ["qualifying", 28],
      ["race", 49],
    ];
    for (const [type, h] of weekend) {
      const start = new Date(now + offsetDays * day + h * hour);
      start.setMinutes(0, 0, 0);
      const t = start.getTime();
      const status = t + 2 * hour < now ? "finished" : t < now ? "live" : "upcoming";
      let results: F1Result[] | null = null;
      if (status === "finished" && (type === "race" || type === "qualifying")) {
        const order = [...F1_DRIVERS].sort((a, b) => ((a.number! * (gp + 3)) % 17) - ((b.number! * (gp + 3)) % 17));
        results = order.map((d, i) => ({
          position: i + 1,
          driver: d,
          constructor: F1_TEAMS.find((c) => c.id === d.teamId)!,
          time: type === "qualifying" ? `1:2${i}.${100 + i * 37}` : i === 0 ? "1:32:10.512" : `+${(i * 3.4).toFixed(3)}`,
          points: type === "race" ? F1_POINTS[i] : null,
        }));
      }
      sessions.push({
        id: `f1-demo-${gp}-${type}`,
        sport: "f1",
        league: "F1",
        leagueName: "Formule 1",
        season: String(new Date(now).getFullYear()),
        round: gp + 1,
        grandPrix: F1_GPS[gp],
        circuit: "Circuit de démo",
        location: "Démo-Ville",
        country: "France",
        type,
        name: F1_NAMES[type],
        startTime: start.toISOString(),
        status,
        results,
        participants,
      });
    }
  });
  const standings = (teams: Team[]) =>
    teams.map((team, i) => ({ position: i + 1, team, points: Math.max(0, 300 - i * 31) }));
  return {
    season: String(new Date(now).getFullYear()),
    sessions,
    drivers: F1_DRIVERS,
    constructors: F1_TEAMS,
    driverStandings: standings(F1_DRIVERS),
    constructorStandings: standings(F1_TEAMS),
  };
}
