const { app, BrowserWindow, Menu, Notification, dialog, ipcMain, shell } = require('electron');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const APP_PORT = Number(process.env.PORT || 3000);
const APP_URL = `http://127.0.0.1:${APP_PORT}`;
const HEALTH_URL = `${APP_URL}/api/health`;
const ICON_PNG = path.join(__dirname, 'icon.png');
const ICON_ICO = path.join(__dirname, 'icon.ico');
const ICON_PATH = process.platform === 'win32' && fs.existsSync(ICON_ICO) ? ICON_ICO : ICON_PNG;

let mainWindow = null;
let splashWindow = null;
let serverProcess = null;

// Single-instance lock so double-clicking the desktop icon focuses the existing window
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
  process.exit(0);
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

function resolveAppRoot() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'app-server');
  }
  return path.resolve(__dirname, '..');
}

function seedInitialDataIfNeeded(seedDir, targetDir) {
  if (!fs.existsSync(seedDir) || path.resolve(seedDir) === path.resolve(targetDir)) return;
  try {
    fs.mkdirSync(targetDir, { recursive: true });
    for (const entry of fs.readdirSync(seedDir, { withFileTypes: true })) {
      const src = path.join(seedDir, entry.name);
      const dst = path.join(targetDir, entry.name);
      if (entry.isDirectory()) {
        seedInitialDataIfNeeded(src, dst);
      } else if (!fs.existsSync(dst)) {
        fs.copyFileSync(src, dst);
      }
    }
  } catch (err) {
    console.warn('[NEXUS-SEED] Warning copying initial data:', err.message);
  }
}

function getStoragePaths() {
  const appRoot = resolveAppRoot();
  const dataDir = app.isPackaged
    ? path.join(app.getPath('userData'), 'data')
    : path.join(appRoot, 'data');
  const mediaDir = path.join(dataDir, 'media');
  const exportsDir = path.join(app.getPath('documents'), 'SAAD NEXUS Exports');
  if (app.isPackaged) {
    seedInitialDataIfNeeded(path.join(appRoot, 'data'), dataDir);
  }
  fs.mkdirSync(mediaDir, { recursive: true });
  fs.mkdirSync(exportsDir, { recursive: true });
  return { appRoot, dataDir, mediaDir, exportsDir };
}

