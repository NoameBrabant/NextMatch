import "server-only";
import { cached } from "./cache";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fetchJson, HttpError } from "./http";
import type { F1Data, F1Result, F1Session, F1SessionType, MatchStatus, SourceResult, Team } from "./types";

/**
 * Source F1 : Jolpica (api.jolpi.ca/ergast), successeur gratuit d'Ergast, sans clé.
 *  - calendrier de la saison avec l'horaire de toutes les séances
 *  - classements des courses, qualifications et sprints
 *  - pilotes et écuries (via les classements du championnat)
 * Limites Jolpica : 4 requêtes / seconde, 500 / heure. Un chargement complet fait ~16 requêtes,
 * puis les classements sont relus toutes les 30 minutes, requêtes espacées de 300 ms.
 *
 * Complément : OpenF1 (api.openf1.org, sans clé pour l'historique) sert
 *  - au calendrier de la saison suivante tant que Jolpica ne l'a pas encore
 *  - aux photos des pilotes et couleurs des écuries (facultatif)
 * Les essais libres n'ont pas de classement dans Jolpica : ils apparaissent
 * dans le calendrier, sans résultats.
 */
const JOLPICA = "https://api.jolpi.ca/ergast/f1";
const OPENF1 = "https://api.openf1.org/v1";
const RESULTS_TTL = 30 * 60 * 1000;
const CALENDAR_TTL = 6 * 60 * 60 * 1000;
const LEAGUE = "F1";
const LEAGUE_NAME = "Formule 1";

/** Durée approximative de chaque séance, pour savoir si elle est en cours. */
const DURATION_MIN: Record<F1SessionType, number> = {
  fp1: 60,
  fp2: 60,
  fp3: 60,
  sprintQualifying: 45,
  sprint: 60,
  qualifying: 60,
  race: 120,
};

const SESSION_NAMES: Record<F1SessionType, string> = {
  fp1: "Essais libres 1",
  fp2: "Essais libres 2",
  fp3: "Essais libres 3",
  sprintQualifying: "Qualifications sprint",
  sprint: "Sprint",
  qualifying: "Qualifications",
  race: "Course",
};

