/* Chartreuse Windows client — close to tray, background geo ping, low CPU */
const { app, BrowserWindow, Tray, Menu, nativeImage, ipcMain, shell } = require("electron");
const path = require("path");

const START_URL = process.env.CHARTREUSE_URL || "https://intranet.team-mapping.work/app.html";
let mainWindow = null;
let tray = null;
let quitting = false;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 420,
    minHeight: 560,
    show: false,
    backgroundColor: "#070b08",
    title: "Chartreuse",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
      backgroundThrottling: false // keep presence alive when minimized
    }
  });
  mainWindow.loadURL(START_URL);
  mainWindow.once("ready-to-show", () => mainWindow.show());

  mainWindow.on("close", e => {
    if (!quitting) {
      e.preventDefault();
      mainWindow.hide(); // Discord-style: X → tray
    }
  });
}

function trayIcon() {
  // 16x16 green square fallback if no icon.ico
  const size = 16;
  const canvas = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    canvas[i * 4 + 0] = 196;
    canvas[i * 4 + 1] = 217;
    canvas[i * 4 + 2] = 47;
    canvas[i * 4 + 3] = 255;
  }
  try {
    return nativeImage.createFromPath(path.join(__dirname, "icon.ico"));
  } catch (e) {
    return nativeImage.createFromBuffer(canvas, { width: size, height: size });
  }
}

function createTray() {
  tray = new Tray(trayIcon());
  tray.setToolTip("Chartreuse");
  const menu = Menu.buildFromTemplate([
    { label: "Ouvrir Chartreuse", click: () => { if (mainWindow) { mainWindow.show(); mainWindow.focus(); } } },
    { label: "Actualiser", click: () => mainWindow && mainWindow.reload() },
    { type: "separator" },
    { label: "Quitter", click: () => { quitting = true; app.quit(); } }
  ]);
  tray.setContextMenu(menu);
  tray.on("double-click", () => { if (mainWindow) { mainWindow.show(); mainWindow.focus(); } });
}

app.whenReady().then(() => {
  createWindow();
  createTray();
  // Windows: launch minimized to tray if flag
  if (process.argv.includes("--tray")) {
    mainWindow.hide();
  }
});

app.on("before-quit", () => { quitting = true; });
app.on("window-all-closed", e => { if (process.platform !== "darwin") e.preventDefault(); });
app.on("activate", () => { if (mainWindow) mainWindow.show(); });

// optional: open external links in browser
app.on("web-contents-created", (_, contents) => {
  contents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
});
