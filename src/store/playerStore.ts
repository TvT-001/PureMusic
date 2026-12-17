import { computed, reactive } from 'vue';
import type {
  AppPersistedState,
  ImportResult,
  LyricLine,
  Playlist,
  PlayMode,
  ScanProgressPayload,
  Track,
} from '../shared/types';
import {
  buildPlayOrder,
  getNextTrackId,
  getPrevTrackId,
  nextPlayMode,
  PLAY_MODE_LABELS,
} from '../shared/playbackQueue';
import { findActiveLyricIndex, parseLyrics } from '../shared/lrc';

export type NavTarget =
  | { type: 'all' }
  | { type: 'favorites' }
  | { type: 'playlist'; playlistId: string };

const audio = new Audio();
audio.preload = 'auto';

export const store = reactive({
  initialized: false,
  tracks: [] as Track[],
  playlists: [] as Playlist[],
  favoriteIds: [] as string[],
  activeNav: { type: 'all' } as NavTarget,
  searchQuery: '',

  currentTrackId: null as string | null,
  originQueueIds: [] as string[],
  playOrderIds: [] as string[],
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  isSeeking: false,
  volume: 0.8,
  muted: false,
  playMode: 'list-loop' as PlayMode,
  closeToTray: true,

  lyricsOpen: false,
  queueOpen: false,
  lyricsLines: [] as LyricLine[],
  lyricsSynced: false,
  lyricsSource: 'none' as 'lrc-file' | 'embedded' | 'none',

  scanProgress: null as ScanProgressPayload | null,
  isImporting: false,
  toastText: '',
  isMaximized: false,
});

let toastTimer: ReturnType<typeof setTimeout> | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let consecutiveMissingSkips = 0;

export function showToast(msg: string, durationMs = 2400) {
  store.toastText = msg;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    store.toastText = '';
  }, durationMs);
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getCoverUrl(coverPath?: string): string {
  if (!coverPath) return '';
  return `puremedia://local/cover?path=${encodeURIComponent(coverPath)}`;
}

export function getAudioUrl(filePath: string): string {
  return `puremedia://local/audio?path=${encodeURIComponent(filePath)}`;
}

export const trackMap = computed(() => {
  const m = new Map<string, Track>();
  for (const t of store.tracks) {
    m.set(t.id, t);
  }
  return m;
});

export const favoriteSet = computed(() => new Set(store.favoriteIds));

export const currentTrack = computed<Track | null>(() => {
  if (!store.currentTrackId) return null;
  return trackMap.value.get(store.currentTrackId) || null;
});

export const activePlaylist = computed<Playlist | null>(() => {
  if (store.activeNav.type !== 'playlist') return null;
  const pid = store.activeNav.playlistId;
  return store.playlists.find((p) => p.id === pid) || null;
});

export const viewBaseTracks = computed<Track[]>(() => {
  if (store.activeNav.type === 'all') {
    return store.tracks;
  }
  if (store.activeNav.type === 'favorites') {
    const fav = favoriteSet.value;
    return store.tracks.filter((t) => fav.has(t.id));
  }
  const pl = activePlaylist.value;
  if (!pl) return [];
  const map = trackMap.value;
  return pl.trackIds.map((id) => map.get(id)).filter((t): t is Track => Boolean(t));
});

export const visibleTracks = computed<Track[]>(() => {
  const q = store.searchQuery.trim().toLowerCase();
  if (!q) return viewBaseTracks.value;
  return viewBaseTracks.value.filter(
    (t) =>
      t.title.toLowerCase().includes(q) ||
      t.artist.toLowerCase().includes(q) ||
      t.album.toLowerCase().includes(q)
  );
});

export const queueTracks = computed<Track[]>(() => {
  const map = trackMap.value;
  return store.playOrderIds.map((id) => map.get(id)).filter((t): t is Track => Boolean(t));
});

export const activeLyricIndex = computed<number>(() => {
  if (!store.lyricsSynced || store.lyricsLines.length === 0) return -1;
  return findActiveLyricIndex(store.lyricsLines, store.currentTime);
});

function serializeState(): AppPersistedState {
  return {
    tracks: JSON.parse(JSON.stringify(store.tracks)),
    playlists: JSON.parse(JSON.stringify(store.playlists)),
    favoriteIds: [...store.favoriteIds],
    settings: {
      volume: store.volume,
      muted: store.muted,
      playMode: store.playMode,
      lastTrackId: store.currentTrackId,
      lastQueueIds: [...store.originQueueIds],
      closeToTray: store.closeToTray,
    },
  };
}

export function scheduleSave() {
  if (!store.initialized) return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    window.pureMusic?.saveState(serializeState());
  }, 250);
}

