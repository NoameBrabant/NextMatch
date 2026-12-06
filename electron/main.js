// Application de bureau NextMatch (Electron), façon Discord :
// - une petite fenêtre de lancement pour choisir le mode (démo / vraies données)
// - le serveur Next.js tourne en arrière-plan, invisible
// - fermer la fenêtre garde l'app dans la zone de notification pour les alertes
const { app, BrowserWindow, Tray, Menu, ipcMain, shell, nativeImage, Notification, dialog, nativeTheme } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const net = require("node:net");
const http = require("node:http");
const { spawn } = require("node:child_process");

const APP_ID = "com.noame.calendriersport";
const APP_NAME = "NextMatch";
// Port fixe : les équipes suivies sont stockées par adresse, il ne doit pas changer
const PREFERRED_PORT = 47821;
const ASSETS = path.join(__dirname, "assets");
const ICON = path.join(ASSETS, "icon.png");

// Couleurs de la fenêtre selon le thème (jour / nuit), accordées à la palette de l'app
const THEME_COLORS = {
  light: { background: "#dddcdc", window: "#fcf9f8", symbol: "#2f243a" },
  dark: { background: "#2f243a", window: "#2f243a", symbol: "#bebbbb" },
};
const systemTheme = () => (nativeTheme.shouldUseDarkColors ? "dark" : "light");

// Le dossier de données garde l'ancien nom (%APPDATA%\calendrier-sport) : la clé,
// les réglages et les équipes suivies sont conservés après le renommage en NextMatch.
app.setPath("userData", path.join(app.getPath("appData"), "calendrier-sport"));

const DEFAULT_CONFIG = {
  mode: "demo", // "demo" | "real"
  footballKey: "",
  skipLauncher: false, // lancer directement sans afficher le choix du mode
  minimizeToTray: true,
};

let config = { ...DEFAULT_CONFIG };
let serverProc = null;
let serverUrl = null;
let mainWindow = null;
let launcherWindow = null;
let tray = null;
let quitting = false;
let trayHintShown = false;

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

async function pickPort() {
  for (let p = PREFERRED_PORT; p < PREFERRED_PORT + 20; p++) {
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

async function startServer() {
  await stopServer();
  const dir = serverDir();
  const entry = path.join(dir, "server.js");
  if (!fs.existsSync(entry)) {
    throw new Error(`Serveur introuvable (${entry}). Lance d'abord « npm run build:app ».`);
  }
  const port = await pickPort();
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
      DEMO_MODE: config.mode === "demo" ? "1" : "0",
      FOOTBALL_DATA_API_KEY: config.footballKey || "",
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
    height: 500,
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

  // Comme Discord : fermer la fenêtre la cache dans la zone de notification
  mainWindow.on("close", (e) => {
    if (quitting || !config.minimizeToTray) return;
    e.preventDefault();
    mainWindow.hide();
    if (!trayHintShown && Notification.isSupported()) {
      trayHintShown = true;
      new Notification({
        title: APP_NAME,
        body: "L'app reste active en arrière-plan pour tes alertes. Clic droit sur l'icône pour quitter.",
        icon: ICON,
      }).show();
    }
  });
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
      { label: "Changer de mode…", click: showLauncher },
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
ipcMain.handle("launcher:get-config", () => config);

ipcMain.handle("launcher:start", async (_e, choice) => {
  saveConfig({
    mode: choice.mode === "real" ? "real" : "demo",
    footballKey: String(choice.footballKey || "").trim(),
    skipLauncher: !!choice.skipLauncher,
    minimizeToTray: choice.minimizeToTray !== false,
  });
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

ipcMain.on("app:change-mode", showLauncher);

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
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", showMain);

  app.whenReady().then(async () => {
    app.setAppUserModelId(APP_ID);
    config = loadConfig();
    createTray();

    if (config.skipLauncher) {
      try {
        createMainWindow(await startServer());
      } catch (err) {
        dialog.showErrorBox(APP_NAME, String(err.message || err));
        showLauncher();
      }
    } else {
      showLauncher();
    }
  });

  app.on("before-quit", () => {
    quitting = true;
    stopServer();
  });

  // On reste dans la zone de notification même sans fenêtre
  app.on("window-all-closed", () => {});
}
