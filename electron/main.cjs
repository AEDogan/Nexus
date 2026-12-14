const { app, BrowserWindow, ipcMain, screen, dialog, Tray, Menu, nativeImage, shell, session } = require('electron');
const os = require('os');
const path = require('path');
const fs = require('fs/promises');
const fsSync = require('fs');
const { spawn, execFile, execFileSync } = require('child_process');
const { initSensors, getSensorStats, setPowerTracking, stopSensors } = require('./sensors.cjs');
const { listExePaths } = require('./processes.cjs');
const { createIsland } = require('./island.cjs');
const { tm, setLang, systemLanguages, systemLocale } = require('./i18n.cjs');

let mainWindow;
let tray;
let drawerTriggerWindow = null;
let currentLayoutMode = 'right-dock';
let requestedAlwaysOnTop = false;
const LAYOUT_MODES = new Set(['right-dock', 'right-drawer', 'slim-rail', 'floating-widget', 'full', 'island']);
let targetDisplayPref = 'rightmost';
let drawerPinned = false;
let drawerLocked = false;
let drawerCloseTimer = null;
let drawerHideTimer = null;
let drawerWatchTimer = null;
let drawerLastInsideAt = 0;
let currentTriggerTheme = null;
const DRAWER_CLOSE_DELAY_MS = 2500;
const RIBBON_W = 26;
const RIBBON_H = 104;
app.isQuitting = false;

const island = createIsland({
  screen,
  getWindow: () => mainWindow,
  getDisplay: () => getTargetDisplay()
});

function getBoundsFilePath() {
  return path.join(app.getPath('userData'), 'window-bounds.json');
}

function loadSavedBounds() {
  try {
    const filePath = getBoundsFilePath();
    if (!fsSync.existsSync(filePath)) return null;
    const data = JSON.parse(fsSync.readFileSync(filePath, 'utf-8'));
    if (!data || typeof data.width !== 'number' || typeof data.height !== 'number') {
      return null;
    }

    const rawX = typeof data.x === 'number' ? Math.round(data.x) : 0;
    const rawY = typeof data.y === 'number' ? Math.round(data.y) : 0;
    const matchDisplay = screen.getDisplayMatching({
      x: rawX,
      y: rawY,
      width: Math.max(100, Math.round(data.width)),
      height: Math.max(100, Math.round(data.height))
    });
    const { x, y, width, height } = matchDisplay.workArea;

    const savedWidth = Math.min(width, Math.max(72, Math.round(data.width)));
    const savedHeight = Math.min(height, Math.max(56, Math.round(data.height)));

    let savedX = typeof data.x === 'number' ? rawX : (x + width - savedWidth);
    let savedY = typeof data.y === 'number' ? rawY : y;

    // Keep on-screen gracefully
    if (savedX < x) savedX = x;
    if (savedX + savedWidth > x + width) savedX = Math.max(x, x + width - savedWidth);
    if (savedY < y) savedY = y;
    if (savedY + savedHeight > y + height) savedY = Math.max(y, y + height - savedHeight);

    return {
      x: savedX,
      y: savedY,
      width: savedWidth,
      height: savedHeight
    };
  } catch (err) {
    console.error('Failed to load window bounds:', err);
  }
  return null;
}

const SNAP_THRESHOLD = 36; // px threshold for magnetic edge snap

function snapToDisplayEdges() {
  if (currentLayoutMode === 'island') return;
  if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isMinimized()) return;
  try {
    const bounds = mainWindow.getBounds();
    const currentDisplay = screen.getDisplayMatching(bounds);
    const workArea = currentDisplay.workArea;

    let newX = bounds.x;
    let newY = bounds.y;
    let snapped = false;

    // Snap to left edge
    if (Math.abs(bounds.x - workArea.x) < SNAP_THRESHOLD) {
      newX = workArea.x;
      snapped = true;
    }
    // Snap to right edge
    else if (Math.abs((bounds.x + bounds.width) - (workArea.x + workArea.width)) < SNAP_THRESHOLD) {
      newX = workArea.x + workArea.width - bounds.width;
      snapped = true;
    }

    // Snap to top edge
    if (Math.abs(bounds.y - workArea.y) < SNAP_THRESHOLD) {
      newY = workArea.y;
      snapped = true;
    }
    // Snap to bottom edge
    else if (Math.abs((bounds.y + bounds.height) - (workArea.y + workArea.height)) < SNAP_THRESHOLD) {
      newY = workArea.y + workArea.height - bounds.height;
      snapped = true;
    }

    if (snapped) {
      mainWindow.setBounds({
        x: newX,
        y: newY,
        width: bounds.width,
        height: bounds.height
      });
    }
  } catch (err) {
    console.error('Failed to snap window to edges:', err);
  }
}

let saveBoundsTimer = null;
function saveCurrentBounds() {
  if (saveBoundsTimer) {
    clearTimeout(saveBoundsTimer);
    saveBoundsTimer = null;
  }
  if (currentLayoutMode === 'island' || !mainWindow || mainWindow.isDestroyed() || mainWindow.isMinimized()) return;
  try {
    const bounds = mainWindow.getBounds();
    if (!bounds || bounds.width < 60 || bounds.height < 48) return;
    const filePath = getBoundsFilePath();
    const dir = path.dirname(filePath);
    if (!fsSync.existsSync(dir)) {
      fsSync.mkdirSync(dir, { recursive: true });
    }
    fsSync.writeFileSync(filePath, JSON.stringify(bounds, null, 2), 'utf-8');
    notifyWallpaperLuminance();
  } catch (err) {
    console.error('Failed to save window bounds:', err);
  }
}

function debouncedSaveBounds() {
  if (saveBoundsTimer) clearTimeout(saveBoundsTimer);
  saveBoundsTimer = setTimeout(saveCurrentBounds, 300);
}

function isTrustedSender(event) {
  if (!mainWindow || mainWindow.isDestroyed() || !event || !event.sender) return false;
  if (event.sender.id !== mainWindow.webContents.id) return false;
  // Security Hardening: Ensure message comes from top-level mainFrame, not an injected subframe
  if (event.senderFrame && mainWindow.webContents.mainFrame) {
    if (event.senderFrame !== mainWindow.webContents.mainFrame) return false;
  }
  // Validate protocol & origin
  try {
    const frameUrl = event.senderFrame?.url || (typeof event.sender.getURL === 'function' ? event.sender.getURL() : null);
    if (frameUrl) {
      const parsed = new URL(frameUrl);
      const isDev = process.env.NODE_ENV === 'development';
      if (isDev && parsed.origin === 'http://localhost:5190') return true;
      if (parsed.protocol === 'file:') return true;
      return false;
    }
  } catch {
    return false;
  }
  return true;
}

function toggleWindow() {
  if (currentLayoutMode === 'island' && mainWindow && !mainWindow.isDestroyed()) {
    island.toggle();
    return;
  }
  if (!mainWindow || mainWindow.isDestroyed()) createWindow();
  else if (mainWindow.isVisible()) {
    saveCurrentBounds();
    if (currentLayoutMode === 'right-drawer') {
      mainWindow.setIgnoreMouseEvents(true);
      mainWindow.webContents.send('drawer-state', { open: false });
      ensureDrawerTrigger();
    }
    mainWindow.hide();
  } else {
    if (mainWindow.isMinimized()) mainWindow.restore();
    if (currentLayoutMode === 'right-drawer') {
      openDrawer();
    } else {
      mainWindow.setIgnoreMouseEvents(false);
      mainWindow.show();
      mainWindow.focus();
    }
  }
}

// --- Microsoft Store (MSIX) sürümü: başlangıçta çalıştırma Windows StartupTask ile (NEX-004) ---
// Paketli uygulamada HKCU Run anahtarı sanallaştırılır ve çalışmaz. Manifestte TaskId "NexusStartup"
// (build/appx-extensions.xml, varsayılan kapalı) tanımlıdır; kullanıcı Windows Ayarlar > Uygulamalar >
// Başlangıç'tan açar. Durum, Windows'un StartupTask kaydından okunur (yalnız okuma).
const IS_STORE = Boolean(process.windowsStore);
const STARTUP_TASK_ID = 'NexusStartup';

function storePackageFamilyName() {
  // Kurulum yolu: ...\WindowsApps\<Ad>_<Sürüm>_<Mimari>__<YayıncıKimliği>\app\NEXUS.exe
  const m = String(process.execPath).match(/WindowsApps[\\/]([^\\/]+)[\\/]/i);
  if (!m) return null;
  const parts = m[1].split('_');
  if (parts.length < 5) return null;
  return `${parts[0]}_${parts[parts.length - 1]}`;
}

