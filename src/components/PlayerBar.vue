<script setup lang="ts">
import { computed, ref } from 'vue';
import AppIcon from './AppIcon.vue';
import {
  currentTrack,
  cyclePlayMode,
  favoriteSet,
  formatDuration,
  getCoverUrl,
  playNext,
  playPrev,
  seekTo,
  setVolume,
  store,
  toggleFavorite,
  toggleMute,
  togglePlay,
} from '../store/playerStore';
import { PLAY_MODE_LABELS } from '../shared/playbackQueue';

const progressTrackRef = ref<HTMLElement | null>(null);
const dragRatio = ref(0);

const progressPercent = computed(() => {
  if (store.isSeeking) return dragRatio.value * 100;
  if (!store.duration || store.duration <= 0) return 0;
  return Math.min(100, Math.max(0, (store.currentTime / store.duration) * 100));
});

const displayTime = computed(() => {
  if (store.isSeeking) {
    return formatDuration(dragRatio.value * (store.duration || 0));
  }
  return formatDuration(store.currentTime);
});

const modeIconName = computed(() => {
  if (store.playMode === 'single-loop') return 'mode-single-loop' as const;
  if (store.playMode === 'shuffle') return 'mode-shuffle' as const;
  if (store.playMode === 'sequential') return 'mode-sequential' as const;
  return 'mode-list-loop' as const;
});

function calcRatio(clientX: number): number {
  const el = progressTrackRef.value;
  if (!el) return 0;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0) return 0;
  return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
}

function onProgressMouseDown(e: MouseEvent) {
  if (!currentTrack.value || !store.duration) return;
  store.isSeeking = true;
  dragRatio.value = calcRatio(e.clientX);

  const onMove = (ev: MouseEvent) => {
    dragRatio.value = calcRatio(ev.clientX);
  };
  const onUp = (ev: MouseEvent) => {
    const finalRatio = calcRatio(ev.clientX);
    store.isSeeking = false;
    seekTo(finalRatio * store.duration);
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);
  };

  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
}

function onVolumeInput(e: Event) {
  const val = Number((e.target as HTMLInputElement).value);
  setVolume(val / 100);
}
</script>

<template>
  <footer class="player-bar">
    <!-- Sleek QQ Music top-edge interactive progress bar -->
    <div
      ref="progressTrackRef"
      class="progress-hit-area"
      :class="{ disabled: !currentTrack }"
      @mousedown="onProgressMouseDown"
    >
      <div class="progress-rail">
        <div class="progress-fill" :style="{ width: `${progressPercent}%` }">
          <span class="progress-thumb"></span>
        </div>
      </div>
    </div>

    <div class="bar-content">
      <!-- Left: Cover + Track Info -->
      <div class="bar-left">
        <div
          class="cover-box"
          :class="{ clickable: Boolean(currentTrack) }"
          :title="currentTrack ? (store.lyricsOpen ? '点击收起歌词' : '点击展开歌词') : ''"
          @click="currentTrack && (store.lyricsOpen = !store.lyricsOpen)"
        >
          <img
            v-if="currentTrack?.coverPath"
            :src="getCoverUrl(currentTrack.coverPath)"
            alt="cover"
            class="cover-img"
          />
          <div v-else class="cover-placeholder">
            <AppIcon name="music" :size="20" />
          </div>

          <div v-if="currentTrack" class="cover-hover-mask">
            <AppIcon :name="store.lyricsOpen ? 'chevron-down' : 'chevron-up'" :size="18" />
          </div>
        </div>

        <div v-if="currentTrack" class="song-meta">
          <div class="song-title-row">
            <span
              class="song-title"
              :title="currentTrack.title"
              @click="store.lyricsOpen = !store.lyricsOpen"
            >
              {{ currentTrack.title }}
            </span>
            <button
              class="like-btn"
              :class="{ liked: favoriteSet.has(currentTrack.id) }"
              :title="favoriteSet.has(currentTrack.id) ? '取消喜欢' : '添加到我喜欢'"
              @click="toggleFavorite(currentTrack.id)"
            >
              <AppIcon
                :name="favoriteSet.has(currentTrack.id) ? 'heart-solid' : 'heart'"
                :size="16"
              />
            </button>
          </div>
          <div class="song-artist" :title="currentTrack.artist">
            {{ currentTrack.artist }}
          </div>
        </div>

        <div v-else class="song-meta empty-meta">
          <div class="song-title muted">纯白音乐</div>
          <div class="song-artist">导入本地音乐开始聆听</div>
        </div>
      </div>

      <!-- Center: Mode + Prev + Green Play Circle + Next -->
      <div class="bar-center">
        <button
          class="ctrl-btn mode-btn"
          :title="`播放模式：${PLAY_MODE_LABELS[store.playMode]}（点击切换）`"
          @click="cyclePlayMode"
        >
          <AppIcon :name="modeIconName" :size="17" />
          <span class="mode-text">{{ PLAY_MODE_LABELS[store.playMode] }}</span>
        </button>

        <button class="ctrl-btn" title="上一首 (Ctrl + ←)" @click="playPrev">
          <AppIcon name="prev" :size="19" />
        </button>

        <button
          class="play-circle-btn"
          :title="store.isPlaying ? '暂停 (空格)' : '播放 (空格)'"
          @click="togglePlay"
        >
          <AppIcon :name="store.isPlaying ? 'pause' : 'play'" :size="21" />
        </button>

        <button class="ctrl-btn" title="下一首 (Ctrl + →)" @click="playNext('manual')">
          <AppIcon name="next" :size="19" />
        </button>

        <button
          class="lyric-word-btn"
          :class="{ active: store.lyricsOpen }"
          title="展开/收起歌词页"
          @click="store.lyricsOpen = !store.lyricsOpen"
        >
          词
        </button>
      </div>

      <!-- Right: Time + Volume + Queue -->
      <div class="bar-right">
        <span class="time-text">
          {{ displayTime }} / {{ formatDuration(store.duration) }}
        </span>

        <div class="volume-box">
          <button
            class="ctrl-btn small"
            :title="store.muted ? '取消静音' : '静音'"
            @click="toggleMute"
          >
            <AppIcon :name="store.muted || store.volume === 0 ? 'mute' : 'volume'" :size="17" />
          </button>
          <input
            type="range"
            min="0"
            max="100"
            :value="store.muted ? 0 : Math.round(store.volume * 100)"
            class="volume-slider"
            :style="{
              '--vol-pct': `${store.muted ? 0 : Math.round(store.volume * 100)}%`,
            }"
            @input="onVolumeInput"
          />
        </div>

        <button
          class="queue-btn"
          :class="{ active: store.queueOpen }"
          title="当前播放队列"
          @click="store.queueOpen = !store.queueOpen"
        >
          <AppIcon name="queue" :size="18" />
          <span v-if="store.playOrderIds.length > 0" class="queue-count">
            {{ store.playOrderIds.length }}
          </span>
        </button>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.player-bar {
  height: 76px;
  flex-shrink: 0;
  background: #ffffff;
  position: relative;
  z-index: 45;
  display: flex;
  flex-direction: column;
}

