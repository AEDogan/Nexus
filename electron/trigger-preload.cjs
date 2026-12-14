const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('triggerAPI', {
  enter: () => ipcRenderer.send('drawer-trigger-enter'),
  onTheme: (cb) => {
    const listener = (_e, theme) => cb(theme);
    ipcRenderer.on('trigger-theme', listener);
    return () => ipcRenderer.removeListener('trigger-theme', listener);
  }
});
