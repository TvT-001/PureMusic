export type PlayMode = 'list-loop' | 'single-loop' | 'shuffle' | 'sequential';

export interface Track {
  id: string;
  filePath: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  coverPath?: string;
  customLrcPath?: string;
  addedAt: number;
}

export interface Playlist {
  id: string;
  name: string;
  trackIds: string[];
  createdAt: number;
}

export interface PlayerSettings {
  volume: number;
  muted: boolean;
  playMode: PlayMode;
  lastTrackId: string | null;
  lastQueueIds: string[];
  closeToTray: boolean;
}

export interface AppPersistedState {
  tracks: Track[];
  playlists: Playlist[];
  favoriteIds: string[];
  settings: PlayerSettings;
}

export interface LyricLine {
  time: number;
  text: string;
}

export interface LyricsPayload {
  raw: string;
  source: 'lrc-file' | 'embedded' | 'none';
  lrcPath?: string;
}

export interface ScanProgressPayload {
  current: number;
  total: number;
  currentFile: string;
}

export interface ImportResult {
  addedTracks: Track[];
  totalScanned: number;
  skippedDuplicates: number;
}

export interface PureMusicAPI {
  loadState: () => Promise<AppPersistedState>;
  saveState: (state: AppPersistedState) => Promise<boolean>;
  pickAndImportFiles: () => Promise<ImportResult | null>;
  pickAndImportFolder: () => Promise<ImportResult | null>;
  importPaths: (paths: string[]) => Promise<ImportResult>;
  checkFileExists: (filePath: string) => Promise<boolean>;
  getLyrics: (filePath: string, customLrcPath?: string) => Promise<LyricsPayload>;
  pickCustomLrc: () => Promise<string | null>;
  showItemInFolder: (filePath: string) => Promise<void>;
  windowMinimize: () => void;
  windowToggleMaximize: () => Promise<boolean>;
  windowClose: () => void;
  quitApp: () => void;
  syncPlaybackStateToTray: (info: {
    title: string;
    artist: string;
    isPlaying: boolean;
  }) => void;
  onScanProgress: (cb: (payload: ScanProgressPayload) => void) => () => void;
  onTrayCommand: (cb: (cmd: 'toggle-play' | 'prev' | 'next') => void) => () => void;
  onWindowMaximizedChange: (cb: (isMaximized: boolean) => void) => () => void;
}

declare global {
  interface Window {
    pureMusic: PureMusicAPI;
  }
}