function getStoreStartupState() {
  const pfn = storePackageFamilyName();
  if (!pfn) return false;
  try {
    const key = `HKCU\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\CurrentVersion\\AppModel\\SystemAppData\\${pfn}\\${STARTUP_TASK_ID}`;
    const out = execFileSync('reg', ['query', key, '/v', 'State'], { encoding: 'utf-8', stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
    const m = out.match(/State\s+REG_DWORD\s+0x([0-9a-f]+)/i);
    // 2 = açık, 4 = ilkeyle açık; 0/1/3 = kapalı
    return m ? [2, 4].includes(parseInt(m[1], 16)) : false;
  } catch {
    return false;
  }
}

function getAutoStart() {
  if (IS_STORE) return getStoreStartupState();
  if (process.platform === 'win32') {
    try {
      const stdout = execFileSync('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', '/v', 'NEXUS'], { encoding: 'utf-8', stdio: ['pipe', 'pipe', 'ignore'] });
      if (stdout.includes('NEXUS')) return true;
    } catch {
      // Key does not exist
    }
  }
  return app.getLoginItemSettings().openAtLogin;
}

function setAutoStart(enable) {
  const shouldEnable = Boolean(enable);
  if (IS_STORE) {
    // Store sürümünde uygulama bu ayarı kendisi değiştiremez: Windows'un Başlangıç uygulamaları sayfası açılır,
    // pencere yeniden odaklanınca arayüz gerçek durumu okur.
    shell.openExternal('ms-settings:startupapps').catch(() => {});
    return getStoreStartupState();
  }
  if (process.platform === 'win32') {
    try {
      if (shouldEnable) {
        const targetCmd = app.isPackaged
          ? `"${process.execPath}"`
          : `"${process.execPath}" "${path.resolve(__dirname, '..')}"`;
        execFileSync('reg', ['add', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', '/v', 'NEXUS', '/t', 'REG_SZ', '/d', targetCmd, '/f'], { stdio: 'ignore' });
        try {
          execFileSync('reg', ['delete', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', '/v', 'electron.app.Electron', '/f'], { stdio: 'ignore' });
        } catch {
          // ignore
        }
      } else {
        try {
          execFileSync('reg', ['delete', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', '/v', 'NEXUS', '/f'], { stdio: 'ignore' });
        } catch {
          // ignore
        }
        try {
          execFileSync('reg', ['delete', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', '/v', 'electron.app.Electron', '/f'], { stdio: 'ignore' });
        } catch {
          // ignore
        }
      }
    } catch (err) {
      console.error('Failed to update Windows Run registry key:', err);
    }
  }

  try {
    app.setLoginItemSettings({
      openAtLogin: shouldEnable,
      path: process.execPath,
      args: app.isPackaged ? [] : [path.resolve(__dirname, '..')]
    });
  } catch {
    // ignore
  }

  const enabled = getAutoStart();
  updateTrayMenu();
  return enabled;
}

function updateTrayMenu() {
  if (!tray || tray.isDestroyed()) return;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: tm('tray.toggle'), click: toggleWindow },
    { type: 'separator' },
    { label: tm('tray.dock'), click: () => setLayoutMode('right-dock') },
    { label: tm('tray.float'), click: () => setLayoutMode('floating-widget') },
    { label: tm('tray.full'), click: () => setLayoutMode('full') },
    { type: 'separator' },
    {
      label: tm('tray.autoStart'),
      type: 'checkbox',
      checked: getAutoStart(),
      click: (item) => setAutoStart(item.checked)
    },
    { type: 'separator' },
    { label: tm('tray.quit'), click: () => { app.isQuitting = true; app.quit(); } }
  ]));
}

function createTray() {
  let icon = nativeImage.createFromPath(path.join(__dirname, '../public/nexus_icon.ico'));
  if (icon.isEmpty()) {
    icon = nativeImage.createFromPath(path.join(__dirname, '../public/nexus_icon.png'));
  }
  tray = new Tray(icon);
  tray.setToolTip('NEXUS v1.1.0');
  tray.on('click', toggleWindow);
  updateTrayMenu();
}

function createWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  // Default to right-dock widget mode (exact 1/3 right of screen) if no saved bounds exist
  const dockWidth = Math.max(400, Math.round(width / 3));
  const defaultBounds = {
    x: width - dockWidth,
    y: 0,
    width: dockWidth,
    height: height
  };

  const initialBounds = loadSavedBounds() || defaultBounds;

  mainWindow = new BrowserWindow({
    width: initialBounds.width,
    height: initialBounds.height,
    x: initialBounds.x,
    y: initialBounds.y,
    frame: false,             // Completely frameless, borderless!
    transparent: true,         // Allows desktop wallpaper to show through transparent glass
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: true,
    minWidth: 72,
    minHeight: 56,
    alwaysOnTop: false,
    skipTaskbar: true,
    icon: path.join(__dirname, '../public/nexus_icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      // Windows dil tercihleri ve bölge biçimi arayüze ilk çizimden önce eşzamanlı verilir (NEX-014)
      additionalArguments: [
        `--nexus-langs=${encodeURIComponent(JSON.stringify(systemLanguages()))}`,
        `--nexus-locale=${encodeURIComponent(systemLocale())}`
      ],
    },
    title: 'NEXUS Glass Widget'
  });

  mainWindow.on('resize', debouncedSaveBounds);
  mainWindow.on('move', debouncedSaveBounds);
  mainWindow.on('resized', saveCurrentBounds);
  mainWindow.on('moved', () => {
    snapToDisplayEdges();
    saveCurrentBounds();
  });
  mainWindow.on('hide', saveCurrentBounds);

  mainWindow.on('close', (event) => {
    saveCurrentBounds();
    if (!app.isQuitting) {
      event.preventDefault();
      if (currentLayoutMode === 'island') island.pause();
      else mainWindow.hide();
    }
  });
  mainWindow.on('minimize', (event) => {
    saveCurrentBounds();
    if (!app.isQuitting) {
      event.preventDefault();
      if (currentLayoutMode === 'island') island.pause();
      else mainWindow.hide();
    }
  });
  mainWindow.on('closed', () => { island.stop(); mainWindow = null; });

  // Security Hardening: Prevent untrusted external navigation & restrict popups
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsedUrl = new URL(url);
      if (parsedUrl.protocol === 'https:' || parsedUrl.protocol === 'http:') {
        shell.openExternal(url);
      }
    } catch (_) {}
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, navigationUrl) => {
    try {
      const parsedUrl = new URL(navigationUrl);
      const isDev = process.env.NODE_ENV === 'development';
      if (isDev && parsedUrl.origin === 'http://localhost:5190') return;

      // In production, strictly restrict navigation to the bundled index.html
      const distIndex = path.resolve(__dirname, '../dist/index.html');
      const distUrl = new URL(`file://${distIndex.replace(/\\/g, '/')}`).href;
      if (parsedUrl.href === distUrl) return;
    } catch (_) {}
    event.preventDefault();
  });

  const isDev = process.env.NODE_ENV === 'development';
  if (isDev) {
    mainWindow.loadURL('http://localhost:5190');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

// Single Instance Lock: Arka planda aynı anda birden fazla nexus çalışmasını engeller
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  // İkinci bir kopya açılmaya çalışılırsa sessizce sonlandır
  app.quit();
} else {
  app.on('second-instance', () => {
    // İkinci bir kopya başlatılmak istendiğinde mevcut pencereyi öne getir ve odakla
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (currentLayoutMode === 'island') {
        island.open();
        return;
      }
      if (!mainWindow.isVisible()) mainWindow.show();
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    // Security Hardening: Enforce Content-Security-Policy on all loaded content
    // Dev modunda Vite, React yenileme için sayfaya küçük bir satır içi betik gömer; bu başlık onu
    // engellediği için dev'de pencere boş kalıyordu. Başlık yalnız üretimde eklenir
    // (üretimde index.html içindeki meta CSP de ayrıca geçerlidir).
    if (process.env.NODE_ENV !== 'development') {
      session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
        callback({
          responseHeaders: {
            ...details.responseHeaders,
            'Content-Security-Policy': ["default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: file: https:; font-src 'self' data:; connect-src 'self' https://api.open-meteo.com https://geocoding-api.open-meteo.com; object-src 'none'; frame-src 'none'; base-uri 'self';"]
          }
        });
      });
    }

    try { initSensors(); } catch { /* sensörler isteğe bağlı */ }
    createWindow();
    createTray();
    setupWallpaperWatcher();
    setupDisplayWatchers();

    app.on('activate', function () {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}

app.on('before-quit', () => {
  app.isQuitting = true;
  saveCurrentBounds();
});
// Keep the process and tray alive when all windows are closed.
app.on('window-all-closed', () => {});
app.on('will-quit', () => {
  stopSensors();
  island.stop();
  destroyDrawerTrigger();
  if (tray && !tray.isDestroyed()) tray.destroy();
});

// --- IPC HANDLERS ---

// Helper to locate a moved or renamed shortcut/executable on the desktop or common directories
function resolveMovedFilePath(targetPath, appName) {
  try {
    if (!targetPath || typeof targetPath !== 'string') return null;
    const clean = expandEnv(targetPath.trim().replace(/^"|"$/g, ''));
    if (fsSync.existsSync(clean)) return clean;

    // Güvenlik: yalnız birebir aynı dosya adı (uzantı dahil) kabul edilir. Eskiden aynı ada sahip
    // herhangi bir .exe/.lnk/.url de eşleşiyordu; Masaüstüne inmiş aynı isimli başka bir .exe
    // kullanıcı fark etmeden çalıştırılabiliyordu.
    void appName;
    const baseName = path.basename(clean); // e.g. "Discord.lnk"

    // Search roots: User Desktop, Public Desktop, User Start Menu, ProgramData Start Menu
    const searchRoots = [];
    try {
      const desktop = app.getPath('desktop');
      if (desktop && fsSync.existsSync(desktop)) searchRoots.push(desktop);
    } catch (_) {}
    if (process.env.PUBLIC) {
      const pubDesktop = path.join(process.env.PUBLIC, 'Desktop');
      if (fsSync.existsSync(pubDesktop)) searchRoots.push(pubDesktop);
    }
    if (process.env.APPDATA) {
      const startMenu = path.join(process.env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs');
      if (fsSync.existsSync(startMenu)) searchRoots.push(startMenu);
    }
    if (process.env.ProgramData) {
      const commonStart = path.join(process.env.ProgramData, 'Microsoft', 'Windows', 'Start Menu', 'Programs');
      if (fsSync.existsSync(commonStart)) searchRoots.push(commonStart);
    }

    // Breadth-first search in desktop and subfolders up to depth 3
    for (const root of searchRoots) {
      const queue = [{ dir: root, depth: 0 }];
      const visited = new Set();

      while (queue.length > 0) {
        const { dir, depth } = queue.shift();
        const normDir = dir.toLowerCase();
        if (visited.has(normDir)) continue;
        visited.add(normDir);

        let entries;
        try {
          entries = fsSync.readdirSync(dir, { withFileTypes: true });
        } catch (_) {
          continue;
        }

        for (const entry of entries) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isFile()) {
            // Exact filename match (e.g. moved into a subfolder on Desktop)
            if (entry.name.toLowerCase() === baseName.toLowerCase()) {
              return fullPath;
            }
          } else if (entry.isDirectory() && depth < 3) {
            // Check subfolders (e.g. Desktop\Oyunlar, Desktop\Klasör)
            queue.push({ dir: fullPath, depth: depth + 1 });
          }
        }
      }
    }
  } catch (err) {
    console.warn('Error resolving moved file path:', err);
  }
  return null;
}

// Split an argument string, keeping "quoted parts" together.
function parseArgs(str) {
  const out = [];
  const re = /"([^"]*)"|(\S+)/g;
  let m;
  while ((m = re.exec(str)) !== null) out.push(m[1] !== undefined ? m[1] : m[2]);
  return out;
}

// Quote one token for a cmd.exe command line (used inside an outer /s /c "...").
function quoteForCmd(token) {
  const t = String(token).replace(/"/g, '');
  return /[\s&|<>()^%!,;=]/.test(t) || t === '' ? `"${t}"` : t;
}

// Start a detached process and resolve only after Windows actually created it (or failed).
function spawnDetached(command, args, opts) {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(command, args, { ...opts, detached: true, stdio: 'ignore' });
    } catch (err) {
      resolve({ ok: false, error: friendlySpawnError(err) });
      return;
    }
    child.once('error', (err) => resolve({ ok: false, error: friendlySpawnError(err) }));
    child.once('spawn', () => {
      child.unref();
      resolve({ ok: true, child });
    });
  });
}

