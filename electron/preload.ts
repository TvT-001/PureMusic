import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type {
  AppPersistedState,
  PureMusicAPI,
  ScanProgressPayload,
} from '../src/shared/types';

const api: PureMusicAPI & { getPathForFile?: (file: File) => string } = {
  loadState: () => ipcRenderer.invoke('state:load'),
  saveState: (state: AppPersistedState) => ipcRenderer.invoke('state:save', state),
  pickAndImportFiles: () => ipcRenderer.invoke('library:pick-files'),
  pickAndImportFolder: () => ipcRenderer.invoke('library:pick-folder'),
  importPaths: (paths: string[]) => ipcRenderer.invoke('library:import-paths', paths),
  checkFileExists: (filePath: string) => ipcRenderer.invoke('library:check-exists', filePath),
  getLyrics: (filePath: string, customLrcPath?: string) =>
    ipcRenderer.invoke('library:get-lyrics', filePath, customLrcPath),
  pickCustomLrc: () => ipcRenderer.invoke('library:pick-lrc'),
  showItemInFolder: (filePath: string) => ipcRenderer.invoke('shell:show-in-folder', filePath),
  windowMinimize: () => ipcRenderer.send('window:minimize'),
  windowToggleMaximize: () => ipcRenderer.invoke('window:toggle-maximize'),
  windowClose: () => ipcRenderer.send('window:close'),
  quitApp: () => ipcRenderer.send('app:quit'),
  syncPlaybackStateToTray: (info) => ipcRenderer.send('tray:sync-playback', info),
  onScanProgress: (cb: (payload: ScanProgressPayload) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, payload: ScanProgressPayload) =>
      cb(payload);
    ipcRenderer.on('library:scan-progress', handler);
    return () => ipcRenderer.removeListener('library:scan-progress', handler);
  },
  onTrayCommand: (cb: (cmd: 'toggle-play' | 'prev' | 'next') => void) => {
    const handler = (
      _event: Electron.IpcRendererEvent,
      cmd: 'toggle-play' | 'prev' | 'next'
    ) => cb(cmd);
    ipcRenderer.on('tray:command', handler);
    return () => ipcRenderer.removeListener('tray:command', handler);
  },
  onWindowMaximizedChange: (cb: (isMaximized: boolean) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, isMaximized: boolean) =>
      cb(isMaximized);
    ipcRenderer.on('window:maximized-changed', handler);
    return () => ipcRenderer.removeListener('window:maximized-changed', handler);
  },
  getPathForFile: (file: File) => {
    try {
      return webUtils.getPathForFile(file);
    } catch {
      return (file as unknown as { path?: string }).path || '';
    }
  },
};

contextBridge.exposeInMainWorld('pureMusic', api);
