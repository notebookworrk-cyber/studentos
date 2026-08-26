import { app, BrowserWindow, session } from "electron";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";
import { registerIpc, disposeIpc } from "./ipc.js";
import { registerUpdater, disposeUpdater } from "./updater.js";
import { BrowserManager } from "./browser.js";
import { TerminalManager } from "./terminal.js";

app.disableHardwareAcceleration();
// ponytail: some Windows GPU drivers kill sandboxed GPU child processes at launch
// (STATUS_BREAKPOINT even with HW accel off); dropping the GPU-process sandbox
// fixes it. Remove when Electron/Chromium handles this driver class cleanly.
app.commandLine.appendSwitch("disable-gpu-sandbox");

const __dirname = dirname(fileURLToPath(import.meta.url));
const isDev = !!process.env.STUDENTOS_DEV;

let win = null;
let browsers = null;
let terminals = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: "#0b1020",
    title: "StudentOS",
    icon: join(__dirname, "..", "build", "icon.png"),
    show: false,
    webPreferences: {
      preload: join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // Prevent main window navigation away from the app
  win.webContents.on("will-navigate", (e) => {
    e.preventDefault();
  });

  // Block all permission requests (camera, mic, geolocation, etc.)
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, callback) => {
    callback(false);
  });

  // Content Security Policy (production only)
  if (!isDev) {
    const CSP = [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' https://fonts.gstatic.com",
      "connect-src 'self' http://127.0.0.1:* https:",
      "frame-src https://www.khanacademy.org",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; ");
    // Only stamp CSP onto our own app pages (file:// in prod, vite in dev).
    // Remote sites loaded in the embedded browser must keep their own headers.
    session.defaultSession.webRequest.onHeadersReceived(
      { urls: ["file://*/*", "http://localhost:5173/*", "http://127.0.0.1:5173/*"] },
      (details, callback) => {
        callback({
          responseHeaders: {
            ...details.responseHeaders,
            "Content-Security-Policy": [CSP],
          },
        });
      }
    );
  }

  win.once("ready-to-show", () => {
    win.show();
    win.focus();
  });
  win.webContents.once("did-finish-load", () => {
    if (!win.isVisible()) {
      win.show();
      win.focus();
    }
  });
  win.on("closed", () => {
    win = null;
  });

  const devUrl = process.env.ELECTRON_START_URL;
  if (devUrl) {
    win.loadURL(devUrl).catch((e) => console.error("Failed to load dev URL:", e));
  } else {
    win.loadFile(join(app.getAppPath(), "dist", "index.html")).catch((e) =>
      console.error("Failed to load dist:", e)
    );
  }
}

app.whenReady().then(() => {
  const wsPath = app.getPath("userData");
  createWindow();
  browsers = new BrowserManager(win, { wsPath });
  terminals = new TerminalManager(wsPath, win);
  registerIpc(win, browsers, terminals, { isDev });
  registerUpdater(win, { isDev });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  disposeIpc();
  disposeUpdater();
  if (browsers) browsers.dispose();
  if (terminals) terminals.dispose();
});