function friendlySpawnError(err) {
  const code = err && err.code;
  if (code === 'ENOENT') return tm('err.notFound');
  if (code === 'EACCES' || code === 'EPERM') return tm('err.access');
  if (code === 'EINVAL') return tm('err.notExecutable');
  return (err && err.message) || tm('err.unknown');
}

// --- Süreç takibi: NEXUS'tan başlatılan uygulamaların gerçek durumu ---
// appId -> { pid, exePath }
const trackedProcs = new Map();

function notifyAppStatus(id, running) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('app-status-changed', { id, running });
  }
}

function trackChild(appId, child, exePath) {
  if (!appId || !child || !child.pid) return;
  trackedProcs.set(appId, { pid: child.pid, exePath: exePath || null });
  child.once('exit', () => {
    const cur = trackedProcs.get(appId);
    if (cur && cur.pid === child.pid) {
      trackedProcs.delete(appId);
      // Başlatıcı (launcher) türü programlar hemen çıkıp asıl programı açabilir;
      // gerçek durum yol eşleşmesiyle ayrıca kontrol edilir.
      refreshStatusSoon(appId);
    }
  });
}

const statusTimers = new Map();
function refreshStatusSoon(appId) {
  if (statusTimers.has(appId)) clearTimeout(statusTimers.get(appId));
  statusTimers.set(appId, setTimeout(async () => {
    statusTimers.delete(appId);
    const exe = lastKnownExe.get(appId);
    const running = exe ? (await getRunningExePaths()).has(exe.toLowerCase()) : false;
    notifyAppStatus(appId, running);
  }, 1500));
}

// appId -> son çözümlenen .exe yolu (kapatma ve durum için)
const lastKnownExe = new Map();

// .lnk ise hedefini, .exe ise kendisini döndürür
function resolveExeTarget(p) {
  try {
    if (!p || typeof p !== 'string') return null;
    const clean = expandEnv(p.trim().replace(/^"|"$/g, ''));
    const ext = path.extname(clean).toLowerCase();
    if (ext === '.exe') return clean;
    if (ext === '.lnk' && process.platform === 'win32') {
      const sc = shell.readShortcutLink(clean);
      if (sc && sc.target && path.extname(sc.target).toLowerCase() === '.exe') return expandEnv(sc.target);
    }
  } catch {
    // ignore
  }
  return null;
}

// Çalışan süreçler: küçük harf .exe yolu -> [pid]. Önce Windows API (koffi, ~5 ms, PowerShell açmaz;
// NEX-020), kullanılamazsa eski tek asenkron PowerShell çağrısı.
let runningCache = { at: 0, map: new Map() };
function getRunningExePaths() {
  if (Date.now() - runningCache.at < 1000) return Promise.resolve(runningCache.map);
  if (process.platform !== 'win32') return Promise.resolve(new Map());
  const native = listExePaths();
  if (native) {
    runningCache = { at: Date.now(), map: native };
    return Promise.resolve(native);
  }
  return new Promise((resolve) => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      'Get-Process | Where-Object { $_.Path } | ForEach-Object { "$($_.Id)|$($_.Path)" }'],
    { encoding: 'utf-8', timeout: 8000, windowsHide: true, maxBuffer: 8 * 1024 * 1024 }, (err, stdout) => {
      const map = new Map();
      for (const line of (stdout || '').split(/\r?\n/)) {
        const i = line.indexOf('|');
        if (i < 1) continue;
        const pid = parseInt(line.slice(0, i), 10);
        const p = line.slice(i + 1).trim().toLowerCase();
        if (!p || !Number.isFinite(pid)) continue;
        if (!map.has(p)) map.set(p, []);
        map.get(p).push(pid);
      }
      runningCache = { at: Date.now(), map };
      resolve(map);
    });
  });
}

function pidAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err && err.code === 'EPERM';
  }
}

function runTaskkill(args) {
  return new Promise((resolve) => {
    execFile('taskkill.exe', args, { windowsHide: true, timeout: 10000 }, (err, stdout, stderr) => {
      resolve({ ok: !err, out: `${stdout || ''}${stderr || ''}`.trim() });
    });
  });
}

// Yönetici olarak başlat (UAC). Kullanıcı UAC'yi reddederse hata döner.
function spawnElevated(filePath, argsArray, cwd) {
  return new Promise((resolve) => {
    const script = 'param([string]$f,[string]$a,[string]$w) try { $p = @{ FilePath = $f; Verb = "RunAs"; PassThru = $true }; if ($a) { $p.ArgumentList = $a }; if ($w) { $p.WorkingDirectory = $w }; $proc = Start-Process @p; if ($proc) { $proc.Id } } catch { Write-Output ("ERR:" + $_.Exception.Message) }';
    const argLine = argsArray.map((a) => (/\s/.test(a) ? `"${a.replace(/"/g, '')}"` : a)).join(' ');
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script, filePath, argLine, cwd || ''],
      { encoding: 'utf-8', windowsHide: true, timeout: 120000 }, (err, stdout) => {
        const out = (stdout || '').trim();
        if (out.startsWith('ERR:')) {
          const msg = /cancel|iptal/i.test(out) ? tm('err.uacDenied') : out.slice(4).trim();
          return resolve({ ok: false, error: msg });
        }
        const pid = parseInt(out, 10);
        if (err && !pid) return resolve({ ok: false, error: friendlySpawnError(err) });
        resolve({ ok: true, pid: Number.isFinite(pid) ? pid : null });
      });
  });
}