function syncTray() {
  const t = currentTrack.value;
  window.pureMusic?.syncPlaybackStateToTray({
    title: t ? t.title : '纯白音乐',
    artist: t ? t.artist : '',
    isPlaying: store.isPlaying,
  });
}

export async function refreshLyrics() {
  const t = currentTrack.value;
  if (!t) {
    store.lyricsLines = [];
    store.lyricsSynced = false;
    store.lyricsSource = 'none';
    return;
  }

  try {
    const res = await window.pureMusic.getLyrics(t.filePath, t.customLrcPath);
    store.lyricsSource = res.source;
    if (res.raw) {
      const parsed = parseLyrics(res.raw);
      store.lyricsLines = parsed.lines;
      store.lyricsSynced = parsed.synced;
    } else {
      store.lyricsLines = [];
      store.lyricsSynced = false;
    }
  } catch {
    store.lyricsLines = [];
    store.lyricsSynced = false;
    store.lyricsSource = 'none';
  }
}

export async function bindCustomLrcForCurrentTrack() {
  const t = currentTrack.value;
  if (!t) return;
  const picked = await window.pureMusic.pickCustomLrc();
  if (!picked) return;
  t.customLrcPath = picked;
  scheduleSave();
  await refreshLyrics();
  showToast('已关联歌词文件');
}

export async function loadAndPlayTrack(trackId: string, autoPlay = true) {
  const track = trackMap.value.get(trackId);
  if (!track) return;

  const exists = await window.pureMusic.checkFileExists(track.filePath);
  if (!exists) {
    consecutiveMissingSkips++;
    showToast(`本地文件不存在或已移动：《${track.title}》`);
    if (consecutiveMissingSkips < store.playOrderIds.length) {
      const nextId = getNextTrackId(store.playOrderIds, trackId, 'list-loop', 'manual');
      if (nextId && nextId !== trackId) {
        await loadAndPlayTrack(nextId, autoPlay);
        return;
      }
    }
    consecutiveMissingSkips = 0;
    store.isPlaying = false;
    syncTray();
    return;
  }

  consecutiveMissingSkips = 0;
  store.currentTrackId = track.id;
  store.currentTime = 0;
  store.duration = track.duration || 0;

  audio.src = getAudioUrl(track.filePath);
  audio.volume = store.muted ? 0 : store.volume;

  refreshLyrics();
  scheduleSave();

  if (autoPlay) {
    try {
      await audio.play();
      store.isPlaying = true;
    } catch {
      store.isPlaying = false;
    }
  } else {
    store.isPlaying = false;
  }

  syncTray();
}

export async function playFromList(list: Track[], startTrack?: Track) {
  if (list.length === 0) return;
  const target = startTrack || list[0];
  const ids = list.map((t) => t.id);
  store.originQueueIds = ids;
  store.playOrderIds = buildPlayOrder(
    ids,
    store.playMode,
    store.playMode === 'shuffle' && startTrack ? target.id : null
  );

  const firstId = startTrack ? target.id : store.playOrderIds[0];
  await loadAndPlayTrack(firstId, true);
}

export async function togglePlay() {
  if (!currentTrack.value) {
    if (visibleTracks.value.length > 0) {
      await playFromList(visibleTracks.value);
    } else if (store.tracks.length > 0) {
      await playFromList(store.tracks);
    }
    return;
  }

  if (store.isPlaying) {
    audio.pause();
    store.isPlaying = false;
  } else {
    if (!audio.src) {
      await loadAndPlayTrack(currentTrack.value.id, true);
      return;
    }
    try {
      await audio.play();
      store.isPlaying = true;
    } catch {
      await loadAndPlayTrack(currentTrack.value.id, true);
    }
  }
  syncTray();
}

export async function playNext(trigger: 'auto' | 'manual' = 'manual') {
  if (store.playOrderIds.length === 0 && store.tracks.length > 0) {
    await playFromList(store.tracks);
    return;
  }
  const nextId = getNextTrackId(
    store.playOrderIds,
    store.currentTrackId,
    store.playMode,
    trigger
  );
  if (!nextId) {
    // End of sequential list
    audio.pause();
    audio.currentTime = 0;
    store.currentTime = 0;
    store.isPlaying = false;
    syncTray();
    return;
  }
  if (nextId === store.currentTrackId && trigger === 'auto') {
    audio.currentTime = 0;
    try {
      await audio.play();
      store.isPlaying = true;
    } catch {
      store.isPlaying = false;
    }
    syncTray();
    return;
  }
  await loadAndPlayTrack(nextId, true);
}

export async function playPrev() {
  if (store.playOrderIds.length === 0) return;
  if (audio.currentTime > 3.5) {
    audio.currentTime = 0;
    store.currentTime = 0;
    return;
  }
  const prevId = getPrevTrackId(store.playOrderIds, store.currentTrackId);
  if (prevId) {
    await loadAndPlayTrack(prevId, true);
  }
}

