// Application de bureau NextMatch (Electron), façon Discord :
// - une fenêtre de lancement qui demande la version (complète ou démo) et la clé football-data.org
// - le serveur Next.js tourne en arrière-plan, invisible, tant que la fenêtre est ouverte
// - fermer la fenêtre quitte complètement l'app (serveur compris)
const { app, BrowserWindow, Tray, Menu, ipcMain, shell, nativeImage, Notification, nativeTheme } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const net = require("node:net");
const http = require("node:http");
const { spawn } = require("node:child_process");

const APP_ID = "com.noame.nextmatch";
const APP_NAME = "NextMatch";
// Port fixe : les équipes suivies sont stockées par adresse, il ne doit pas changer
const PREFERRED_PORT = 47821;
// Port à part pour la démo : son localStorage (équipes suivies) reste séparé du vrai
const DEMO_PORT = 47851;
const ASSETS = path.join(__dirname, "assets");
const ICON = path.join(ASSETS, "icon.png");

// Version du projet (fichier VERSION à la racine, affichée dans la fenêtre de lancement)
let APP_VERSION = "";
try {
  APP_VERSION = fs.readFileSync(path.join(__dirname, "..", "VERSION"), "utf8").trim();
} catch {
  // fichier absent : on n'affiche pas de version
}

// Couleurs de la fenêtre selon le thème (jour / nuit), accordées à la palette de l'app
const THEME_COLORS = {
  light: { background: "#c6c3c3", window: "#c6c3c3", symbol: "#2f243a" },
  dark: { background: "#0b0a0d", window: "#0b0a0d", symbol: "#bebbbb" },
};
const systemTheme = () => (nativeTheme.shouldUseDarkColors ? "dark" : "light");

// Dossier de données : %APPDATA%\NextMatch (clé, réglages, journaux, équipes suivies).
// Au premier lancement, on recopie l'ancien dossier (calendrier-sport) pour ne rien perdre.
const USER_DATA = path.join(app.getPath("appData"), "NextMatch");
const OLD_USER_DATA = path.join(app.getPath("appData"), "calendrier-sport");
if (!fs.existsSync(USER_DATA) && fs.existsSync(OLD_USER_DATA)) {
  try {
    fs.cpSync(OLD_USER_DATA, USER_DATA, { recursive: true });
  } catch (err) {
    console.error("Copie de l'ancien dossier de données impossible :", err);
  }
}
app.setPath("userData", USER_DATA);

const DEFAULT_CONFIG = {
  footballKey: "",
};

let config = { ...DEFAULT_CONFIG };
let serverProc = null;
let serverUrl = null;
let mainWindow = null;
let launcherWindow = null;
let tray = null;
let quitting = false;

// --- Configuration -----------------------------------------------------------
const configPath = () => path.join(app.getPath("userData"), "config.json");

function loadConfig() {
  try {
    return { ...DEFAULT_CONFIG, ...JSON.parse(fs.readFileSync(configPath(), "utf8")) };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

function saveConfig(next) {
  config = { ...config, ...next };
  fs.mkdirSync(path.dirname(configPath()), { recursive: true });
  fs.writeFileSync(configPath(), JSON.stringify(config, null, 2));
}

// --- Serveur Next.js ---------------------------------------------------------
function serverDir() {
  return app.isPackaged
    ? path.join(process.resourcesPath, "server")
    : path.join(__dirname, "..", ".next", "standalone");
}

function isPortFree(port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once("error", () => resolve(false));
    srv.once("listening", () => srv.close(() => resolve(true)));
    srv.listen(port, "127.0.0.1");
  });
}

async function pickPort(base = PREFERRED_PORT) {
  for (let p = base; p < base + 20; p++) {
    if (await isPortFree(p)) return p;
  }
  throw new Error("Aucun port libre trouvé");
}

function waitForServer(url, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on("error", () => {
        if (Date.now() > deadline) reject(new Error("Le serveur ne répond pas"));
        else setTimeout(attempt, 300);
      });
      req.setTimeout(2000, () => req.destroy());
    };
    attempt();
  });
}

function stopServer() {
  const proc = serverProc;
  serverProc = null;
  if (!proc || proc.exitCode !== null) return Promise.resolve();
  // On attend la vraie fin du processus pour récupérer le même port
  return new Promise((resolve) => {
    proc.once("exit", () => resolve());
    proc.kill();
    setTimeout(resolve, 3000);
  });
}

async function startServer({ demo = false } = {}) {
  await stopServer();
  const dir = serverDir();
  const entry = path.join(dir, "server.js");
  if (!fs.existsSync(entry)) {
    throw new Error(`Serveur introuvable (${entry}). Lance d'abord « npm run build:app ».`);
  }
  const port = await pickPort(demo ? DEMO_PORT : PREFERRED_PORT);
  const logFile = fs.createWriteStream(path.join(app.getPath("userData"), "server.log"), { flags: "w" });

  serverProc = spawn(process.execPath, [entry], {
    cwd: dir,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      NODE_ENV: "production",
      PORT: String(port),
      HOSTNAME: "127.0.0.1",
      FOOTBALL_DATA_API_KEY: config.footballKey || "",
      NEXTMATCH_DEMO: demo ? "1" : "",
    },
  });
  serverProc.stdout.pipe(logFile);
  serverProc.stderr.pipe(logFile);

  serverUrl = `http://127.0.0.1:${port}`;
  await waitForServer(serverUrl);
  return serverUrl;
}