// 1. Launch App
ipcMain.handle('launch-app', async (event, appConfig) => {
  if (!isTrustedSender(event)) return { success: false, error: 'Unauthorized IPC sender' };
  try {
    let { path: appPath, arguments: args, workingDirectory, type, name: appName, id: appId, runAsAdmin } = appConfig || {};
    if (!appPath || typeof appPath !== 'string') return { success: false, error: tm('err.noPath') };
    if (appPath.includes('\0')) return { success: false, error: 'Invalid path: null byte detected' };
    if (typeof appId !== 'string') appId = null;

    // Security Hardening: Reject dangerous protocol schemes and script execution tricks
    if (/^(javascript|vbscript|data|ms-msdt|search-ms):/i.test(appPath.trim())) {
      return { success: false, error: 'Prohibited protocol handler' };
    }

    // Auto-healing: If the file was moved to another folder or renamed, resolve its new location
    let updatedPath = null;
    if (!fsSync.existsSync(appPath)) {
      const resolved = resolveMovedFilePath(appPath, appName);
      if (resolved && fsSync.existsSync(resolved)) {
        appPath = resolved;
        updatedPath = resolved;
      }
    }

    // Absolute path that still does not exist: report it instead of pretending it started.
    const looksLikeFile = path.isAbsolute(appPath) || /[\\/]/.test(appPath);
    if (looksLikeFile && !fsSync.existsSync(appPath)) {
      return { success: false, error: tm('err.fileNotFound', { path: appPath }) };
    }

    let argsArray = [];
    if (Array.isArray(args)) {
      argsArray = args.filter((a) => typeof a === 'string' && !a.includes('\0'));
    } else if (args && typeof args === 'string' && !args.includes('\0')) {
      argsArray = parseArgs(args);
    }

    // Safely resolve working directory
    let cwd = undefined;
    if (workingDirectory && typeof workingDirectory === 'string' && !workingDirectory.includes('\0')) {
      try {
        if (fsSync.existsSync(workingDirectory) && fsSync.statSync(workingDirectory).isDirectory()) {
          cwd = workingDirectory;
        }
      } catch (_) {}
    }
    if (!cwd && typeof appPath === 'string') {
      try {
        const candidate = path.dirname(appPath);
        if (fsSync.existsSync(candidate) && fsSync.statSync(candidate).isDirectory()) {
          cwd = candidate;
        }
      } catch (_) {}
    }

    const ext = path.extname(appPath).toLowerCase();
    const isDir = fsSync.existsSync(appPath) && fsSync.statSync(appPath).isDirectory();

    // .lnk: hedef bir .exe ise doğrudan başlat (süreç takibi, kapatma ve yönetici modu için).
    let exeTarget = null;
    let lnkArgs = [];
    let lnkCwd = null;
    if (ext === '.lnk' && process.platform === 'win32') {
      try {
        const sc = shell.readShortcutLink(appPath);
        const tgt = sc && sc.target ? expandEnv(sc.target) : '';
        if (tgt && path.extname(tgt).toLowerCase() === '.exe' && fsSync.existsSync(tgt)) {
          exeTarget = tgt;
          lnkArgs = sc.args ? parseArgs(expandEnv(sc.args)) : [];
          if (sc.cwd && fsSync.existsSync(expandEnv(sc.cwd))) lnkCwd = expandEnv(sc.cwd);
        }
      } catch {
        // okunamayan kısayol: Windows'a bırak
      }
    } else if (ext === '.exe') {
      exeTarget = appPath;
    }
    if (appId && exeTarget) lastKnownExe.set(appId, exeTarget);

    let result;
    if (runAsAdmin && process.platform === 'win32' && !isDir && ext !== '.url') {
      // Yönetici modu: .bat/.cmd/.ps1 ilgili yorumlayıcıyla, diğerleri doğrudan
      let file = exeTarget || appPath;
      let a = exeTarget && ext === '.lnk' ? [...lnkArgs, ...argsArray] : argsArray;
      if (type === 'cmd' || type === 'bat' || ext === '.bat' || ext === '.cmd') {
        a = ['/d', '/c', appPath, ...argsArray];
        file = 'cmd.exe';
      } else if (type === 'ps1' || ext === '.ps1') {
        a = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', appPath, ...argsArray];
        file = 'powershell.exe';
      }
      result = await spawnElevated(file, a, lnkCwd || cwd);
      if (result.ok && appId && result.pid) {
        trackedProcs.set(appId, { pid: result.pid, exePath: exeTarget });
      }
    } else if (type === 'cmd' || type === 'bat' || ext === '.bat' || ext === '.cmd') {
      if (appPath.includes('"')) return { success: false, error: tm('err.quote') };
      // cmd.exe: tüm komut satırı tek tırnak çifti içinde verilir (/s), böylece "R&D.bat" gibi
      // & ( ) ^ içeren yollar komut ayırıcı olarak yorumlanmaz.
      const line = [quoteForCmd(appPath), ...argsArray.map(quoteForCmd)].join(' ');
      result = await spawnDetached('cmd.exe', ['/d', '/s', '/c', `"${line}"`], {
        cwd,
        windowsVerbatimArguments: true
      });
      if (result.ok) trackChild(appId, result.child, null);
    } else if (type === 'ps1' || ext === '.ps1') {
      result = await spawnDetached('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', appPath, ...argsArray], { cwd });
      if (result.ok) trackChild(appId, result.child, null);
    } else if (exeTarget) {
      const finalArgs = ext === '.lnk' ? [...lnkArgs, ...argsArray] : argsArray;
      result = await spawnDetached(exeTarget, finalArgs, { cwd: lnkCwd || (ext === '.lnk' ? path.dirname(exeTarget) : cwd) });
      if (result.ok) trackChild(appId, result.child, exeTarget);
    } else if (ext === '.lnk' || ext === '.url' || isDir) {
      const errMsg = await shell.openPath(appPath);
      if (errMsg) {
        throw new Error(errMsg);
      }
      return { success: true, updatedPath, tracked: false };
    } else {
      result = await spawnDetached(appPath, argsArray, { cwd });
      if (result.ok) trackChild(appId, result.child, null);
    }

    if (!result.ok) {
      console.error(`Process spawn error for ${appPath}:`, result.error);
      return { success: false, error: result.error };
    }
    return { success: true, updatedPath, tracked: Boolean(appId && (trackedProcs.has(appId) || exeTarget)) };
  } catch (error) {
    console.error("Failed to launch app", error);
    return { success: false, error: error.message };
  }
});

// 1b. Stop App — önce NEXUS'un başlattığı süreç ağacı, yoksa aynı .exe yolundaki süreçler
ipcMain.handle('stop-app', async (event, cfg) => {
  if (!isTrustedSender(event)) return { success: false, error: 'Unauthorized IPC sender' };
  if (process.platform !== 'win32') return { success: false, error: tm('err.windowsOnly') };
  const { id, path: appPath } = cfg || {};
  let stopped = 0;
  let denied = false;

  // Önce normal kapatma isteği (program kaydetme sorusu gösterebilir). Program bu isteği hiç
  // alamıyorsa (pencere/konsol yok, "yalnız /F ile" yanıtı) zorla kapatılır. Ayrı "Zorla kapatma"
  // ayarı kaldırıldı (kullanıcı kararı 26.11.2026).
  const stopPid = async (pid) => {
    let r = await runTaskkill(['/PID', String(pid), '/T']);
    if (!r.ok && !/denied|reddedildi|erişim/i.test(r.out) && pidAlive(pid)) {
      r = await runTaskkill(['/PID', String(pid), '/T', '/F']);
    }
    if (r.ok) stopped++;
    else if (/denied|reddedildi|erişim/i.test(r.out)) denied = true;
  };

  const tracked = id ? trackedProcs.get(id) : null;
  if (tracked && pidAlive(tracked.pid)) await stopPid(tracked.pid);

  const exe = (id && lastKnownExe.get(id)) || resolveExeTarget(appPath);
  if (exe) {
    runningCache.at = 0;
    const running = await getRunningExePaths();
    // Yalnız tam yolu eşleşen süreçler (aynı adlı başka programlara dokunulmaz)
    for (const pid of running.get(exe.toLowerCase()) || []) await stopPid(pid);
  }

  if (id) trackedProcs.delete(id);
  if (stopped > 0) {
    if (id) refreshStatusSoon(id);
    return { success: true };
  }
  if (denied) return { success: false, error: tm('err.stopDenied') };
  return { success: false, error: tm('err.noProcess') };
});

// 1c. Gerçek çalışma durumu: [{id, path}] -> { [id]: boolean }
ipcMain.handle('get-running-states', async (event, list) => {
  if (!isTrustedSender(event) || !Array.isArray(list)) return {};
  const running = await getRunningExePaths();
  const out = {};
  for (const item of list.slice(0, 1000)) {
    if (!item || typeof item.id !== 'string') continue;
    const tracked = trackedProcs.get(item.id);
    if (tracked && pidAlive(tracked.pid)) { out[item.id] = true; continue; }
    const exe = lastKnownExe.get(item.id) || resolveExeTarget(item.path);
    if (exe) lastKnownExe.set(item.id, exe);
    out[item.id] = Boolean(exe && running.has(exe.toLowerCase()));
  }
  return out;
});

