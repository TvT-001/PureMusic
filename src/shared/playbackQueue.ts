import type { PlayMode } from './types';

export function buildPlayOrder(
  originQueue: string[],
  mode: PlayMode,
  anchorTrackId: string | null,
  rng: () => number = Math.random
): string[] {
  if (originQueue.length <= 1 || mode !== 'shuffle') {
    return [...originQueue];
  }

  const pool = originQueue.filter((id) => id !== anchorTrackId);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  if (anchorTrackId && originQueue.includes(anchorTrackId)) {
    return [anchorTrackId, ...pool];
  }
  return pool;
}

export function getNextTrackId(
  playOrder: string[],
  currentId: string | null,
  mode: PlayMode,
  trigger: 'auto' | 'manual'
): string | null {
  if (playOrder.length === 0) return null;

  const idx = currentId ? playOrder.indexOf(currentId) : -1;
  if (idx === -1) {
    return playOrder[0];
  }

  if (mode === 'single-loop' && trigger === 'auto') {
    return currentId;
  }

  if (mode === 'sequential') {
    if (idx + 1 < playOrder.length) {
      return playOrder[idx + 1];
    }
    // Natural end of sequential playback stops; manual click wraps to start
    return trigger === 'manual' ? playOrder[0] : null;
  }

  // list-loop, shuffle, or manual next during single-loop
  return playOrder[(idx + 1) % playOrder.length];
}

export function getPrevTrackId(playOrder: string[], currentId: string | null): string | null {
  if (playOrder.length === 0) return null;
  const idx = currentId ? playOrder.indexOf(currentId) : -1;
  if (idx === -1) return playOrder[0];
  return playOrder[(idx - 1 + playOrder.length) % playOrder.length];
}

export const PLAY_MODE_CYCLE: PlayMode[] = [
  'list-loop',
  'single-loop',
  'shuffle',
  'sequential',
];

export const PLAY_MODE_LABELS: Record<PlayMode, string> = {
  'list-loop': '列表循环',
  'single-loop': '单曲循环',
  shuffle: '随机播放',
  sequential: '顺序播放',
};

export function nextPlayMode(current: PlayMode): PlayMode {
  const idx = PLAY_MODE_CYCLE.indexOf(current);
  return PLAY_MODE_CYCLE[(idx + 1) % PLAY_MODE_CYCLE.length];
}
