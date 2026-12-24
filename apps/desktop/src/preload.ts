import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  printReceipt: () => ipcRenderer.invoke('print-receipt'),
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  isDesktop: true,
});