// --- Requêtes Jolpica, une à la fois -----------------------------------------
let jolpicaQueue: Promise<unknown> = Promise.resolve();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Fiabilité Jolpica (protégé par Cloudflare, qui peut répondre 403 ou 429) :
 *  - chaque réponse réussie est gardée sur disque, et resservie si l'API refuse
 *    ou ne répond pas (y compris après un redémarrage de l'app) ;
 *  - après un 403 ou un 429, on arrête d'interroger Jolpica pendant 10 minutes ;
 *  - l'app s'identifie avec un User-Agent explicite.
 */
const DISK_DIR = process.env.NEXTMATCH_CACHE_DIR || path.join(os.tmpdir(), "nextmatch-cache");
const BLOCK_MS = 10 * 60 * 1000;
const USER_AGENT = "NextMatch/0.1 (calendrier sportif personnel)";
let jolpicaBlockedUntil = 0;

const diskFile = (key: string) => path.join(DISK_DIR, `jolpica-${key.replace(/[^a-z0-9]+/gi, "_")}.json`);

async function diskRead<T>(key: string): Promise<T | null> {
  try {
    return JSON.parse(await fs.readFile(diskFile(key), "utf8")) as T;
  } catch {
    return null;
  }
}

async function diskWrite(key: string, data: unknown): Promise<void> {
  try {
    await fs.mkdir(DISK_DIR, { recursive: true });
    await fs.writeFile(diskFile(key), JSON.stringify(data));
  } catch (err) {
    console.error(err);
  }
}

function jolpica<T>(apiPath: string): Promise<T> {
  const run = jolpicaQueue.then(async () => {
    if (Date.now() < jolpicaBlockedUntil) {
      const saved = await diskRead<T>(apiPath);
      if (saved) return saved;
      throw new Error("Jolpica F1 : en pause après un refus de l'API");
    }
    try {
      const json = await fetchJson<T>(`${JOLPICA}/${apiPath}`, {
        label: "Jolpica F1",
        headers: { "User-Agent": USER_AGENT },
      });
      await diskWrite(apiPath, json);
      await sleep(300); // reste sous 4 requêtes / seconde
      return json;
    } catch (err) {
      if (err instanceof HttpError && (err.status === 403 || err.status === 429)) {
        jolpicaBlockedUntil = Date.now() + BLOCK_MS;
        console.error(`Jolpica F1 : HTTP ${err.status}, pause de 10 minutes (copie locale utilisée)`);
      } else console.error(err);
      const saved = await diskRead<T>(apiPath);
      if (saved) return saved;
      throw err;
    }
  });
  jolpicaQueue = run.catch(() => undefined);
  return run;
}

interface JDate {
  date: string;
  time?: string;
}
interface JRace extends JDate {
  season: string;
  round: string;
  raceName: string;
  Circuit: { circuitName: string; Location: { locality: string; country: string } };
  FirstPractice?: JDate;
  SecondPractice?: JDate;
  ThirdPractice?: JDate;
  Qualifying?: JDate;
  Sprint?: JDate;
  SprintQualifying?: JDate;
  SprintShootout?: JDate;
}
interface JDriver {
  driverId: string;
  code?: string;
  givenName: string;
  familyName: string;
  permanentNumber?: string;
}
interface JConstructor {
  constructorId: string;
  name: string;
}
interface JResultRow {
  position: string;
  positionText?: string;
  points?: string;
  status?: string;
  Time?: { time: string };
  Q1?: string;
  Q2?: string;
  Q3?: string;
  Driver: JDriver;
  Constructor: JConstructor;
}
interface JResultRace extends JRace {
  Results?: JResultRow[];
  QualifyingResults?: JResultRow[];
  SprintResults?: JResultRow[];
}
interface MRData<T> {
  MRData: { total: string; limit: string; offset: string } & T;
}

/** Récupère toutes les pages d'une liste de résultats (100 lignes max par page). */
async function allResultPages(season: string, kind: "results" | "qualifying" | "sprint"): Promise<JResultRace[]> {
  const races = new Map<string, JResultRace>();
  for (let offset = 0; ; offset += 100) {
    const page = await jolpica<MRData<{ RaceTable: { Races: JResultRace[] } }>>(
      `${season}/${kind}.json?limit=100&offset=${offset}`,
    );
    for (const r of page.MRData.RaceTable.Races) {
      // Une course peut être coupée entre deux pages : on fusionne les lignes
      const prev = races.get(r.round);
      if (!prev) races.set(r.round, r);
      else {
        prev.Results = [...(prev.Results ?? []), ...(r.Results ?? [])];
        prev.QualifyingResults = [...(prev.QualifyingResults ?? []), ...(r.QualifyingResults ?? [])];
        prev.SprintResults = [...(prev.SprintResults ?? []), ...(r.SprintResults ?? [])];
      }
    }
    if (offset + 100 >= Number(page.MRData.total)) break;
  }
  return [...races.values()];
}

// --- Pilotes et écuries ---------------------------------------------------------
function driverTeam(d: JDriver): Team {
  return {
    id: `f1-driver-${d.driverId}`,
    sport: "f1",
    kind: "driver",
    name: `${d.givenName} ${d.familyName}`,
    shortName: d.code ?? d.familyName.slice(0, 3).toUpperCase(),
    logo: null,
    league: LEAGUE,
    number: d.permanentNumber ? Number(d.permanentNumber) : null,
  };
}

/**
 * Logos des écuries : images du site officiel formula1.com (media.formula1.com),
 * nommées {année}/{slug}/{année}{slug}logo[white|black].webp.
 * Seul le slug diffère parfois de l'identifiant Jolpica.
 */
const LOGO_SLUGS: Record<string, string> = {
  red_bull: "redbullracing",
  rb: "racingbulls",
  haas: "haasf1team",
  aston_martin: "astonmartin",
  sauber: "kicksauber",
};
/** Dernière saison dont les logos ont été vérifiés */
const LOGO_SEASON = 2026;

export function constructorLogos(constructorId: string, season?: string) {
  const slug = LOGO_SLUGS[constructorId] ?? constructorId.replace(/_/g, "");
  const year = Math.min(Number(season) || LOGO_SEASON, LOGO_SEASON);
  const url = (variant: string) =>
    `https://media.formula1.com/image/upload/c_fit,h_128/q_auto/v1740000001/common/f1/${year}/${slug}/${year}${slug}${variant}.webp`;
  return { logo: url("logo"), logoWhite: url("logowhite"), logoBlack: url("logoblack") };
}

function constructorTeam(c: JConstructor, season?: string): Team {
  return {
    id: `f1-team-${c.constructorId}`,
    sport: "f1",
    kind: "constructor",
    name: c.name,
    shortName: c.name,
    ...constructorLogos(c.constructorId, season),
    league: LEAGUE,
  };
}

/** Traduit le statut d'arrivée Jolpica ("Retired", "+1 Lap"...). */
function statusFr(status: string): string {
  const laps = status.match(/^\+(\d+) Laps?$/);
  if (laps) return `+${laps[1]} tour${laps[1] === "1" ? "" : "s"}`;
  const map: Record<string, string> = {
    Retired: "Abandon",
    Accident: "Abandon (accident)",
    Collision: "Abandon (accrochage)",
    Disqualified: "Disqualifié",
    "Did not start": "Non partant",
    Withdrew: "Forfait",
    Lapped: "Pris un tour",
  };
  return map[status] ?? status;
}

function toResult(row: JResultRow, type: F1SessionType, drivers: Map<string, Team>, teams: Map<string, Team>): F1Result {
  const driver = drivers.get(`f1-driver-${row.Driver.driverId}`) ?? driverTeam(row.Driver);
  const team = teams.get(`f1-team-${row.Constructor.constructorId}`) ?? constructorTeam(row.Constructor);
  const position = Number(row.position);
  let time: string | null;
  if (type === "qualifying") time = row.Q3 || row.Q2 || row.Q1 || null;
  else if (row.Time?.time) time = row.Time.time; // vainqueur : temps total, suivants : "+12.345"
  else time = row.status && row.status !== "Finished" ? statusFr(row.status) : null;
  return {
    position: Number.isFinite(position) ? position : null,
    driver,
    constructor: team,
    time,
    points: row.points != null ? Number(row.points) : null,
  };
}

// --- Calendrier -----------------------------------------------------------------
function iso(d: JDate | undefined): string | null {
  if (!d?.date) return null;
  return new Date(`${d.date}T${d.time ?? "00:00:00Z"}`).toISOString();
}

function statusOf(start: string, type: F1SessionType, hasResults: boolean, now: number): MatchStatus {
  const t = Date.parse(start);
  if (hasResults) return "finished";
  if (now < t) return "upcoming";
  if (now < t + DURATION_MIN[type] * 60_000) return "live";
  return "finished";
}

interface RawSession {
  season: string;
  round: number;
  grandPrix: string;
  circuit: string;
  location: string;
  country: string;
  type: F1SessionType;
  startTime: string;
}

function sessionsFromJolpica(races: JRace[]): RawSession[] {
  const out: RawSession[] = [];
  for (const r of races) {
    const base = {
      season: r.season,
      round: Number(r.round),
      grandPrix: r.raceName,
      circuit: r.Circuit.circuitName,
      location: r.Circuit.Location.locality,
      country: r.Circuit.Location.country,
    };
    const slots: [F1SessionType, JDate | undefined][] = [
      ["fp1", r.FirstPractice],
      ["fp2", r.SecondPractice],
      ["fp3", r.ThirdPractice],
      ["sprintQualifying", r.SprintQualifying ?? r.SprintShootout],
      ["sprint", r.Sprint],
      ["qualifying", r.Qualifying],
      ["race", r],
    ];
    for (const [type, d] of slots) {
      const startTime = iso(d);
      if (startTime) out.push({ ...base, type, startTime });
    }
  }
  return out;
}

interface OMeeting {
  meeting_key: number;
  meeting_name: string;
  location: string;
  country_name: string;
  circuit_short_name: string;
  is_cancelled?: boolean;
}
interface OSession {
  meeting_key: number;
  session_name: string;
  date_start: string;
  is_cancelled?: boolean;
}

const OPENF1_TYPES: Record<string, F1SessionType> = {
  "Practice 1": "fp1",
  "Practice 2": "fp2",
  "Practice 3": "fp3",
  "Sprint Qualifying": "sprintQualifying",
  "Sprint Shootout": "sprintQualifying",
  Sprint: "sprint",
  Qualifying: "qualifying",
  Race: "race",
};

/** Calendrier d'une saison via OpenF1 (utilisé quand Jolpica ne l'a pas encore). */
async function sessionsFromOpenF1(year: number): Promise<RawSession[]> {
  const opts = { label: "OpenF1", retries: 1 };
  const meetings = await fetchJson<OMeeting[]>(`${OPENF1}/meetings?year=${year}`, opts);
  const sessions = await fetchJson<OSession[]>(`${OPENF1}/sessions?year=${year}`, opts);
  const gps = meetings
    .filter((m) => !m.is_cancelled && !/testing/i.test(m.meeting_name))
    .sort((a, b) => a.meeting_key - b.meeting_key);
  const rounds = new Map<number, number>();
  const firstDate = (key: number) =>
    sessions.filter((s) => s.meeting_key === key).reduce((min, s) => (s.date_start < min ? s.date_start : min), "9999");
  gps.sort((a, b) => firstDate(a.meeting_key).localeCompare(firstDate(b.meeting_key)));
  gps.forEach((m, i) => rounds.set(m.meeting_key, i + 1));

  const out: RawSession[] = [];
  for (const s of sessions) {
    const type = OPENF1_TYPES[s.session_name];
    const m = gps.find((g) => g.meeting_key === s.meeting_key);
    if (!type || !m || s.is_cancelled) continue;
    out.push({
      season: String(year),
      round: rounds.get(m.meeting_key)!,
      grandPrix: m.meeting_name,
      circuit: m.circuit_short_name,
      location: m.location,
      country: m.country_name,
      type,
      startTime: new Date(s.date_start).toISOString(),
    });
  }
  return out;
}

async function nextSeasonSessions(year: number): Promise<RawSession[]> {
  const j = await jolpica<MRData<{ RaceTable: { Races: JRace[] } }>>(`${year}.json`);
  const races = j.MRData.RaceTable.Races;
  if (races.length) return sessionsFromJolpica(races);
  return sessionsFromOpenF1(year);
}

// --- Photos des pilotes et couleurs des écuries (OpenF1, facultatif) ----------
interface ODriver {
  name_acronym: string;
  team_name: string | null;
  team_colour: string | null;
  headshot_url: string | null;
}

/**
 * OpenF1 bloque tout accès anonyme pendant une séance en direct (HTTP 401) :
 * on garde la dernière réponse réussie sur disque et on la resert dans ce cas.
 */
async function loadOpenF1Drivers(): Promise<ODriver[]> {
  try {
    const list = await fetchJson<ODriver[]>(`${OPENF1}/drivers?session_key=latest`, { label: "OpenF1", retries: 1 });
    if (list.length) await diskWrite("openf1-drivers", list);
    return list;
  } catch (err) {
    const saved = await diskRead<ODriver[]>("openf1-drivers");
    if (saved) return saved;
    throw err;
  }
}

/** Couleurs des écuries si OpenF1 est indisponible (identifiants Jolpica). */
const F1_TEAM_COLORS: Record<string, string> = {
  mercedes: "#27F4D2",
  ferrari: "#E8002D",
  red_bull: "#3671C6",
  mclaren: "#FF8000",
  rb: "#6692FF",
  alpine: "#0093CC",
  haas: "#B6BABD",
  audi: "#F50537",
  williams: "#64C4FF",
  aston_martin: "#229971",
  cadillac: "#C8A75A",
  sauber: "#52E252",
};

/**
 * Photo d'un pilote, depuis formula1.com (indépendant d'OpenF1) :
 * common/f1/{année}/{écurie}/{code}/{année}{écurie}{code}right.webp, recadrée sur le visage.
 * Le code est formé des 3 premières lettres du prénom et du nom + "01" (ex. lannor01).
 * Si l'image n'existe pas, formula1.com renvoie une silhouette par défaut.
 */
function driverHeadshot(d: JDriver, constructorId: string, season: string): string {
  const letters = (x: string) =>
    x
      .normalize("NFD")
      .replace(/[^a-zA-Z]/g, "")
      .toLowerCase()
      .slice(0, 3);
  const code = `${letters(d.givenName)}${letters(d.familyName)}01`;
  const slug = LOGO_SLUGS[constructorId] ?? constructorId.replace(/_/g, "");
  const year = Math.min(Number(season) || LOGO_SEASON, LOGO_SEASON);
  return (
    `https://media.formula1.com/image/upload/c_thumb,g_face,w_256,h_256/q_auto/` +
    `d_common:f1:${year}:fallback:driver:${year}fallbackdriverright.webp/v1740000001/` +
    `common/f1/${year}/${slug}/${code}/${year}${slug}${code}right.webp`
  );
}

// --- Assemblage -------------------------------------------------------------------
interface StandingsJson {
  StandingsTable: {
    season: string;
    StandingsLists: {
      DriverStandings?: { position?: string; points: string; Driver: JDriver; Constructors: JConstructor[] }[];
      ConstructorStandings?: { position?: string; points: string; Constructor: JConstructor }[];
    }[];
  };
}

interface Base {
  season: string;
  raw: RawSession[];
  drivers: Map<string, Team>;
  teams: Map<string, Team>;
  driverStandings: F1Data["driverStandings"];
  constructorStandings: F1Data["constructorStandings"];
}

/** Calendrier, pilotes, écuries et classements : 3 à 5 requêtes, rapide. */
async function loadBase(): Promise<Base> {
  const now = Date.now();
  const cal = await jolpica<MRData<{ RaceTable: { season: string; Races: JRace[] } }>>("current.json");
  const season = cal.MRData.RaceTable.season;
  const ds = await jolpica<MRData<StandingsJson>>(`${season}/driverStandings.json?limit=100`);
  const cs = await jolpica<MRData<StandingsJson>>(`${season}/constructorStandings.json?limit=100`);

  const drivers = new Map<string, Team>();
  const teams = new Map<string, Team>();
  const dsList = ds.MRData.StandingsTable.StandingsLists[0]?.DriverStandings ?? [];
  const csList = cs.MRData.StandingsTable.StandingsLists[0]?.ConstructorStandings ?? [];
  for (const c of csList) {
    const t = constructorTeam(c.Constructor, season);
    t.color = F1_TEAM_COLORS[c.Constructor.constructorId] ?? null;
    teams.set(t.id, t);
  }
  for (const d of dsList) {
    const t = driverTeam(d.Driver);
    const last = d.Constructors.at(-1);
    if (last) {
      t.teamId = `f1-team-${last.constructorId}`;
      t.logo = driverHeadshot(d.Driver, last.constructorId, season);
      t.color = F1_TEAM_COLORS[last.constructorId] ?? null;
      if (!teams.has(t.teamId)) teams.set(t.teamId, constructorTeam(last, season));
    }
    drivers.set(t.id, t);
  }

  // Photos et couleurs : bonus, on ignore les erreurs
  try {
    const od = await cached("f1:openf1-drivers", CALENDAR_TTL, loadOpenF1Drivers);
    for (const d of drivers.values()) {
      const o = od.find((x) => x.name_acronym === d.shortName);
      if (!o) continue;
      if (!d.logo) d.logo = o.headshot_url;
      if (o.team_colour) d.color = `#${o.team_colour}`;
      const team = d.teamId ? teams.get(d.teamId) : undefined;
      if (team && o.team_colour) team.color = `#${o.team_colour}`;
    }
  } catch (err) {
    console.error(err);
  }

  let raw = sessionsFromJolpica(cal.MRData.RaceTable.Races);
  // Saison finie (ou dernière course dans moins de 7 jours) : on ajoute la suivante
  const lastStart = raw.reduce((max, s) => (s.startTime > max ? s.startTime : max), "");
  if (!lastStart || Date.parse(lastStart) < now + 7 * 24 * 3600_000) {
    try {
      const next = Number(season) + 1;
      raw = raw.concat(await cached(`f1:calendar:${next}`, CALENDAR_TTL, () => nextSeasonSessions(next)));
    } catch (err) {
      console.error(err);
    }
  }

  return {
    season,
    raw,
    drivers,
    teams,
    driverStandings: dsList.map((d, i) => ({
      position: Number(d.position ?? i + 1),
      team: drivers.get(`f1-driver-${d.Driver.driverId}`)!,
      points: Number(d.points),
    })),
    constructorStandings: csList.map((c, i) => ({
      position: Number(c.position ?? i + 1),
      team: teams.get(`f1-team-${c.Constructor.constructorId}`)!,
      points: Number(c.points),
    })),
  };
}

interface SeasonResults {
  race: JResultRace[];
  qualifying: JResultRace[];
  sprint: JResultRace[];
}

/** Classements de toutes les séances de la saison : ~13 requêtes. */
async function loadResults(season: string): Promise<SeasonResults> {
  return {
    race: await allResultPages(season, "results"),
    qualifying: await allResultPages(season, "qualifying"),
    sprint: await allResultPages(season, "sprint"),
  };
}

function assemble(base: Base, results: SeasonResults | null, now: number): F1Data {
  const byRound = (list: JResultRace[] | undefined) => new Map((list ?? []).map((r) => [Number(r.round), r]));
  const raceRes = byRound(results?.race);
  const qualiRes = byRound(results?.qualifying);
  const sprintRes = byRound(results?.sprint);
  const rowsFor = (s: RawSession): JResultRow[] | null => {
    if (s.season !== base.season) return null;
    if (s.type === "race") return raceRes.get(s.round)?.Results ?? null;
    if (s.type === "qualifying") return qualiRes.get(s.round)?.QualifyingResults ?? null;
    if (s.type === "sprint") return sprintRes.get(s.round)?.SprintResults ?? null;
    return null;
  };

  const allParticipants = [...base.drivers.keys(), ...base.teams.keys()];
  const sessions: F1Session[] = base.raw.map((s) => {
    const rows = rowsFor(s);
    const res = rows?.length
      ? rows
          .map((r) => toResult(r, s.type, base.drivers, base.teams))
          .sort((a, b) => (a.position ?? 99) - (b.position ?? 99))
      : null;
    // Sans résultats (séance à venir, essais libres, saison suivante) : toute la grille actuelle
    const participants = res ? [...new Set(res.flatMap((r) => [r.driver.id, r.constructor.id]))] : allParticipants;
    return {
      id: `f1-${s.season}-${s.round}-${s.type}`,
      sport: "f1",
      league: LEAGUE,
      leagueName: LEAGUE_NAME,
      season: s.season,
      round: s.round,
      grandPrix: s.grandPrix,
      circuit: s.circuit,
      location: s.location,
      country: s.country,
      type: s.type,
      name: SESSION_NAMES[s.type],
      startTime: s.startTime,
      status: statusOf(s.startTime, s.type, !!res, now),
      results: res,
      participants,
    };
  });
  sessions.sort((a, b) => a.startTime.localeCompare(b.startTime));

  const sortByName = (a: Team, b: Team) => a.name.localeCompare(b.name, "fr");
  return {
    season: base.season,
    sessions,
    drivers: [...base.drivers.values()].sort(sortByName),
    constructors: [...base.teams.values()].sort(sortByName),
    driverStandings: base.driverStandings,
    constructorStandings: base.constructorStandings,
  };
}

export const EMPTY_F1: F1Data = {
  season: "",
  sessions: [],
  drivers: [],
  constructors: [],
  driverStandings: [],
  constructorStandings: [],
};

/** Temps max d'attente des classements avant de répondre (ils arrivent au rafraîchissement suivant). */
const RESULTS_WAIT_MS = 3000;
let lastResults: SeasonResults | null = null;

export async function getF1Data(): Promise<SourceResult<F1Data>> {
  let base: Base;
  try {
    base = await cached("f1:base", RESULTS_TTL, loadBase);
  } catch (err) {
    console.error(err);
    return { data: EMPTY_F1, error: "Données F1 indisponibles pour le moment" };
  }

  // Les classements demandent ~13 requêtes : au premier lancement on n'attend
  // pas qu'ils soient tous chargés, ils s'ajoutent au rafraîchissement suivant.
  const pending = cached(`f1:results:${base.season}`, RESULTS_TTL, () => loadResults(base.season)).then(
    (r) => (lastResults = r),
  );
  pending.catch((err) => console.error(err));
  const results = await Promise.race([
    pending.catch(() => lastResults),
    new Promise<SeasonResults | null>((r) => setTimeout(() => r(lastResults), RESULTS_WAIT_MS)),
  ]);

  return { data: assemble(base, results, Date.now()), error: null };
}
