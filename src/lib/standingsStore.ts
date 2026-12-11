import "server-only";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { cached } from "./cache";
import type { StandingRow } from "./types";

/**
 * Classements gardés sur disque : après un redémarrage de l'app, on ne redemande
 * un classement à l'API que s'il a plus de 15 minutes. Si l'API échoue, la
 * dernière copie connue est resservie, quel que soit son âge.
 */
const MAX_AGE = 15 * 60 * 1000;
/** La mémoire évite seulement de relire le disque à chaque clic et les requêtes en double */
const MEMORY_TTL = 60 * 1000;
const DIR = process.env.NEXTMATCH_CACHE_DIR || path.join(os.tmpdir(), "nextmatch-cache");

interface Saved {
  savedAt: number;
  rows: StandingRow[];
}

// v2 : avec les places qualificatives
const fileOf = (code: string) => path.join(DIR, `standings-v2-${code}.json`);

async function read(code: string): Promise<Saved | null> {
  try {
    return JSON.parse(await fs.readFile(fileOf(code), "utf8")) as Saved;
  } catch {
    return null;
  }
}

async function write(code: string, rows: StandingRow[]): Promise<void> {
  try {
    await fs.mkdir(DIR, { recursive: true });
    await fs.writeFile(fileOf(code), JSON.stringify({ savedAt: Date.now(), rows } satisfies Saved));
  } catch (err) {
    console.error(err);
  }
}

export function savedStandings(code: string, load: () => Promise<StandingRow[]>): Promise<StandingRow[]> {
  return cached(`standings:${code}`, MEMORY_TTL, async () => {
    const saved = await read(code);
    if (saved && Date.now() - saved.savedAt < MAX_AGE) return saved.rows;
    try {
      const rows = await load();
      await write(code, rows);
      return rows;
    } catch (err) {
      if (!saved) throw err;
      console.error(err);
      return saved.rows;
    }
  });
}
