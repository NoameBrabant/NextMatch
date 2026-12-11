import { connection } from "next/server";

/**
 * Relais des logos d'équipes, pour que la page puisse lire leurs pixels
 * (couleur dominante) sans blocage CORS. Seuls les hôtes connus sont acceptés.
 */
const ALLOWED_HOSTS = new Set(["crests.football-data.org", "static.lolesports.com", "am-a.akamaihd.net", "media.formula1.com", "liquipedia.net", "a.espncdn.com"]);
const MAX_BYTES = 2 * 1024 * 1024;

export async function GET(request: Request) {
  await connection();
  const target = new URL(request.url).searchParams.get("u");
  let url: URL;
  try {
    url = new URL(target ?? "");
  } catch {
    return new Response("Adresse invalide", { status: 400 });
  }
  if (url.protocol !== "https:" || !ALLOWED_HOSTS.has(url.hostname)) {
    return new Response("Hôte non autorisé", { status: 403 });
  }
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      redirect: "error",
      // Liquipedia refuse les clients sans User-Agent explicite
      headers: { "User-Agent": "NextMatch/0.1 (calendrier sportif personnel)" },
    });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.startsWith("image/")) return new Response("Logo indisponible", { status: 502 });
    const body = await res.arrayBuffer();
    if (body.byteLength > MAX_BYTES) return new Response("Logo trop lourd", { status: 502 });
    return new Response(body, {
      headers: {
        "content-type": type,
        "cache-control": "public, max-age=604800, immutable",
        "x-content-type-options": "nosniff",
        "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'",
      },
    });
  } catch {
    return new Response("Logo indisponible", { status: 502 });
  }
}