// 1d. Dosya konumunu Explorer'da aç
ipcMain.handle('open-location', async (event, targetPath) => {
  if (!isTrustedSender(event) || typeof targetPath !== 'string' || !targetPath.trim()) {
    return { success: false, error: 'Yol yok' };
  }
  const clean = expandEnv(targetPath.trim().replace(/^"|"$/g, ''));
  if (clean.includes('\0') || !fsSync.existsSync(clean)) return { success: false, error: tm('err.fileNotFoundShort') };
  if (fsSync.statSync(clean).isDirectory()) {
    const err = await shell.openPath(clean);
    return err ? { success: false, error: err } : { success: true };
  }
  shell.showItemInFolder(clean);
  return { success: true };
});

// 1e. Sistem kaynakları (CPU / RAM)
let lastCpu = null;
function cpuSnapshot() {
  let idle = 0, total = 0;
  for (const c of os.cpus()) {
    for (const v of Object.values(c.times)) total += v;
    idle += c.times.idle;
  }
  return { idle, total };
}
let lastStats = null;
let lastStatsAt = 0;
ipcMain.handle('get-system-stats', (event) => {
  if (!isTrustedSender(event)) return null;
  // CPU ve RAM widget'ları aynı anda sorabilir: ölçüm aralığı kısalmasın diye 1 sn önbellek.
  if (lastStats && Date.now() - lastStatsAt < 1000) return lastStats;
  const snap = cpuSnapshot();
  let cpu = 0;
  if (lastCpu) {
    const dt = snap.total - lastCpu.total;
    const di = snap.idle - lastCpu.idle;
    cpu = dt > 0 ? Math.max(0, Math.min(100, Math.round((1 - di / dt) * 100))) : 0;
  }
  lastCpu = snap;
  const total = os.totalmem();
  const free = os.freemem();
  lastStats = {
    cpu,
    cpuCount: os.cpus().length,
    cpuModel: (os.cpus()[0] && os.cpus()[0].model || '').trim(),
    memUsed: total - free,
    memTotal: total,
    uptime: os.uptime()
  };
  lastStatsAt = Date.now();
  return lastStats;
});

// CPU sıcaklığı, GPU ve güç (ayrıntı: electron/sensors.cjs)
ipcMain.handle('get-sensor-stats', (event) => (isTrustedSender(event) ? getSensorStats() : null));
ipcMain.handle('set-power-tracking', (event, on) => (isTrustedSender(event) ? setPowerTracking(on === true) : null));

// Windows folder fallback icon SVG data URL
const FOLDER_ICON_DATA_URL = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">' +
  '<path fill="#FFA000" d="M40,12H22l-4-4H8C5.8,8,4,9.8,4,12v24c0,2.2,1.8,4,4,4h32c2.2,0,4-1.8,4-4V16C44,13.8,42.2,12,40,12z"/>' +
  '<path fill="#FFCA28" d="M40,14H8c-1.1,0-2,0.9-2,2v20c0,1.1,0.9,2,2,2h32c1.1,0,2-0.9,2-2V16C42,14.9,41.1,14,40,14z"/>' +
  '<path fill="#FFE082" d="M42,20H6v16c0,1.1,0.9,2,2,2h32c1.1,0,2-0.9,2-2V20z"/>' +
  '</svg>'
);

function expandEnv(str) {
  if (!str || typeof str !== 'string') return str;
  return str.replace(/%([^%]+)%/g, (_, name) => process.env[name] || `%${name}%`);
}

function cleanIconPath(rawPath) {
  if (!rawPath || typeof rawPath !== 'string') return null;
  let p = expandEnv(rawPath.trim().replace(/^"|"$/g, ''));
  if (fsSync.existsSync(p)) return p;
  // If has trailing comma index like ,0 or ,1
  const commaIdx = p.lastIndexOf(',');
  if (commaIdx > 2) {
    const stripped = p.substring(0, commaIdx).trim();
    if (fsSync.existsSync(stripped)) return stripped;
  }
  return null;
}

function parseUrlFile(urlPath) {
  try {
    const content = fsSync.readFileSync(urlPath, 'utf-8');
    const iconMatch = content.match(/IconFile=(.+)/i);
    const urlMatch = content.match(/URL=(.+)/i);
    return {
      iconFile: iconMatch ? iconMatch[1].trim() : null,
      targetUrl: urlMatch ? urlMatch[1].trim() : null
    };
  } catch {
    return { iconFile: null, targetUrl: null };
  }
}

// Asenkron: eskiden execFileSync kullanılıyordu ve her ikon için ana süreci (tüm arayüzü) 3,5 sn'ye
// kadar kilitleyebiliyordu.
function extractIconViaPowerShell(filePath) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') return resolve(null);
    if (!filePath || typeof filePath !== 'string' || filePath.includes('\0')) return resolve(null);
    // Security check: Only attempt icon extraction if the target file actually exists on disk
    if (!fsSync.existsSync(filePath)) return resolve(null);

    // Security Hardening: parameterized execFile without cmd.exe shell wrapper.
    // File path is passed directly as a parameter and treated as a literal path.
    const script = 'param([string]$target) Add-Type -AssemblyName System.Drawing; try { if (Test-Path -LiteralPath $target -PathType Leaf) { $ico = [System.Drawing.Icon]::ExtractAssociatedIcon($target); if ($ico) { $ms = New-Object System.IO.MemoryStream; $ico.ToBitmap().Save($ms, [System.Drawing.Imaging.ImageFormat]::Png); [Convert]::ToBase64String($ms.ToArray()) } } } catch {}';
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script, filePath], {
      encoding: 'utf-8',
      timeout: 3500,
      windowsHide: true
    }, (err, stdout) => {
      const b64 = (stdout || '').trim();
      if (!err && b64.length > 100) return resolve(`data:image/png;base64,${b64}`);
      resolve(null);
    });
  });
}

function isDummyShortcutIcon(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return true;
  // Generic Windows glyphs: blank shortcut (~766 chars) and generic file-type icons (<500 chars)
  if (dataUrl.length < 500) return true;
  if (dataUrl.length >= 700 && dataUrl.length <= 850 && dataUrl.includes('ACAAAAAgCAYAAABz')) {
    return true;
  }
  return false;
}

const IMAGE_ICON_EXTS = new Set(['.ico', '.png', '.jpg', '.jpeg', '.bmp', '.gif']);

// Load the actual pixels of an image/icon file (app.getFileIcon would return the generic file-type glyph)
function iconFromImageFile(filePath) {
  try {
    if (!filePath || !IMAGE_ICON_EXTS.has(path.extname(filePath).toLowerCase())) return null;
    let img = nativeImage.createFromPath(filePath);
    if (!img || img.isEmpty()) return null;
    const { width } = img.getSize();
    if (width > 64) img = img.resize({ width: 64, quality: 'best' });
    return img.toDataURL();
  } catch {
    return null;
  }
}

// Resolve an icon source (image file, exe, dll...) to a non-generic data URL
async function iconFromSource(sourcePath) {
  const resolved = cleanIconPath(sourcePath);
  if (!resolved) return null;
  const direct = iconFromImageFile(resolved);
  if (direct) return direct;
  try {
    const iconObj = await app.getFileIcon(resolved, { size: 'large' });
    if (iconObj && !iconObj.isEmpty()) {
      const url = iconObj.toDataURL();
      if (!isDummyShortcutIcon(url)) return url;
    }
  } catch {}
  return null;
}