// --- Fenêtres ----------------------------------------------------------------
function showLauncher() {
  if (launcherWindow) return launcherWindow.focus();
  launcherWindow = new BrowserWindow({
    width: 460,
    height: 600,
    resizable: false,
    maximizable: false,
    frame: false,
    backgroundColor: THEME_COLORS[systemTheme()].window,
    title: APP_NAME,
    icon: ICON,
    show: false,
    webPreferences: { preload: path.join(__dirname, "launcher-preload.js") },
  });
  launcherWindow.loadFile(path.join(__dirname, "launcher.html"));
  launcherWindow.once("ready-to-show", () => launcherWindow.show());
  launcherWindow.on("closed", () => {
    launcherWindow = null;
    // Fermé sans rien lancer : on quitte
    if (!mainWindow) app.quit();
  });
}

function createMainWindow(url) {
  if (mainWindow) {
    mainWindow.loadURL(url);
    return showMain();
  }
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: THEME_COLORS[systemTheme()].background,
    title: APP_NAME,
    icon: ICON,
    show: false,
    titleBarStyle: "hidden",
    titleBarOverlay: {
      color: THEME_COLORS[systemTheme()].background,
      symbolColor: THEME_COLORS[systemTheme()].symbol,
      height: 36,
    },
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      // Les alertes doivent continuer à tourner quand la fenêtre est cachée
      backgroundThrottling: false,
    },
  });
  mainWindow.loadURL(url);
  mainWindow.once("ready-to-show", () => mainWindow.show());

  // Liens externes : navigateur par défaut
  mainWindow.webContents.setWindowOpenHandler(({ url: target }) => {
    shell.openExternal(target);
    return { action: "deny" };
  });

  // Fermer la fenêtre quitte l'app : rien ne reste en arrière-plan
  mainWindow.on("closed", () => {
    mainWindow = null;
    if (!quitting) app.quit();
  });
}

function showMain() {
  if (!mainWindow) return showLauncher();
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function createTray() {
  const image = nativeImage.createFromPath(path.join(ASSETS, "tray.png"));
  tray = new Tray(image);
  tray.setToolTip(APP_NAME);
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: `Ouvrir ${APP_NAME}`, click: showMain },
      { label: "Changer de version…", click: showLauncher },
      { type: "separator" },
      {
        label: "Quitter",
        click: () => {
          quitting = true;
          app.quit();
        },
      },
    ]),
  );
  tray.on("click", showMain);
}

// --- Communication avec les pages ---------------------------------------------
ipcMain.handle("launcher:get-config", () => ({ ...config, version: APP_VERSION }));

// La démo ne touche pas à la configuration enregistrée
async function startDemo() {
  try {
    createMainWindow(await startServer({ demo: true }));
    launcherWindow?.destroy();
    launcherWindow = null;
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err.message || err) };
  }
}

ipcMain.handle("launcher:start", async (_e, choice) => {
  if (choice.demo) return startDemo();
  saveConfig({ footballKey: String(choice.footballKey || "").trim() });
  try {
    const url = await startServer();
    createMainWindow(url);
    launcherWindow?.destroy();
    launcherWindow = null;
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err.message || err) };
  }
});

ipcMain.on("launcher:quit", () => {
  if (mainWindow) launcherWindow?.close();
  else app.quit();
});

ipcMain.on("open-external", (_e, url) => {
  if (/^https:\/\//.test(url)) shell.openExternal(url);
});

ipcMain.on("app:notify", (_e, payload) => {
  if (!Notification.isSupported()) return;
  const n = new Notification({
    title: String(payload.title || APP_NAME),
    body: String(payload.body || ""),
    icon: ICON,
  });
  n.on("click", showMain);
  n.show();
});

ipcMain.on("app:edit-key", showLauncher);

// La page signale son thème (jour / nuit) : la barre de titre suit
ipcMain.on("app:theme", (e, theme) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const colors = THEME_COLORS[theme === "dark" ? "dark" : "light"];
  if (!win || win.isDestroyed()) return;
  win.setBackgroundColor(colors.background);
  try {
    win.setTitleBarOverlay({ color: colors.background, symbolColor: colors.symbol, height: 36 });
  } catch {
    // Pas de barre de titre superposée sur cette plateforme
  }
});

// --- Démarrage ----------------------------------------------------------------
// --remplacer (passé par scripts/launch.mjs) : demande à l'instance déjà ouverte de se fermer
// pour laisser place à la version tout juste reconstruite
const REPLACE_FLAG = "--remplacer";
if (!app.requestSingleInstanceLock() || process.argv.includes(REPLACE_FLAG)) {
  app.quit();
} else {
  app.on("second-instance", (_event, argv) => {
    if (argv.includes(REPLACE_FLAG)) {
      quitting = true;
      app.quit();
    } else {
      showMain();
    }
  });

  app.whenReady().then(() => {
    app.setAppUserModelId(APP_ID);
    config = loadConfig();
    createTray();

    // À chaque lancement, on demande la version à ouvrir
    showLauncher();
  });

  app.on("before-quit", () => {
    quitting = true;
    stopServer();
  });

  // Plus aucune fenêtre : on quitte (le serveur est arrêté dans before-quit)
  app.on("window-all-closed", () => app.quit());
}
