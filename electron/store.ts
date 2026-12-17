import fs from 'node:fs';
import path from 'node:path';
import type { AppPersistedState } from '../src/shared/types';

export const DEFAULT_STATE: AppPersistedState = {
  tracks: [],
  playlists: [],
  favoriteIds: [],
  settings: {
    volume: 0.8,
    muted: false,
    playMode: 'list-loop',
    lastTrackId: null,
    lastQueueIds: [],
    closeToTray: true,
  },
};

export class StateStore {
  private filePath: string;

  constructor(userDataDir: string) {
    fs.mkdirSync(userDataDir, { recursive: true });
    this.filePath = path.join(userDataDir, 'pure-music-state.json');
  }

  load(): AppPersistedState {
    try {
      if (!fs.existsSync(this.filePath)) {
        return structuredClone(DEFAULT_STATE);
      }
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<AppPersistedState>;
      return {
        tracks: Array.isArray(parsed.tracks) ? parsed.tracks : [],
        playlists: Array.isArray(parsed.playlists) ? parsed.playlists : [],
        favoriteIds: Array.isArray(parsed.favoriteIds) ? parsed.favoriteIds : [],
        settings: {
          ...DEFAULT_STATE.settings,
          ...(parsed.settings ?? {}),
        },
      };
    } catch {
      return structuredClone(DEFAULT_STATE);
    }
  }

  save(state: AppPersistedState): boolean {
    try {
      const dir = path.dirname(this.filePath);
      fs.mkdirSync(dir, { recursive: true });
      const tmpPath = `${this.filePath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf-8');
      fs.renameSync(tmpPath, this.filePath);
      return true;
    } catch {
      try {
        fs.writeFileSync(this.filePath, JSON.stringify(state, null, 2), 'utf-8');
        return true;
      } catch {
        return false;
      }
    }
  }
}
