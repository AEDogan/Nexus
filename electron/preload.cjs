const { contextBridge, ipcRenderer, webUtils } = require('electron');

// Ana süreçten additionalArguments ile gelen Windows dil tercihleri ve bölge biçimi (NEX-014)
function argValue(name) {
  const prefix = `--${name}=`;
  const hit = (process.argv || []).find((a) => typeof a === 'string' && a.startsWith(prefix));
  if (!hit) return '';
  try { return decodeURIComponent(hit.slice(prefix.length)); } catch { return ''; }
}
let systemLanguages = [];
try {
  const parsed = JSON.parse(argValue('nexus-langs') || '[]');
  if (Array.isArray(parsed)) systemLanguages = parsed.filter((x) => typeof x === 'string').slice(0, 20);
} catch { /* yok say */ }
const systemLocale = argValue('nexus-locale');

contextBridge.exposeInMainWorld('electronAPI', {
  systemLanguages,
  systemLocale,
  setLanguage: (lang) => ipcRenderer.invoke('set-language', typeof lang === 'string' ? lang : ''),
  launchApp: (appConfig) => ipcRenderer.invoke('launch-app', appConfig),
  stopApp: (cfg) => ipcRenderer.invoke('stop-app', cfg),
  getRunningStates: (list) => ipcRenderer.invoke('get-running-states', list),
  onAppStatusChanged: (callback) => {
    const listener = (_event, val) => callback(val);
    ipcRenderer.on('app-status-changed', listener);
    return () => ipcRenderer.removeListener('app-status-changed', listener);
  },
  openLocation: (targetPath) => ipcRenderer.invoke('open-location', targetPath),
  getSystemStats: () => ipcRenderer.invoke('get-system-stats'),
  getSensorStats: () => ipcRenderer.invoke('get-sensor-stats'),
  setPowerTracking: (on) => ipcRenderer.invoke('set-power-tracking', on === true),
  getFileIcon: (targetPath) => ipcRenderer.invoke('get-file-icon', targetPath),
  getFileInfo: (targetPath) => ipcRenderer.invoke('get-file-info', targetPath),
  getPathForFile: (file) => {
    try {
      if (webUtils && typeof webUtils.getPathForFile === 'function') {
        return webUtils.getPathForFile(file);
      }
    } catch {
      // fallback
    }
    return file?.path || '';
  },
  scanShortcuts: (opts) => ipcRenderer.invoke('scan-shortcuts', opts),
  selectFile: () => ipcRenderer.invoke('select-file'),
  selectFolder: () => ipcRenderer.invoke('select-folder'),
  setLayoutMode: (mode, displayId) => ipcRenderer.invoke('set-layout-mode', mode, displayId),
  getDisplays: () => ipcRenderer.invoke('get-displays'),
  setDrawerPinned: (pinned) => ipcRenderer.invoke('set-drawer-pinned', pinned === true),
  setDrawerLocked: (locked) => ipcRenderer.invoke('set-drawer-locked', locked === true),
  drawerMouseEnter: () => ipcRenderer.invoke('drawer-mouse-enter'),
  drawerMouseLeave: () => ipcRenderer.invoke('drawer-mouse-leave'),
  setTriggerTheme: (theme) => ipcRenderer.invoke('set-trigger-theme', theme),
  onDrawerState: (callback) => {
    const listener = (_event, val) => callback(val);
    ipcRenderer.on('drawer-state', listener);
    return () => ipcRenderer.removeListener('drawer-state', listener);
  },
  setIslandInteraction: (locked, large) => ipcRenderer.invoke('set-island-interaction', locked, large),
  onIslandState: (callback) => {
    const listener = (_event, state) => callback(state);
    ipcRenderer.on('island-state', listener);
    return () => ipcRenderer.removeListener('island-state', listener);
  },
  onDisplaysChanged: (callback) => {
    const listener = (_event, val) => callback(val);
    ipcRenderer.on('displays-changed', listener);
    return () => ipcRenderer.removeListener('displays-changed', listener);
  },
  setAlwaysOnTop: (flag) => ipcRenderer.invoke('set-always-on-top', flag),
  getAutoStart: () => ipcRenderer.invoke('get-auto-start'),
  setAutoStart: (enable) => ipcRenderer.invoke('set-auto-start', enable),
  setSkipTaskbar: (flag) => ipcRenderer.invoke('set-skip-taskbar', flag),
  toggleWindow: () => ipcRenderer.invoke('toggle-window'),
  windowControl: (action) => ipcRenderer.invoke('window-control', action),
  getWallpaperLuminance: () => ipcRenderer.invoke('get-wallpaper-luminance'),
  onWallpaperLuminanceChanged: (callback) => {
    const listener = (_event, val) => callback(val);
    ipcRenderer.on('wallpaper-luminance-changed', listener);
    return () => ipcRenderer.removeListener('wallpaper-luminance-changed', listener);
  }
});
