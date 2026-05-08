const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // App control methods
  quitApp: () => ipcRenderer.invoke('quit-app'),
  minimizeApp: () => ipcRenderer.invoke('minimize-app'),
  maximizeApp: () => ipcRenderer.invoke('maximize-app'),
  
  // System info methods
  getPlatform: () => process.platform,
  getVersion: () => process.env.npm_package_version,
  
  // File operations (if needed)
  saveFile: (data, filename) => ipcRenderer.invoke('save-file', data, filename),
  openFile: () => ipcRenderer.invoke('open-file'),
  
  // Notification methods
  showNotification: (title, body) => ipcRenderer.invoke('show-notification', title, body)
});

// Handle app events
window.addEventListener('DOMContentLoaded', () => {
  // Notify main process that renderer is ready
  ipcRenderer.send('renderer-ready');
});
