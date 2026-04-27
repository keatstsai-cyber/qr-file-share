const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopApp', {
  apiBase: process.env.QR_FILE_SHARE_API_BASE || 'http://127.0.0.1:8000',
  platform: process.platform,
  getTunnelStatus: () => ipcRenderer.invoke('cloudflare:status'),
  chooseCloudflaredExecutable: () => ipcRenderer.invoke('cloudflare:choose-executable'),
  startTunnel: (options) => ipcRenderer.invoke('cloudflare:start', options),
  stopTunnel: () => ipcRenderer.invoke('cloudflare:stop'),
  chooseDirectory: (defaultPath) => ipcRenderer.invoke('system:choose-directory', defaultPath),
  chooseDataFilePath: (defaultPath) => ipcRenderer.invoke('system:choose-data-file', defaultPath),
  openPath: (targetPath) => ipcRenderer.invoke('system:open-path', targetPath),
  onTunnelState: (callback) => {
    const handler = (_event, value) => callback(value);
    ipcRenderer.on('cloudflare:tunnel-state', handler);
    return () => ipcRenderer.removeListener('cloudflare:tunnel-state', handler);
  }
});