// 2. Extract Real Native Icon from Windows .exe, shortcut (.lnk, .url) or directory
async function getFileIcon(targetPath) {
  try {
    if (typeof targetPath !== 'string' || !targetPath.trim()) return null;
    const cleanPath = expandEnv(targetPath.trim().replace(/^"|"$/g, ''));
    const ext = path.extname(cleanPath).toLowerCase();

    // 0. The dropped/selected file itself is an image (.ico/.png)
    const directImage = iconFromImageFile(cleanPath);
    if (directImage) return directImage;

    // 1. Internet Shortcut (.url - e.g. Steam / Epic Games / Web)
    if (ext === '.url') {
      const { iconFile } = parseUrlFile(cleanPath);
      if (iconFile) {
        const fromIcon = await iconFromSource(iconFile);
        if (fromIcon) return fromIcon;
      }
      const psIcon = await extractIconViaPowerShell(cleanPath);
      if (psIcon && !isDummyShortcutIcon(psIcon)) return psIcon;
    }

    // 2. Windows Shortcut (.lnk)
    if (ext === '.lnk') {
      try {
        const sc = shell.readShortcutLink(cleanPath);
        // Custom icon assigned to shortcut (e.g. PulseCraft.ico):
        if (sc.icon) {
          const fromIcon = await iconFromSource(sc.icon);
          if (fromIcon) return fromIcon;
        }
        // Target pointed to by shortcut:
        if (sc.target) {
          const fromTarget = await iconFromSource(sc.target);
          if (fromTarget) return fromTarget;
        }
      } catch {
        // readShortcutLink failed
      }

      // Fallback for .lnk via PowerShell WScript / System.Drawing
      const psIcon = await extractIconViaPowerShell(cleanPath);
      if (psIcon && !isDummyShortcutIcon(psIcon)) return psIcon;
    }

    // 3. If it's a directory:
    const isDir = fsSync.existsSync(cleanPath) && fsSync.statSync(cleanPath).isDirectory();
    if (isDir) {
      try {
        const nativeIcon = await app.getFileIcon(cleanPath, { size: 'large' });
        if (nativeIcon && !nativeIcon.isEmpty()) {
          return nativeIcon.toDataURL();
        }
      } catch {}
      return FOLDER_ICON_DATA_URL;
    }

    // 4. Native icon extraction on the executable or file path itself
    try {
      const nativeIcon = await app.getFileIcon(cleanPath, { size: 'large' });
      if (nativeIcon && !nativeIcon.isEmpty()) {
        const dataUrl = nativeIcon.toDataURL();
        if (!isDummyShortcutIcon(dataUrl)) {
          return dataUrl;
        }
      }
    } catch {}

    // 5. Final fallback
    const fallbackPs = await extractIconViaPowerShell(cleanPath);
    if (fallbackPs && !isDummyShortcutIcon(fallbackPs)) return fallbackPs;

    return null;
  } catch (err) {
    console.warn("Could not extract icon for:", targetPath, err.message);
    return null;
  }
}

ipcMain.handle('get-file-icon', (event, targetPath) => isTrustedSender(event) ? getFileIcon(targetPath) : null);

ipcMain.handle('get-file-info', async (event, filePath) => {
  if (!isTrustedSender(event) || !filePath || typeof filePath !== 'string') return null;
  try {
    const cleanPath = expandEnv(filePath.trim().replace(/^"|"$/g, ''));
    const isDir = fsSync.existsSync(cleanPath) && fsSync.statSync(cleanPath).isDirectory();
    const ext = path.extname(cleanPath).toLowerCase().replace('.', '');
    const fileName = path.basename(cleanPath, path.extname(cleanPath)) || path.basename(cleanPath);
    const iconDataUrl = await getFileIcon(cleanPath);

    let detectedType = isDir ? 'project' : 'exe';
    if (ext === 'bat') detectedType = 'bat';
    else if (ext === 'cmd') detectedType = 'cmd';
    else if (ext === 'ps1') detectedType = 'ps1';
    else if (ext === 'url') detectedType = 'exe';

    return {
      filePath: cleanPath,
      fileName,
      iconDataUrl,
      detectedType
    };
  } catch (err) {
    console.error("Error extracting file info:", filePath, err);
    return null;
  }
});

// Scan desktop and Start Menu shortcuts, including nested program folders.
ipcMain.handle('scan-shortcuts', async (event, opts) => {
  if (!isTrustedSender(event)) return [];
  if (process.platform !== 'win32') return [];

  const roots = [app.getPath('desktop')];
  if (process.env.PUBLIC) roots.push(path.join(process.env.PUBLIC, 'Desktop'));
  if (process.env.APPDATA) {
    roots.push(path.join(process.env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs'));
  }
  if (process.env.ProgramData) {
    roots.push(path.join(process.env.ProgramData, 'Microsoft', 'Windows', 'Start Menu', 'Programs'));
  }

  const shortcuts = [];
  const seen = new Set();
  const seenDirs = new Set();
  const MAX_DEPTH = 3;
  const LIMIT = Math.max(1, Math.min(500, Number(opts && opts.limit) || 30));
  const withIcons = !(opts && opts.icons === false);
  const queue = roots.map((r) => ({ dir: r, depth: 0 }));

  while (queue.length && shortcuts.length < LIMIT) {
    const { dir: directory, depth } = queue.shift();
    if (!directory || seenDirs.has(directory.toLowerCase())) continue;
    seenDirs.add(directory.toLowerCase());

    let entries;
    try {
      entries = await fs.readdir(directory, { withFileTypes: true });
    } catch (err) {
      // Missing or inaccessible folders must not prevent other roots being scanned.
      console.warn('Could not scan shortcut folder:', directory, err.message);
      continue;
    }

    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (shortcuts.length >= LIMIT) break;
      const entryPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        if (depth < MAX_DEPTH) {
          queue.push({ dir: entryPath, depth: depth + 1 });
        }
      } else if (entry.isFile() && path.extname(entry.name).toLowerCase() === '.lnk') {
        const key = entryPath.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        shortcuts.push({
          name: path.basename(entry.name, path.extname(entry.name)),
          path: entryPath,
          iconDataUrl: withIcons ? await getFileIcon(entryPath) : null
        });
      }
    }
  }
  return shortcuts;
});

// 2b. Native Windows File Open Dialog (Gözat...)
ipcMain.handle('select-file', async (event) => {
  if (!isTrustedSender(event) || !mainWindow) return null;
  const result = await dialog.showOpenDialog(mainWindow, {
    title: tm('dlg.pickFile'),
    properties: ['openFile'],
    filters: [
      { name: tm('dlg.executables'), extensions: ['exe', 'lnk', 'bat', 'cmd', 'ps1'] },
      { name: tm('dlg.allFiles'), extensions: ['*'] }
    ]
  });

  if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
    return null;
  }

  const selectedPath = result.filePaths[0];
  const iconDataUrl = await getFileIcon(selectedPath);
  const ext = path.extname(selectedPath).toLowerCase().replace('.', '');
  let detectedType = 'exe';
  if (ext === 'bat') detectedType = 'bat';
  else if (ext === 'cmd') detectedType = 'cmd';
  else if (ext === 'ps1') detectedType = 'ps1';

  return {
    filePath: selectedPath,
    fileName: path.basename(selectedPath, path.extname(selectedPath)),
    iconDataUrl,
    detectedType
  };
});

// 2c. Native Windows Folder Open Dialog (Klasör Seç...)
ipcMain.handle('select-folder', async (event) => {
  if (!isTrustedSender(event) || !mainWindow) return null;
  const result = await dialog.showOpenDialog(mainWindow, {
    title: tm('dlg.pickFolder'),
    properties: ['openDirectory']
  });

  if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
    return null;
  }

  const selectedPath = result.filePaths[0];
  const iconDataUrl = await getFileIcon(selectedPath);

  return {
    filePath: selectedPath,
    fileName: path.basename(selectedPath),
    iconDataUrl,
    detectedType: 'project'
  };
});

// 3. Layout / Widget Shape Mode & Multi-Monitor Support (NEX-023)
function getTargetDisplay(displayPref = targetDisplayPref) {
  const displays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  if (!displays || displays.length === 0) return primary;

  if (displayPref && displayPref !== 'rightmost') {
    const matched = displays.find((d) => String(d.id) === String(displayPref));
    if (matched) return matched;
  }

  // En sağdaki dış kenar (sağında başka monitör olmayan ekran)
  return displays.reduce((best, d) => {
    const bestRight = best.workArea.x + best.workArea.width;
    const dRight = d.workArea.x + d.workArea.width;
    return dRight > bestRight ? d : best;
  }, primary);
}

function getDisplayList() {
  const displays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  const rightmost = getTargetDisplay('rightmost');
  return displays.map((d, idx) => ({
    id: String(d.id),
    label: d.label || `Display ${idx + 1}`,
    width: d.bounds.width,
    height: d.bounds.height,
    isPrimary: d.id === primary.id,
    isRightmost: d.id === rightmost.id
  }));
}

function clearDrawerTimers() {
  if (drawerCloseTimer) { clearTimeout(drawerCloseTimer); drawerCloseTimer = null; }
  if (drawerHideTimer) { clearTimeout(drawerHideTimer); drawerHideTimer = null; }
  if (drawerWatchTimer) { clearInterval(drawerWatchTimer); drawerWatchTimer = null; }
}

function isCursorInsideMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return false;
  const pt = screen.getCursorScreenPoint();
  const b = mainWindow.getBounds();
  return pt.x >= b.x && pt.x <= b.x + b.width && pt.y >= b.y && pt.y <= b.y + b.height;
}

function closeDrawerNow() {
  if (!mainWindow || mainWindow.isDestroyed() || currentLayoutMode !== 'right-drawer') return;
  if (drawerPinned || drawerLocked) return;
  clearDrawerTimers();
  mainWindow.setIgnoreMouseEvents(true);
  mainWindow.webContents.send('drawer-state', { open: false });
  drawerHideTimer = setTimeout(() => {
    drawerHideTimer = null;
    if (!mainWindow || mainWindow.isDestroyed() || currentLayoutMode !== 'right-drawer') return;
    if (drawerPinned || drawerLocked) {
      mainWindow.setIgnoreMouseEvents(false);
      return;
    }
    mainWindow.hide();
    ensureDrawerTrigger();
  }, 220);
}