export function cyclePlayMode() {
  store.playMode = nextPlayMode(store.playMode);
  store.playOrderIds = buildPlayOrder(
    store.originQueueIds,
    store.playMode,
    store.currentTrackId
  );
  scheduleSave();
  showToast(`已切换为：${PLAY_MODE_LABELS[store.playMode]}`);
}

export function seekTo(timeSec: number) {
  const clamped = Math.max(0, Math.min(timeSec, store.duration || audio.duration || 0));
  audio.currentTime = clamped;
  store.currentTime = clamped;
}

export function setVolume(val: number) {
  const clamped = Math.max(0, Math.min(1, val));
  store.volume = clamped;
  if (clamped > 0 && store.muted) {
    store.muted = false;
  }
  audio.volume = store.muted ? 0 : clamped;
  scheduleSave();
}

export function toggleMute() {
  store.muted = !store.muted;
  audio.volume = store.muted ? 0 : store.volume;
  scheduleSave();
}

export function toggleFavorite(trackId: string) {
  const idx = store.favoriteIds.indexOf(trackId);
  if (idx >= 0) {
    store.favoriteIds.splice(idx, 1);
  } else {
    store.favoriteIds.unshift(trackId);
  }
  scheduleSave();
}

export function createPlaylist(name: string, initialTrackIds: string[] = []): Playlist | null {
  const trimmed = name.trim();
  if (!trimmed) return null;
  const pl: Playlist = {
    id: `pl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: trimmed,
    trackIds: [...new Set(initialTrackIds)],
    createdAt: Date.now(),
  };
  store.playlists.push(pl);
  scheduleSave();
  showToast(`已创建歌单「${pl.name}」`);
  return pl;
}

export function renamePlaylist(playlistId: string, newName: string) {
  const trimmed = newName.trim();
  if (!trimmed) return;
  const pl = store.playlists.find((p) => p.id === playlistId);
  if (!pl) return;
  pl.name = trimmed;
  scheduleSave();
  showToast('已修改歌单名称');
}

export function deletePlaylist(playlistId: string) {
  const idx = store.playlists.findIndex((p) => p.id === playlistId);
  if (idx < 0) return;
  const name = store.playlists[idx].name;
  store.playlists.splice(idx, 1);
  if (store.activeNav.type === 'playlist' && store.activeNav.playlistId === playlistId) {
    store.activeNav = { type: 'all' };
  }
  scheduleSave();
  showToast(`已删除歌单「${name}」`);
}

export function addTracksToPlaylist(playlistId: string, trackIds: string[]) {
  const pl = store.playlists.find((p) => p.id === playlistId);
  if (!pl) return;
  const existing = new Set(pl.trackIds);
  let added = 0;
  for (const id of trackIds) {
    if (!existing.has(id)) {
      pl.trackIds.push(id);
      existing.add(id);
      added++;
    }
  }
  scheduleSave();
  if (added > 0) {
    showToast(`已添加 ${added} 首歌曲到「${pl.name}」`);
  } else {
    showToast(`歌曲已在歌单「${pl.name}」中`);
  }
}

export function removeTrackFromPlaylist(playlistId: string, trackId: string) {
  const pl = store.playlists.find((p) => p.id === playlistId);
  if (!pl) return;
  pl.trackIds = pl.trackIds.filter((id) => id !== trackId);
  scheduleSave();
}

export function removeTrackFromLibrary(trackId: string) {
  store.tracks = store.tracks.filter((t) => t.id !== trackId);
  store.favoriteIds = store.favoriteIds.filter((id) => id !== trackId);
  for (const pl of store.playlists) {
    pl.trackIds = pl.trackIds.filter((id) => id !== trackId);
  }
  store.originQueueIds = store.originQueueIds.filter((id) => id !== trackId);
  store.playOrderIds = store.playOrderIds.filter((id) => id !== trackId);

  if (store.currentTrackId === trackId) {
    if (store.playOrderIds.length > 0) {
      loadAndPlayTrack(store.playOrderIds[0], store.isPlaying);
    } else {
      audio.pause();
      audio.removeAttribute('src');
      store.currentTrackId = null;
      store.isPlaying = false;
      store.currentTime = 0;
      store.duration = 0;
      syncTray();
    }
  }
  scheduleSave();
}

export function removeFromQueue(trackId: string) {
  store.originQueueIds = store.originQueueIds.filter((id) => id !== trackId);
  store.playOrderIds = store.playOrderIds.filter((id) => id !== trackId);
  if (store.currentTrackId === trackId) {
    if (store.playOrderIds.length > 0) {
      loadAndPlayTrack(store.playOrderIds[0], store.isPlaying);
    } else {
      audio.pause();
      store.currentTrackId = null;
      store.isPlaying = false;
      syncTray();
    }
  }
  scheduleSave();
}

export function clearQueue() {
  audio.pause();
  audio.removeAttribute('src');
  store.originQueueIds = [];
  store.playOrderIds = [];
  store.currentTrackId = null;
  store.isPlaying = false;
  store.currentTime = 0;
  store.duration = 0;
  syncTray();
  scheduleSave();
}

function applyImportResult(res: ImportResult | null, targetPlaylistId?: string) {
  store.isImporting = false;
  store.scanProgress = null;
  if (!res) return;

  if (res.addedTracks.length > 0) {
    store.tracks = [...res.addedTracks, ...store.tracks];
    if (targetPlaylistId) {
      addTracksToPlaylist(
        targetPlaylistId,
        res.addedTracks.map((t) => t.id)
      );
    }
    scheduleSave();
    showToast(
      res.skippedDuplicates > 0
        ? `成功导入 ${res.addedTracks.length} 首歌曲（已跳过 ${res.skippedDuplicates} 首重复）`
        : `成功导入 ${res.addedTracks.length} 首歌曲`
    );
  } else if (res.totalScanned === 0) {
    showToast('未发现支持的音频文件');
  } else {
    showToast(`所选 ${res.skippedDuplicates} 首歌曲已在曲库中`);
  }
}

export async function importFiles(targetPlaylistId?: string) {
  if (store.isImporting) return;
  store.isImporting = true;
  try {
    const res = await window.pureMusic.pickAndImportFiles();
    applyImportResult(res, targetPlaylistId);
  } catch {
    store.isImporting = false;
    store.scanProgress = null;
    showToast('导入失败，请重试');
  }
}

export async function importFolder(targetPlaylistId?: string) {
  if (store.isImporting) return;
  store.isImporting = true;
  try {
    const res = await window.pureMusic.pickAndImportFolder();
    applyImportResult(res, targetPlaylistId);
  } catch {
    store.isImporting = false;
    store.scanProgress = null;
    showToast('导入文件夹失败，请重试');
  }
}

export async function importDroppedPaths(paths: string[], targetPlaylistId?: string) {
  if (store.isImporting || paths.length === 0) return;
  store.isImporting = true;
  try {
    const res = await window.pureMusic.importPaths(paths);
    applyImportResult(res, targetPlaylistId);
  } catch {
    store.isImporting = false;
    store.scanProgress = null;
  }
}

export async function initPlayerStore() {
  audio.addEventListener('timeupdate', () => {
    if (!store.isSeeking) {
      store.currentTime = audio.currentTime || 0;
    }
  });

  audio.addEventListener('loadedmetadata', () => {
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      store.duration = audio.duration;
      const t = currentTrack.value;
      if (t && (!t.duration || Math.abs(t.duration - audio.duration) > 1)) {
        t.duration = audio.duration;
        scheduleSave();
      }
    }
  });

  audio.addEventListener('ended', () => {
    playNext('auto');
  });

  audio.addEventListener('error', () => {
    if (store.currentTrackId) {
      playNext('auto');
    }
  });

  const saved = await window.pureMusic.loadState();
  store.tracks = saved.tracks || [];
  store.playlists = saved.playlists || [];
  store.favoriteIds = saved.favoriteIds || [];
  store.volume = saved.settings?.volume ?? 0.8;
  store.muted = saved.settings?.muted ?? false;
  store.playMode = saved.settings?.playMode ?? 'list-loop';
  store.closeToTray = saved.settings?.closeToTray ?? true;

  const validIds = new Set(store.tracks.map((t) => t.id));
  const restoredQueue = (saved.settings?.lastQueueIds || []).filter((id) => validIds.has(id));
  store.originQueueIds =
    restoredQueue.length > 0 ? restoredQueue : store.tracks.map((t) => t.id);
  store.playOrderIds = buildPlayOrder(
    store.originQueueIds,
    store.playMode,
    saved.settings?.lastTrackId || null
  );

  store.initialized = true;

  if (saved.settings?.lastTrackId && validIds.has(saved.settings.lastTrackId)) {
    await loadAndPlayTrack(saved.settings.lastTrackId, false);
  } else {
    syncTray();
  }

  window.pureMusic.onScanProgress((p) => {
    store.scanProgress = p;
  });

  window.pureMusic.onTrayCommand((cmd) => {
    if (cmd === 'toggle-play') togglePlay();
    else if (cmd === 'prev') playPrev();
    else if (cmd === 'next') playNext('manual');
  });

  window.pureMusic.onWindowMaximizedChange((isMax) => {
    store.isMaximized = isMax;
  });
}
