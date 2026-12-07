import "server-only";

/**
 * Petit utilitaire fetch pour les sources de données :
 * - délai maximum par requête (une API qui ne répond pas ne bloque pas l'app)
 * - nouvel essai automatique sur erreur réseau, 429 (trop de requêtes) et 5xx
 * - respect du délai demandé par l'API (Retry-After / X-RequestCounter-Reset)
 */

export class HttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

interface FetchJsonOptions {
  headers?: Record<string, string>;
  /** Méthode HTTP (défaut GET) et corps de la requête */
  method?: "GET" | "POST";
  body?: string | URLSearchParams;
  /** Délai max d'une tentative, en ms (défaut 10 s) */
  timeoutMs?: number;
  /** Nombre de nouvels essais après la première tentative (défaut 2) */
  retries?: number;
  /** Attente maximale acceptée avant un nouvel essai, en ms (défaut 15 s) */
  maxWaitMs?: number;
  /** Nom de la source, pour les messages d'erreur */
  label: string;
  /** Appelé avec les en-têtes de chaque réponse (ex : compteurs de limite de requêtes) */
  onHeaders?: (headers: Headers) => void;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Délai demandé par l'API avant de réessayer, en ms. */
function retryDelay(res: Response, attempt: number): number {
  const header = res.headers.get("retry-after") ?? res.headers.get("x-requestcounter-reset");
  const seconds = header ? Number(header) : NaN;
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000 + 250;
  return 1000 * 2 ** attempt; // 1 s, 2 s, 4 s...
}

function retriable(status: number): boolean {
  return status === 429 || status >= 500;
}

export async function fetchJson<T>(url: string, opts: FetchJsonOptions): Promise<T> {
  const { headers, method = "GET", body: reqBody, timeoutMs = 10_000, retries = 2, maxWaitMs = 15_000, label, onHeaders } = opts;

  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, {
        method,
        body: reqBody,
        headers: { Accept: "application/json", ...headers },
        cache: "no-store",
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      // Erreur réseau ou délai dépassé
      if (attempt < retries) {
        await sleep(1000 * 2 ** attempt);
        continue;
      }
      const reason = err instanceof Error && err.name === "TimeoutError" ? "délai dépassé" : "réseau injoignable";
      throw new Error(`${label} : ${reason}`, { cause: err });
    }

    onHeaders?.(res.headers);
    if (res.ok) return (await res.json()) as T;

    const body = await res.text().catch(() => "");
    if (retriable(res.status) && attempt < retries) {
      const wait = retryDelay(res, attempt);
      if (wait <= maxWaitMs) {
        await sleep(wait);
        continue;
      }
    }
    throw new HttpError(`${label} : HTTP ${res.status}`, res.status, body);
  }
}
