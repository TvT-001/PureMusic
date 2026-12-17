import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  protocol,
  shell,
  Tray,
} from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { StateStore } from './store';
import {
  AUDIO_EXTENSIONS,
  collectAudioFiles,
  loadLyricsForTrack,
  scanAudioFiles,
} from './scanner';
import type { AppPersistedState, ImportResult } from '../src/shared/types';

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'puremedia',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      corsEnabled: true,
    },
  },
]);

const MIME_MAP: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.flac': 'audio/flac',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.wma': 'audio/x-ms-wma',
  '.webm': 'audio/webm',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let store: StateStore;
let currentState: AppPersistedState;
let isQuitting = false;
let hasShownTrayHint = false;
let trayPlaybackInfo = {
  title: '纯白音乐',
  artist: '',
  isPlaying: false,
};

function resolveResourcePath(relPath: string): string {
  const candidates = [
    path.join(app.getAppPath(), relPath),
    path.join(__dirname, '..', relPath),
    path.join(process.resourcesPath || '', relPath),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return candidates[0];
}

function registerMediaProtocol() {
  protocol.handle('puremedia', async (request) => {
    try {
      const url = new URL(request.url);
      const filePath = url.searchParams.get('path');
      if (!filePath || !fs.existsSync(filePath)) {
        return new Response('File not found', { status: 404 });
      }

      const stat = fs.statSync(filePath);
      if (!stat.isFile()) {
        return new Response('Not a file', { status: 404 });
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_MAP[ext] || 'application/octet-stream';
      const totalSize = stat.size;
      const rangeHeader = request.headers.get('range') || request.headers.get('Range');

      let start = 0;
      let end = totalSize > 0 ? totalSize - 1 : 0;
      let isPartial = false;

      if (rangeHeader && totalSize > 0) {
        const match = rangeHeader.match(/bytes=(\d*)-(\d*)/);
        if (match) {
          isPartial = true;
          start = match[1] ? parseInt(match[1], 10) : 0;
          end = match[2] ? parseInt(match[2], 10) : totalSize - 1;
          if (start >= totalSize || start > end) {
            return new Response(null, {
              status: 416,
              headers: {
                'Content-Range': `bytes */${totalSize}`,
              },
            });
          }
          end = Math.min(end, totalSize - 1);
        }
      }

      const chunkSize = totalSize === 0 ? 0 : end - start + 1;
      const nodeStream =
        totalSize === 0
          ? null
          : fs.createReadStream(filePath, {
              start,
              end,
            });

      const webStream = new ReadableStream<Uint8Array>({
        start(controller) {
          if (!nodeStream) {
            controller.close();
            return;
          }
          let closed = false;
          nodeStream.on('data', (chunk: Buffer | string) => {
            if (closed) return;
            try {
              const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
              controller.enqueue(new Uint8Array(buf));
            } catch {
              closed = true;
              nodeStream.destroy();
            }
          });
          nodeStream.on('end', () => {
            if (closed) return;
            closed = true;
            try {
              controller.close();
            } catch {
              // Ignore
            }
          });
          nodeStream.on('error', (err) => {
            if (closed) return;
            closed = true;
            try {
              controller.error(err);
            } catch {
              // Ignore
            }
          });
        },
        cancel() {
          nodeStream?.destroy();
        },
      });

      const headers: Record<string, string> = {
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
        'Content-Length': String(chunkSize),
      };

      if (ext === '.jpg' || ext === '.jpeg' || ext === '.png' || ext === '.webp') {
        headers['Cache-Control'] = 'public, max-age=86400';
      }

      if (isPartial) {
        headers['Content-Range'] = `bytes ${start}-${end}/${totalSize}`;
        return new Response(webStream, { status: 206, headers });
      }

      return new Response(webStream, { status: 200, headers });
    } catch {
      return new Response('Internal error', { status: 500 });
    }
  });
}

function updateTrayMenu() {
  if (!tray) return;

  const songLabel = trayPlaybackInfo.artist
    ? `${trayPlaybackInfo.title} - ${trayPlaybackInfo.artist}`
    : trayPlaybackInfo.title;

  tray.setToolTip(`纯白音乐 · ${songLabel}`);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: songLabel.length > 28 ? `${songLabel.slice(0, 28)}...` : songLabel,
      enabled: false,
    },
    { type: 'separator' },
    {
      label: trayPlaybackInfo.isPlaying ? '暂停播放' : '开始播放',
      click: () => mainWindow?.webContents.send('tray:command', 'toggle-play'),
    },
    {
      label: '上一首',
      click: () => mainWindow?.webContents.send('tray:command', 'prev'),
    },
    {
      label: '下一首',
      click: () => mainWindow?.webContents.send('tray:command', 'next'),
    },
    { type: 'separator' },
    {
      label: '显示主窗口',
      click: () => {
        if (!mainWindow) return;
        mainWindow.show();
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.focus();
      },
    },
    {
      label: '退出纯白音乐',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
}

function setupTray() {
  const iconPath =
    process.platform === 'win32'
      ? resolveResourcePath('resources/icon.ico')
      : resolveResourcePath('resources/tray.png');

  const image = fs.existsSync(iconPath)
    ? nativeImage.createFromPath(iconPath)
    : nativeImage.createEmpty();

  tray = new Tray(image);
  tray.on('click', () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible() && !mainWindow.isMinimized()) {
      mainWindow.focus();
    } else {
      mainWindow.show();
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
  tray.on('double-click', () => {
    if (!mainWindow) return;
    mainWindow.show();
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  updateTrayMenu();
}

function createMainWindow() {
  const iconPath = resolveResourcePath('resources/icon.ico');

  mainWindow = new BrowserWindow({
    width: 1080,
    height: 720,
    minWidth: 880,
    minHeight: 580,
    frame: false,
    backgroundColor: '#FFFFFF',
    title: '纯白音乐',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('window:maximized-changed', true);
  });

  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('window:maximized-changed', false);
  });

  mainWindow.on('close', (e) => {
    if (!isQuitting && currentState?.settings?.closeToTray !== false) {
      e.preventDefault();
      mainWindow?.hide();
      if (!hasShownTrayHint && tray && process.platform === 'win32') {
        hasShownTrayHint = true;
        try {
          tray.displayBalloon({
            title: '纯白音乐已在后台运行',
            content: '点击右下角托盘图标可恢复主窗口，右键可彻底退出。',
            iconType: 'none',
          });
        } catch {
          // Ignore balloon errors
        }
      }
    }
  });

  const indexHtml = path.join(__dirname, '..', 'dist', 'index.html');
  mainWindow.loadFile(indexHtml);
}

async function performImport(inputPaths: string[]): Promise<ImportResult> {
  const audioFiles = collectAudioFiles(inputPaths);
  if (audioFiles.length === 0) {
    return { addedTracks: [], totalScanned: 0, skippedDuplicates: 0 };
  }

  const coversDir = path.join(app.getPath('userData'), 'covers');
  const existingIds = new Set(currentState.tracks.map((t) => t.id));

  const { addedTracks, skippedDuplicates } = await scanAudioFiles(
    audioFiles,
    coversDir,
    existingIds,
    (progress) => {
      mainWindow?.webContents.send('library:scan-progress', progress);
    }
  );

  if (addedTracks.length > 0) {
    currentState.tracks = [...addedTracks, ...currentState.tracks];
    store.save(currentState);
  }

  return {
    addedTracks,
    totalScanned: audioFiles.length,
    skippedDuplicates,
  };
}

function registerIpcHandlers() {
  ipcMain.handle('state:load', () => {
    currentState = store.load();
    return currentState;
  });

  ipcMain.handle('state:save', (_event, nextState: AppPersistedState) => {
    currentState = nextState;
    return store.save(currentState);
  });

  ipcMain.handle('library:pick-files', async () => {
    if (!mainWindow) return null;
    const exts = Array.from(AUDIO_EXTENSIONS).map((e) => e.slice(1));
    const res = await dialog.showOpenDialog(mainWindow, {
      title: '选择本地音乐文件',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: '音频文件', extensions: exts }],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    return performImport(res.filePaths);
  });

  ipcMain.handle('library:pick-folder', async () => {
    if (!mainWindow) return null;
    const res = await dialog.showOpenDialog(mainWindow, {
      title: '选择音乐所在的文件夹（自动扫描子文件夹）',
      properties: ['openDirectory', 'multiSelections'],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    return performImport(res.filePaths);
  });

  ipcMain.handle('library:import-paths', async (_event, paths: string[]) => {
    if (!Array.isArray(paths) || paths.length === 0) {
      return { addedTracks: [], totalScanned: 0, skippedDuplicates: 0 };
    }
    return performImport(paths);
  });

  ipcMain.handle('library:check-exists', (_event, filePath: string) => {
    try {
      return Boolean(filePath && fs.existsSync(filePath));
    } catch {
      return false;
    }
  });

  ipcMain.handle(
    'library:get-lyrics',
    async (_event, filePath: string, customLrcPath?: string) => {
      return loadLyricsForTrack(filePath, customLrcPath);
    }
  );

  ipcMain.handle('library:pick-lrc', async () => {
    if (!mainWindow) return null;
    const res = await dialog.showOpenDialog(mainWindow, {
      title: '选择 .lrc 歌词文件',
      properties: ['openFile'],
      filters: [{ name: '歌词文件', extensions: ['lrc', 'txt'] }],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    return res.filePaths[0];
  });

  ipcMain.handle('shell:show-in-folder', (_event, filePath: string) => {
    if (filePath && fs.existsSync(filePath)) {
      shell.showItemInFolder(filePath);
    }
  });

  ipcMain.on('window:minimize', () => {
    mainWindow?.minimize();
  });

  ipcMain.handle('window:toggle-maximize', () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
      return false;
    }
    mainWindow.maximize();
    return true;
  });

  ipcMain.on('window:close', () => {
    mainWindow?.close();
  });

  ipcMain.on('app:quit', () => {
    isQuitting = true;
    app.quit();
  });

  ipcMain.on('tray:sync-playback', (_event, info) => {
    if (info && typeof info === 'object') {
      trayPlaybackInfo = {
        title: info.title || '纯白音乐',
        artist: info.artist || '',
        isPlaying: Boolean(info.isPlaying),
      };
      updateTrayMenu();
    }
  });
}

const gotSingleLock = app.requestSingleInstanceLock();
if (!gotSingleLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (!mainWindow.isVisible()) mainWindow.show();
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    store = new StateStore(app.getPath('userData'));
    currentState = store.load();
    registerMediaProtocol();
    registerIpcHandlers();
    setupTray();
    createMainWindow();
  });

  app.on('before-quit', () => {
    isQuitting = true;
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