function startDrawerWatch() {
  if (drawerWatchTimer) clearInterval(drawerWatchTimer);
  drawerLastInsideAt = Date.now();
  drawerWatchTimer = setInterval(() => {
    if (!mainWindow || mainWindow.isDestroyed() || currentLayoutMode !== 'right-drawer' || !mainWindow.isVisible()) {
      clearDrawerTimers();
      return;
    }
    if (drawerPinned || drawerLocked) {
      drawerLastInsideAt = Date.now();
      return;
    }
    if (isCursorInsideMainWindow()) {
      drawerLastInsideAt = Date.now();
    } else if (Date.now() - drawerLastInsideAt >= DRAWER_CLOSE_DELAY_MS) {
      closeDrawerNow();
    }
  }, 200);
}

function destroyDrawerTrigger() {
  clearDrawerTimers();
  if (drawerTriggerWindow && !drawerTriggerWindow.isDestroyed()) {
    drawerTriggerWindow.destroy();
  }
  drawerTriggerWindow = null;
}

function positionDrawerTrigger() {
  if (!drawerTriggerWindow || drawerTriggerWindow.isDestroyed()) return;
  const disp = getTargetDisplay(targetDisplayPref);
  const wa = disp.workArea;
  drawerTriggerWindow.setSize(RIBBON_W, RIBBON_H);
  const actualW = drawerTriggerWindow.getBounds().width || RIBBON_W;
  const actualH = drawerTriggerWindow.getBounds().height || RIBBON_H;
  drawerTriggerWindow.setBounds({
    x: wa.x + wa.width - actualW,
    y: wa.y + Math.round((wa.height - actualH) / 2),
    width: actualW,
    height: actualH
  });
}

let win32SetWindowPos;
function sendWindowToBottom(win) {
  if (process.platform !== 'win32' || !win || win.isDestroyed()) return;
  try {
    if (win32SetWindowPos === undefined) {
      const koffi = require('koffi');
      const user32 = koffi.load('user32.dll');
      win32SetWindowPos = user32.func('int SetWindowPos(uintptr_t hWnd, uintptr_t hWndInsertAfter, int X, int Y, int cx, int cy, uint32_t uFlags)');
    }
    if (!win32SetWindowPos) return;
    const handle = win.getNativeWindowHandle();
    const hwnd = handle.length >= 8 ? handle.readBigUInt64LE(0) : BigInt(handle.readUInt32LE(0));
    // HWND_BOTTOM (1), SWP_NOSIZE (0x0001) | SWP_NOMOVE (0x0002) | SWP_NOACTIVATE (0x0010)
    win32SetWindowPos(hwnd, 1n, 0, 0, 0, 0, 0x0013);
  } catch {
    win32SetWindowPos = null;
  }
}

function ensureDrawerTrigger() {
  if (currentLayoutMode !== 'right-drawer' || drawerPinned) {
    destroyDrawerTrigger();
    return;
  }
  const disp = getTargetDisplay(targetDisplayPref);
  const wa = disp.workArea;
  const x = wa.x + wa.width - RIBBON_W;
  const y = wa.y + Math.round((wa.height - RIBBON_H) / 2);
  if (!drawerTriggerWindow || drawerTriggerWindow.isDestroyed()) {
    drawerTriggerWindow = new BrowserWindow({
      x,
      y,
      width: RIBBON_W,
      height: RIBBON_H,
      minWidth: RIBBON_W,
      minHeight: RIBBON_H,
      useContentSize: true,
      show: false,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      hasShadow: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      focusable: false,
      alwaysOnTop: false,
      skipTaskbar: true,
      webPreferences: {
        preload: path.join(__dirname, 'trigger-preload.cjs'),
        nodeIntegration: false,
        contextIsolation: true
      }
    });
    drawerTriggerWindow.webContents.on('did-finish-load', () => {
      if (currentTriggerTheme && drawerTriggerWindow && !drawerTriggerWindow.isDestroyed()) {
        drawerTriggerWindow.webContents.send('trigger-theme', currentTriggerTheme);
      }
    });
    drawerTriggerWindow.loadFile(path.join(__dirname, 'trigger.html'));
    positionDrawerTrigger();
    drawerTriggerWindow.showInactive();
    sendWindowToBottom(drawerTriggerWindow);
    drawerTriggerWindow.on('closed', () => { drawerTriggerWindow = null; });
  } else {
    positionDrawerTrigger();
    if (!drawerTriggerWindow.isVisible()) drawerTriggerWindow.showInactive();
    sendWindowToBottom(drawerTriggerWindow);
  }
}

function openDrawer() {
  if (!mainWindow || mainWindow.isDestroyed() || currentLayoutMode !== 'right-drawer') return;
  clearDrawerTimers();
  if (drawerTriggerWindow && !drawerTriggerWindow.isDestroyed() && drawerTriggerWindow.isVisible()) {
    drawerTriggerWindow.hide();
  }
  mainWindow.setIgnoreMouseEvents(false);
  mainWindow.setAlwaysOnTop(true, 'floating');
  if (!mainWindow.isVisible()) mainWindow.showInactive();
  mainWindow.webContents.send('drawer-state', { open: true });
  startDrawerWatch();
}

function scheduleDrawerClose() {
  if (!mainWindow || mainWindow.isDestroyed() || currentLayoutMode !== 'right-drawer') return;
  if (drawerPinned || drawerLocked) return;
  if (!drawerWatchTimer) startDrawerWatch();
}

ipcMain.on('drawer-trigger-enter', (event) => {
  if (!drawerTriggerWindow || drawerTriggerWindow.isDestroyed()) return;
  if (event.sender.id !== drawerTriggerWindow.webContents.id) return;
  openDrawer();
});

function setupDisplayWatchers() {
  const onDisplayChange = () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('displays-changed', getDisplayList());
      if (currentLayoutMode === 'island') {
        island.refreshDisplay();
      } else if (['right-drawer', 'slim-rail'].includes(currentLayoutMode)) {
        setLayoutMode(currentLayoutMode, targetDisplayPref);
      }
    }
  };
  screen.on('display-added', onDisplayChange);
  screen.on('display-removed', onDisplayChange);
  screen.on('display-metrics-changed', onDisplayChange);
}

function setLayoutMode(mode, displayId) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const nextMode = mode === 'top-bar' ? 'right-dock' : mode;
  if (!LAYOUT_MODES.has(nextMode)) return currentLayoutMode;
  const previousMode = currentLayoutMode;
  if (nextMode === 'island' && previousMode !== 'island') saveCurrentBounds();
  currentLayoutMode = nextMode;
  if (typeof displayId === 'string' && displayId) targetDisplayPref = displayId;

  if (currentLayoutMode === 'island') {
    destroyDrawerTrigger();
    island.start();
    return currentLayoutMode;
  }
  if (previousMode === 'island') {
    island.stop();
    mainWindow.setAlwaysOnTop(requestedAlwaysOnTop);
  }

  const disp = getTargetDisplay(targetDisplayPref);
  const wa = disp.workArea;

  const computeDockWidth = () => {
    const savedBounds = loadSavedBounds();
    const currentBounds = previousMode === 'island' ? null : mainWindow.getBounds();
    const preferredWidth = (savedBounds && savedBounds.width >= 320 && savedBounds.width < wa.width)
      ? savedBounds.width
      : (currentBounds && currentBounds.width >= 320 && currentBounds.width < wa.width)
        ? currentBounds.width
        : Math.max(400, Math.round(wa.width / 3));
    return Math.min(wa.width - 50, Math.max(320, preferredWidth));
  };

  if (currentLayoutMode !== 'right-drawer') {
    mainWindow.setIgnoreMouseEvents(false);
  }

  if (currentLayoutMode === 'right-dock') {
    destroyDrawerTrigger();
    const dockWidth = computeDockWidth();
    mainWindow.setBounds({
      x: wa.x + wa.width - dockWidth,
      y: wa.y,
      width: dockWidth,
      height: wa.height
    });
    if (!mainWindow.isVisible()) mainWindow.show();
  } else if (currentLayoutMode === 'right-drawer') {
    const dockWidth = computeDockWidth();
    mainWindow.setBounds({
      x: wa.x + wa.width - dockWidth,
      y: wa.y,
      width: dockWidth,
      height: wa.height
    });
    mainWindow.setAlwaysOnTop(true, 'floating');
    if (drawerPinned) {
      destroyDrawerTrigger();
      if (!mainWindow.isVisible()) mainWindow.show();
      mainWindow.webContents.send('drawer-state', { open: true });
    } else {
      openDrawer();
    }
  } else if (currentLayoutMode === 'slim-rail') {
    destroyDrawerTrigger();
    const railWidth = 84;
    mainWindow.setBounds({
      x: wa.x + wa.width - railWidth,
      y: wa.y,
      width: railWidth,
      height: wa.height
    });
    if (!mainWindow.isVisible()) mainWindow.show();
  } else if (currentLayoutMode === 'floating-widget') {
    destroyDrawerTrigger();
    mainWindow.setBounds({
      x: wa.x + wa.width - 440,
      y: wa.y + 80,
      width: 400,
      height: Math.min(760, wa.height - 120)
    });
    if (!mainWindow.isVisible()) mainWindow.show();
  } else if (currentLayoutMode === 'full') {
    destroyDrawerTrigger();
    const fullWidth = Math.min(1200, wa.width - 60);
    const fullHeight = Math.min(850, wa.height - 60);
    mainWindow.setBounds({
      x: wa.x + Math.round((wa.width - fullWidth) / 2),
      y: wa.y + Math.round((wa.height - fullHeight) / 2),
      width: fullWidth,
      height: fullHeight
    });
    if (!mainWindow.isVisible()) mainWindow.show();
  }
  saveCurrentBounds();
  return currentLayoutMode;
}

