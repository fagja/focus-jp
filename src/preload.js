const { contextBridge, ipcRenderer } = require('electron');

// APIをウィンドウオブジェクトに安全に公開
contextBridge.exposeInMainWorld('focusAPI', {
  startFocus: (duration, blockOptions) => {
    ipcRenderer.send('start-focus', { duration, blockOptions });
  },
  stopFocus: () => {
    ipcRenderer.send('stop-focus');
  },
  openSettings: () => {
    ipcRenderer.send('open-settings');
  },
  getSettings: () => {
    return ipcRenderer.sendSync('get-settings');
  },
  saveSettings: (settings) => {
    ipcRenderer.send('settings-updated', settings);
  },
  openLicense: () => {
    ipcRenderer.send('open-license');
  },
  onFocusStarted: (callback) => {
    ipcRenderer.on('focus-started', () => callback());
  },
  onFocusStopped: (callback) => {
    ipcRenderer.on('focus-stopped', () => callback());
  },
  onFocusCompleted: (callback) => {
    ipcRenderer.on('focus-completed', () => callback());
  },
  onFocusError: (callback) => {
    ipcRenderer.on('focus-error', (_, error) => callback(error));
  }
});