.progress-hit-area {
  width: 100%;
  height: 12px;
  margin-top: -5px;
  padding: 5px 0;
  cursor: pointer;
  position: relative;
  z-index: 5;
}

.progress-hit-area.disabled {
  cursor: default;
}

.progress-rail {
  width: 100%;
  height: 2.5px;
  background: #eeeeee;
  position: relative;
  transition: height 0.12s ease;
}

.progress-hit-area:not(.disabled):hover .progress-rail {
  height: 4px;
}

.progress-fill {
  height: 100%;
  background: var(--accent);
  position: relative;
}

.progress-thumb {
  position: absolute;
  right: -5px;
  top: 50%;
  transform: translateY(-50%) scale(0);
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 1px 4px rgba(49, 194, 124, 0.45);
  transition: transform 0.12s ease;
}

.progress-hit-area:not(.disabled):hover .progress-thumb {
  transform: translateY(-50%) scale(1);
}

.bar-content {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 22px;
}

.bar-left {
  width: 31%;
  min-width: 210px;
  display: flex;
  align-items: center;
  gap: 12px;
}

.cover-box {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  overflow: hidden;
  background: var(--bg-subtle);
  flex-shrink: 0;
  position: relative;
  border: 1px solid #f0f0f0;
}

.cover-box.clickable {
  cursor: pointer;
}

.cover-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.cover-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #b4b8c0;
}

.cover-hover-mask {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.36);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.15s ease;
}

.cover-box:hover .cover-hover-mask {
  opacity: 1;
}

.song-meta {
  min-width: 0;
  flex: 1;
}

.song-title-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.song-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}

.song-title:hover {
  color: var(--accent);
}

.song-title.muted {
  color: var(--text-secondary);
  cursor: default;
}

.song-artist {
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 3px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.like-btn {
  color: #a4a8b0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2px;
  transition: color 0.12s ease, transform 0.12s ease;
}

.like-btn:hover {
  color: var(--like-red);
}

.like-btn.liked {
  color: var(--like-red);
}

.bar-center {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
}

.ctrl-btn {
  height: 34px;
  min-width: 34px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #45484f;
  transition: color 0.12s ease, background 0.12s ease;
}

.ctrl-btn:hover {
  color: var(--accent);
}

.mode-btn {
  padding: 0 8px;
  gap: 5px;
}

.mode-text {
  font-size: 12px;
  color: var(--text-secondary);
}

.mode-btn:hover .mode-text {
  color: var(--accent);
}

.play-circle-btn {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: var(--accent);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 12px rgba(49, 194, 124, 0.30);
  transition: background 0.15s ease, transform 0.1s ease;
}

.play-circle-btn:hover {
  background: var(--accent-hover);
  transform: scale(1.04);
}

.play-circle-btn:active {
  transform: scale(0.97);
}

.lyric-word-btn {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
  transition: color 0.12s ease, background 0.12s ease;
}

.lyric-word-btn:hover {
  color: var(--accent);
}

.lyric-word-btn.active {
  color: var(--accent);
  background: var(--accent-soft);
}

.bar-right {
  width: 31%;
  min-width: 210px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 14px;
}

.time-text {
  font-size: 12px;
  color: var(--text-secondary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.volume-box {
  display: flex;
  align-items: center;
  gap: 5px;
}

.volume-slider {
  -webkit-appearance: none;
  appearance: none;
  width: 74px;
  height: 3px;
  border-radius: 999px;
  background: linear-gradient(
    to right,
    var(--accent) 0%,
    var(--accent) var(--vol-pct, 80%),
    #e5e7eb var(--vol-pct, 80%),
    #e5e7eb 100%
  );
  outline: none;
  cursor: pointer;
}

.volume-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--accent);
  cursor: pointer;
}

.queue-btn {
  height: 32px;
  padding: 0 8px;
  border-radius: 7px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: #45484f;
  transition: color 0.12s ease, background 0.12s ease;
}

.queue-btn:hover {
  color: var(--accent);
  background: var(--bg-hover);
}

.queue-btn.active {
  color: var(--accent);
  background: var(--accent-soft);
}

.queue-count {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
</style>