// Arayüz dili (NEX-014): tepsi menüsü ve hata metinleri bu dile geçer
ipcMain.handle('set-language', (event, lang) => {
  if (!isTrustedSender(event)) return false;
  if (setLang(lang)) updateTrayMenu();
  return true;
});

ipcMain.handle('set-layout-mode', (event, mode, displayId) => {
  if (!isTrustedSender(event)) return;
  return setLayoutMode(mode, displayId);
});

ipcMain.handle('set-island-interaction', (event, locked, large) => {
  if (!isTrustedSender(event) || currentLayoutMode !== 'island') return;
  island.setInteraction(locked === true, large === true);
});

ipcMain.handle('get-displays', (event) => {
  if (!isTrustedSender(event)) return [];
  return getDisplayList();
});

ipcMain.handle('set-drawer-pinned', (event, pinned) => {
  if (!isTrustedSender(event)) return false;
  drawerPinned = Boolean(pinned);
  if (currentLayoutMode === 'right-drawer') {
    if (drawerPinned) {
      clearDrawerTimers();
      destroyDrawerTrigger();
      if (mainWindow && !mainWindow.isDestroyed()) {
        if (!mainWindow.isVisible()) mainWindow.show();
        mainWindow.webContents.send('drawer-state', { open: true });
      }
    } else {
      ensureDrawerTrigger();
    }
  }
  return drawerPinned;
});

ipcMain.handle('set-drawer-locked', (event, locked) => {
  if (!isTrustedSender(event)) return false;
  drawerLocked = Boolean(locked);
  if (drawerLocked) drawerLastInsideAt = Date.now();
  return drawerLocked;
});

ipcMain.handle('drawer-mouse-enter', (event) => {
  if (!isTrustedSender(event)) return;
  openDrawer();
});

ipcMain.handle('drawer-mouse-leave', (event) => {
  if (!isTrustedSender(event)) return;
  scheduleDrawerClose();
});

ipcMain.handle('set-trigger-theme', (event, theme) => {
  if (!isTrustedSender(event) || !theme || typeof theme !== 'object') return false;
  currentTriggerTheme = {
    bodyBg: String(theme.bodyBg || ''),
    cardBorder: String(theme.cardBorder || ''),
    accent: String(theme.accent || ''),
    textPrimary: String(theme.textPrimary || ''),
    isLight: Boolean(theme.isLight),
    bgAlpha: typeof theme.bgAlpha === 'number' ? theme.bgAlpha : undefined
  };
  if (drawerTriggerWindow && !drawerTriggerWindow.isDestroyed()) {
    drawerTriggerWindow.webContents.send('trigger-theme', currentTriggerTheme);
  }
  return true;
});

ipcMain.handle('get-auto-start', (event) => {
  if (!isTrustedSender(event)) return false;
  return getAutoStart();
});
ipcMain.handle('set-auto-start', (event, enable) => {
  if (!isTrustedSender(event)) return false;
  return setAutoStart(enable);
});
ipcMain.handle('set-skip-taskbar', (event, flag) => {
  if (!isTrustedSender(event)) return;
  if (mainWindow) mainWindow.setSkipTaskbar(Boolean(flag));
});
ipcMain.handle('toggle-window', (event) => {
  if (!isTrustedSender(event)) return;
  toggleWindow();
});

// 4. Always on Top Pinning
ipcMain.handle('set-always-on-top', (event, flag) => {
  if (!isTrustedSender(event)) return false;
  requestedAlwaysOnTop = Boolean(flag);
  if (mainWindow) {
    if (currentLayoutMode !== 'island') mainWindow.setAlwaysOnTop(requestedAlwaysOnTop);
    return mainWindow.isAlwaysOnTop();
  }
  return false;
});

// 5. Frameless Window Controls (Minimize, Close)
ipcMain.handle('window-control', (event, action) => {
  if (!isTrustedSender(event) || !mainWindow) return;
  saveCurrentBounds();
  if (action === 'minimize' || action === 'close') {
    if (!app.isQuitting) {
      if (currentLayoutMode === 'island') {
        if (action === 'minimize') island.pause();
        else island.close();
        return;
      }
      if (currentLayoutMode === 'right-drawer') {
        mainWindow.setIgnoreMouseEvents(true);
        mainWindow.webContents.send('drawer-state', { open: false });
        ensureDrawerTrigger();
      }
      mainWindow.hide();
    }
    else if (action === 'close') mainWindow.close();
    else mainWindow.minimize();
  }
});

// 6. Dynamic Wallpaper Luminance Detection
function getWallpaperPath() {
  if (process.platform === 'win32') {
    const transcoded = path.join(process.env.APPDATA || '', 'Microsoft\\Windows\\Themes\\TranscodedWallpaper');
    if (fsSync.existsSync(transcoded)) return transcoded;
  }
  return null;
}

let cachedWallpaperLuma = { isDark: true, avgLuma: 110 };
let lastLumaCheck = 0;

function computeWallpaperLuminance() {
  const now = Date.now();
  if (now - lastLumaCheck < 2000) return cachedWallpaperLuma;
  lastLumaCheck = now;

  try {
    const wallpaperPath = getWallpaperPath();
    if (!wallpaperPath) return cachedWallpaperLuma;

    const img = nativeImage.createFromPath(wallpaperPath);
    if (img.isEmpty()) return cachedWallpaperLuma;

    const size = img.getSize();
    if (!size.width || !size.height) return cachedWallpaperLuma;

    let bounds = { x: Math.max(0, size.width - 500), y: 0, width: Math.min(500, size.width), height: size.height };
    if (mainWindow && !mainWindow.isDestroyed()) {
      const winBounds = mainWindow.getBounds();
      const primaryDisplay = screen.getPrimaryDisplay();
      const scaleX = size.width / primaryDisplay.bounds.width;
      const scaleY = size.height / primaryDisplay.bounds.height;
      bounds = {
        x: Math.max(0, Math.min(size.width - 10, Math.round(winBounds.x * scaleX))),
        y: Math.max(0, Math.min(size.height - 10, Math.round(winBounds.y * scaleY))),
        width: Math.max(10, Math.min(size.width, Math.round(winBounds.width * scaleX))),
        height: Math.max(10, Math.min(size.height, Math.round(winBounds.height * scaleY)))
      };
    }

    const crop = img.crop(bounds);
    const bmp = crop.toBitmap();
    let totalLuma = 0;
    let count = 0;
    const step = 32;
    for (let i = 0; i < bmp.length; i += 4 * step) {
      const b = bmp[i];
      const g = bmp[i + 1];
      const r = bmp[i + 2];
      totalLuma += (0.299 * r + 0.587 * g + 0.114 * b);
      count++;
    }
    const avgLuma = count > 0 ? totalLuma / count : 128;
    cachedWallpaperLuma = {
      isDark: avgLuma < 135,
      avgLuma: Math.round(avgLuma)
    };
  } catch (err) {
    console.error('Failed to compute wallpaper luminance:', err);
  }
  return cachedWallpaperLuma;
}

function notifyWallpaperLuminance() {
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents) {
    lastLumaCheck = 0;
    const luma = computeWallpaperLuminance();
    mainWindow.webContents.send('wallpaper-luminance-changed', luma);
  }
}

function setupWallpaperWatcher() {
  if (process.platform !== 'win32') return;
  try {
    const themesDir = path.join(process.env.APPDATA || '', 'Microsoft\\Windows\\Themes');
    if (fsSync.existsSync(themesDir)) {
      let debounceTimer = null;
      fsSync.watch(themesDir, () => {
        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          notifyWallpaperLuminance();
        }, 500);
      });
    }
  } catch (e) {
    console.warn('Wallpaper watcher setup skipped:', e);
  }
}

ipcMain.handle('get-wallpaper-luminance', (event) => {
  if (!isTrustedSender(event)) return { isDark: true, avgLuma: 128 };
  return computeWallpaperLuminance();
});
