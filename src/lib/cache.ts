/**
 * Petit cache mémoire côté serveur pour rester sous les limites des API
 * (football-data.org gratuit : 10 requêtes / minute).
 */
type Entry = { value: unknown; expires: number };

const store = new Map<string, Entry>();
const pending = new Map<string, Promise<unknown>>();

export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && hit.expires > now) return hit.value as T;

  const inFlight = pending.get(key);
  if (inFlight) return inFlight as Promise<T>;

  const promise = load()
    .then((value) => {
      store.set(key, { value, expires: Date.now() + ttlMs });
      return value;
    })
    .catch((err) => {
      // En cas d'erreur, on renvoie la dernière valeur connue si elle existe
      if (hit) return hit.value as T;
      throw err;
    })
    .finally(() => pending.delete(key));

  pending.set(key, promise);
  return promise;
}