function checkHealth() {
  return new Promise((resolve) => {
    const req = http.get(HEALTH_URL, { timeout: 1500 }, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function waitForServer(maxWaitMs = 60000) {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    if (await checkHealth()) return true;
    await new Promise((r) => setTimeout(r, 600));
  }
  return false;
}

function startBackendServer() {
  const { appRoot, dataDir } = getStoragePaths();
  const bundledServer = path.join(appRoot, 'server-bundle.cjs');
  const serverEnv = {
    ...process.env,
    PORT: String(APP_PORT),
    NODE_ENV: 'production',
    DATA_DIR: dataDir,
  };

  if (fs.existsSync(bundledServer)) {
    // Runs inside Electron's built-in Node runtime — zero external Node.js needed
    serverProcess = spawn(process.execPath, [bundledServer], {
      cwd: appRoot,
      env: { ...serverEnv, ELECTRON_RUN_AS_NODE: '1' },
      stdio: 'pipe',
      windowsHide: true,
    });
  } else {
    const tsxBinWin = path.join(appRoot, 'node_modules', '.bin', 'tsx.cmd');
    const tsxBinUnix = path.join(appRoot, 'node_modules', '.bin', 'tsx');
    const serverEntry = path.join(appRoot, 'server.ts');

    if (!fs.existsSync(serverEntry)) {
      throw new Error(`ملف الخادم غير موجود: ${bundledServer}`);
    }

    const useWinCmd = process.platform === 'win32';
    const cmd = useWinCmd && fs.existsSync(tsxBinWin)
      ? tsxBinWin
      : fs.existsSync(tsxBinUnix)
        ? tsxBinUnix
        : useWinCmd
          ? 'npx.cmd'
          : 'npx';
    const args = cmd.includes('tsx') ? [serverEntry] : ['tsx', serverEntry];

    serverProcess = spawn(cmd, args, {
      cwd: appRoot,
      env: serverEnv,
      stdio: 'pipe',
      shell: useWinCmd,
      windowsHide: true,
    });
  }

  serverProcess.stdout?.on('data', (chunk) => {
    process.stdout.write(`[NEXUS-SERVER] ${chunk}`);
  });
  serverProcess.stderr?.on('data', (chunk) => {
    process.stderr.write(`[NEXUS-SERVER-ERR] ${chunk}`);
  });
  serverProcess.on('error', (err) => {
    console.error('[NEXUS-SERVER] Failed to start:', err.message);
  });
}

function stopBackendServer() {
  if (!serverProcess || serverProcess.killed) return;
  try {
    if (process.platform === 'win32' && serverProcess.pid) {
      spawn('taskkill', ['/pid', String(serverProcess.pid), '/T', '/F'], { windowsHide: true });
    } else {
      serverProcess.kill('SIGTERM');
    }
  } catch {
    // ignore cleanup errors
  }
  serverProcess = null;
}

function createSplashWindow() {
  splashWindow = new BrowserWindow({
    width: 440,
    height: 310,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: false,
    center: true,
    backgroundColor: '#070B14',
    icon: fs.existsSync(ICON_PATH) ? ICON_PATH : undefined,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  splashWindow.loadFile(path.join(__dirname, 'splash.html'));
}

function buildAppMenu() {
  const { dataDir, mediaDir, exportsDir } = getStoragePaths();
  const template = [
    {
      label: 'ملف',
      submenu: [
        { label: 'فتح مجلد المشاريع والبيانات', click: () => shell.openPath(dataDir) },
        { label: 'فتح مكتبة الوسائط', click: () => shell.openPath(mediaDir) },
        { label: 'فتح مجلد التصدير', click: () => shell.openPath(exportsDir) },
        { type: 'separator' },
        { label: 'إعادة تحميل', role: 'reload' },
        { type: 'separator' },
        { label: 'إغلاق SAAD NEXUS', role: 'quit' },
      ],
    },
    {
      label: 'تحرير',
      submenu: [
        { label: 'تراجع', role: 'undo' },
        { label: 'إعادة', role: 'redo' },
        { type: 'separator' },
        { label: 'قص', role: 'cut' },
        { label: 'نسخ', role: 'copy' },
        { label: 'لصق', role: 'paste' },
        { label: 'تحديد الكل', role: 'selectAll' },
      ],
    },
    {
      label: 'عرض',
      submenu: [
        { label: 'تكبير', role: 'zoomIn' },
        { label: 'تصغير', role: 'zoomOut' },
        { label: 'الحجم الافتراضي', role: 'resetZoom' },
        { type: 'separator' },
        { label: 'ملء الشاشة', role: 'togglefullscreen' },
        { label: 'أدوات المطور', role: 'toggleDevTools' },
      ],
    },
    {
      label: 'مساعدة',
      submenu: [
        {
          label: 'عن SAAD NEXUS',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'SAAD NEXUS',
              message: 'SAAD NEXUS — Desktop Edition v7.0',
              detail: 'Jannah Al-Harith Creative Intelligence Studio\nVideo, Ads, Audio, AI Chat & Quotes Workstation.',
            });
          },
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    title: 'SAAD NEXUS — Jannah Al-Harith Creative Intelligence Studio',
    backgroundColor: '#070B14',
    icon: fs.existsSync(ICON_PATH) ? ICON_PATH : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://127.0.0.1') || url.startsWith('http://localhost')) {
      return { action: 'allow' };
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.loadURL(APP_URL);
  mainWindow.once('ready-to-show', () => {
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.close();
      splashWindow = null;
    }
    mainWindow.show();
    mainWindow.maximize();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpcHandlers() {
  ipcMain.handle('app:getInfo', () => ({
    name: 'SAAD NEXUS',
    edition: 'Desktop Edition v7.0',
    version: app.getVersion(),
    isPackaged: app.isPackaged,
    platform: process.platform,
    arch: process.arch,
    electron: process.versions.electron,
  }));

  ipcMain.handle('app:getPaths', () => getStoragePaths());

  ipcMain.handle('dialog:openFile', async (_evt, options) => {
    const res = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile'],
      filters: options?.filters || [{ name: 'Media', extensions: ['png', 'jpg', 'jpeg', 'webp', 'mp4', 'webm', 'mp3', 'wav'] }],
    });
    return res.canceled ? null : res.filePaths[0];
  });

  ipcMain.handle('dialog:openFolder', async () => {
    const res = await dialog.showOpenDialog(mainWindow, { properties: ['openDirectory'] });
    return res.canceled ? null : res.filePaths[0];
  });

  ipcMain.handle('shell:openPath', (_evt, targetPath) => {
    if (typeof targetPath !== 'string' || !targetPath.trim()) return 'invalid';
    return shell.openPath(targetPath);
  });

  ipcMain.handle('shell:openExternal', (_evt, url) => {
    if (typeof url === 'string' && (url.startsWith('https://') || url.startsWith('http://'))) {
      return shell.openExternal(url);
    }
    return false;
  });

  ipcMain.handle('notify:desktop', (_evt, payload) => {
    if (!Notification.isSupported()) return false;
    new Notification({
      title: String(payload?.title || 'SAAD NEXUS'),
      body: String(payload?.body || ''),
      icon: fs.existsSync(ICON_PATH) ? ICON_PATH : undefined,
    }).show();
    return true;
  });
}

app.whenReady().then(async () => {
  registerIpcHandlers();
  createSplashWindow();
  buildAppMenu();

  try {
    const alreadyUp = await checkHealth();
    if (!alreadyUp) {
      startBackendServer();
    }
    const ready = await waitForServer(60000);
    if (!ready) {
      throw new Error('تعذر تشغيل خادم الاستوديو المحلي على المنفذ 3000 خلال 60 ثانية.');
    }
    createMainWindow();
  } catch (err) {
    if (splashWindow && !splashWindow.isDestroyed()) splashWindow.close();
    dialog.showErrorBox(
      'SAAD NEXUS — تعذر التشغيل',
      `حدث خطأ أثناء تشغيل البرنامج:\n\n${err instanceof Error ? err.message : String(err)}`,
    );
    stopBackendServer();
    app.quit();
  }
});

app.on('before-quit', stopBackendServer);
app.on('window-all-closed', () => {
  stopBackendServer();
  if (process.platform !== 'darwin') app.quit();
});
