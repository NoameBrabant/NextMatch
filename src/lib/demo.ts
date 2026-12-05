import type { Match, Team } from "./types";

/**
 * Données fictives pour tester l'interface sans clé d'API (DEMO_MODE=1).
 */
const T = (sport: "foot" | "lol", league: string, code: string, name: string): Team => ({
  id: `${sport}-demo-${code}`,
  sport,
  name,
  shortName: code,
  logo: null,
  league,
});

const TEAMS: Record<string, Team[]> = {
  PL: [T("foot", "PL", "ARS", "Arsenal"), T("foot", "PL", "LIV", "Liverpool"), T("foot", "PL", "MCI", "Manchester City"), T("foot", "PL", "CHE", "Chelsea")],
  PD: [T("foot", "PD", "RMA", "Real Madrid"), T("foot", "PD", "FCB", "FC Barcelone"), T("foot", "PD", "ATM", "Atlético Madrid")],
  SA: [T("foot", "SA", "INT", "Inter"), T("foot", "SA", "MIL", "AC Milan"), T("foot", "SA", "NAP", "Naples")],
  BL1: [T("foot", "BL1", "FCB", "Bayern Munich"), T("foot", "BL1", "BVB", "Dortmund"), T("foot", "BL1", "B04", "Leverkusen")],
  FL1: [T("foot", "FL1", "PSG", "Paris SG"), T("foot", "FL1", "OM", "Marseille"), T("foot", "FL1", "OL", "Lyon"), T("foot", "FL1", "LOSC", "Lille")],
  LEC: [T("lol", "LEC", "G2", "G2 Esports"), T("lol", "LEC", "FNC", "Fnatic"), T("lol", "LEC", "KC", "Karmine Corp"), T("lol", "LEC", "VIT", "Team Vitality")],
  LCK: [T("lol", "LCK", "T1", "T1"), T("lol", "LCK", "GEN", "Gen.G"), T("lol", "LCK", "HLE", "Hanwha Life Esports")],
  LPL: [T("lol", "LPL", "BLG", "Bilibili Gaming"), T("lol", "LPL", "JDG", "JD Gaming"), T("lol", "LPL", "TES", "Top Esports")],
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
