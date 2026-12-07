// Lance l'app de bureau depuis le code source (utilisé par « Lancer NextMatch.bat ») :
// installe les dépendances si besoin, reconstruit le serveur seulement si le code a changé,
// puis ouvre Electron, qui affiche la fenêtre de choix de version.
import { execSync, spawn } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";

const root = process.cwd();
const server = join(root, ".next", "standalone", "server.js");
const run = (cmd) => execSync(cmd, { stdio: "inherit", cwd: root });

/** Date de modification la plus récente d'un fichier ou d'un dossier (récursif) */
function newest(path) {
  if (!existsSync(path)) return 0;
  const st = statSync(path);
  if (!st.isDirectory()) return st.mtimeMs;
  return Math.max(st.mtimeMs, ...readdirSync(path).map((f) => newest(join(path, f))));
}

if (!existsSync(join(root, "node_modules"))) {
  console.log("Première installation des dépendances (1 à 3 minutes)…");
  run("npm install");
}

const sources = ["src", "public", "next.config.ts", "package.json"].map((p) => newest(join(root, p)));
if (!existsSync(server) || Math.max(...sources) > statSync(server).mtimeMs) {
  console.log("Construction de l'application (environ une minute)…");
  run("npm run build:app");
}

const electron = (await import("electron")).default;
// ELECTRON_RUN_AS_NODE doit être absent : même vide, Electron démarre en simple Node et se ferme aussitôt
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

/**
 * PID des NextMatch déjà ouverts : la version installée (NextMatch.exe) ou une version
 * lancée depuis ce dossier (electron.exe de node_modules). Ils partagent le même verrou
 * « une seule instance » : tant qu'ils tournent, la nouvelle version se fermerait aussitôt
 * et c'est l'ancienne fenêtre qui s'afficherait.
 */
function runningPids() {
  const electronDir = join(root, "node_modules", "electron").toLowerCase();
  try {
    const out = execSync(
      `powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \\"Name='NextMatch.exe' OR Name='electron.exe'\\" | ForEach-Object { [string]$_.ProcessId + '|' + $_.ExecutablePath }"`,
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    );
    return out
      .split(/\r?\n/)
      .map((line) => line.trim().split("|"))
      .filter(([pid, exe]) => pid && exe)
      .filter(([, exe]) => exe.toLowerCase().endsWith("nextmatch.exe") || exe.toLowerCase().startsWith(electronDir))
      .map(([pid]) => Number(pid));
  } catch {
    return [];
  }
}

const isPortFree = (port) =>
  new Promise((resolve) => {
    const srv = createServer();
    srv.once("error", () => resolve(false));
    srv.once("listening", () => srv.close(() => resolve(true)));
    srv.listen(port, "127.0.0.1");
  });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Ferme proprement les NextMatch déjà ouverts (de force s'ils ne répondent pas) */
async function closeRunning() {
  if (runningPids().length === 0) return;
  console.log("Fermeture de la version de NextMatch déjà ouverte…");
  // Les versions récentes se ferment d'elles-mêmes à la réception de --remplacer
  spawn(electron, [".", "--remplacer"], { cwd: root, stdio: "ignore", env });
  for (let i = 0; i < 16 && runningPids().length > 0; i++) await wait(500);
  const left = runningPids();
  if (left.length > 0) {
    // Ancienne version (installée) qui ne connaît pas --remplacer
    try {
      execSync(`taskkill /F /T ${left.map((p) => `/PID ${p}`).join(" ")}`, { stdio: "ignore" });
    } catch {
      // processus déjà fermés entre-temps
    }
  }
  // Le port fixe doit être libéré, sinon la nouvelle version prendrait un autre port
  // (et perdrait les équipes suivies, stockées par adresse)
  for (let i = 0; i < 20 && !((await isPortFree(47821)) && (await isPortFree(47851))); i++) await wait(250);
}

await closeRunning();

// Electron est lancé détaché : cette fenêtre de console peut se fermer
spawn(electron, ["."], { cwd: root, detached: true, stdio: "ignore", env }).unref();
