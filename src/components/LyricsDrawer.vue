<script setup lang="ts">
import { ref, watch, nextTick } from 'vue';
import AppIcon from './AppIcon.vue';
import {
  activeLyricIndex,
  bindCustomLrcForCurrentTrack,
  currentTrack,
  getCoverUrl,
  seekTo,
  store,
} from '../store/playerStore';

const scrollContainerRef = ref<HTMLElement | null>(null);

function scrollToActiveLine(smooth = true) {
  const container = scrollContainerRef.value;
  if (!container) return;
  const idx = activeLyricIndex.value;
  if (idx < 0) {
    container.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
    return;
  }
  const el = container.querySelector(`[data-lyric-idx="${idx}"]`) as HTMLElement | null;
  if (!el) return;

  const targetTop = el.offsetTop - container.clientHeight / 2 + el.clientHeight / 2;
  container.scrollTo({
    top: Math.max(0, targetTop),
    behavior: smooth ? 'smooth' : 'auto',
  });
}

watch(
  () => activeLyricIndex.value,
  () => {
    if (store.lyricsOpen && store.lyricsSynced) {
      scrollToActiveLine(true);
    }
  }
);

watch(
  () => store.lyricsOpen,
  async (open) => {
    if (open) {
      await nextTick();
      scrollToActiveLine(false);
    }
  }
);

function onClickLine(time: number) {
  if (!store.lyricsSynced) return;
  seekTo(time);
}
</script>

<template>
  <transition name="lyrics-slide">
    <section v-if="store.lyricsOpen && currentTrack" class="lyrics-drawer">
      <div class="lyrics-inner">
        <!-- Left large cover & track summary -->
        <div class="lyrics-cover-col">
          <div class="big-cover-card">
            <img
              v-if="currentTrack.coverPath"
              :src="getCoverUrl(currentTrack.coverPath)"
              alt="album cover"
            />
            <div v-else class="big-cover-placeholder">
              <AppIcon name="music" :size="68" />
            </div>
          </div>

          <h2 class="lyric-song-title" :title="currentTrack.title">
            {{ currentTrack.title }}
          </h2>
          <p class="lyric-song-meta">
            歌手：{{ currentTrack.artist }} · 专辑：{{ currentTrack.album }}
          </p>

          <button class="btn-outline lrc-pick-btn" @click="bindCustomLrcForCurrentTrack">
            关联本地 .lrc 歌词
          </button>
        </div>

        <!-- Right pure white scrolling lyrics -->
        <div class="lyrics-text-col">
          <div v-if="store.lyricsLines.length > 0" ref="scrollContainerRef" class="lyrics-scroll">
            <div class="lyrics-spacer"></div>
            <div
              v-for="(line, idx) in store.lyricsLines"
              :key="idx"
              :data-lyric-idx="idx"
              class="lyric-line"
              :class="{
                active: store.lyricsSynced && idx === activeLyricIndex,
                clickable: store.lyricsSynced,
              }"
              @click="onClickLine(line.time)"
            >
              {{ line.text || '···' }}
            </div>
            <div class="lyrics-spacer"></div>
          </div>

          <div v-else class="lyrics-empty">
            <p class="empty-main">暂无歌词</p>
            <p class="empty-sub">
              可将与歌曲同名的 <code>.lrc</code> 文件放在歌曲同一文件夹下，或点击左侧按钮手动关联
            </p>
          </div>
        </div>
      </div>
    </section>
  </transition>
</template>

<style scoped>
.lyrics-drawer {
  position: absolute;
  top: 54px;
  left: 0;
  right: 0;
  bottom: 76px;
  background: #ffffff;
  z-index: 35;
  display: flex;
  align-items: center;
  justify-content: center;
  border-top: 1px solid var(--border-hairline);
}

.lyrics-inner {
  width: 100%;
  max-width: 920px;
  height: 100%;
  display: flex;
  align-items: center;
  gap: 56px;
  padding: 24px 48px;
}

.lyrics-cover-col {
  width: 280px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.big-cover-card {
  width: 256px;
  height: 256px;
  border-radius: 16px;
  overflow: hidden;
  background: var(--bg-subtle);
  border: 1px solid #efefef;
  box-shadow: 0 14px 34px rgba(0, 0, 0, 0.07);
}

.big-cover-card img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.big-cover-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #c2c6ce;
}

.lyric-song-title {
  margin-top: 20px;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lyric-song-meta {
  margin-top: 6px;
  font-size: 13px;
  color: var(--text-secondary);
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lrc-pick-btn {
  margin-top: 16px;
  height: 30px;
  font-size: 12px;
  padding: 0 14px;
}

.lyrics-text-col {
  flex: 1;
  height: 100%;
  max-height: 460px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  position: relative;
}

.lyrics-scroll {
  width: 100%;
  height: 100%;
  overflow-y: auto;
  padding: 0 16px;
  mask-image: linear-gradient(
    to bottom,
    transparent 0%,
    #000 14%,
    #000 86%,
    transparent 100%
  );
  -webkit-mask-image: linear-gradient(
    to bottom,
    transparent 0%,
    #000 14%,
    #000 86%,
    transparent 100%
  );
}

.lyrics-spacer {
  height: 45%;
}

.lyric-line {
  padding: 10px 8px;
  font-size: 15px;
  line-height: 1.6;
  color: #6e727a;
  transition: color 0.2s ease, font-size 0.2s ease, transform 0.2s ease;
  border-radius: 8px;
}

.lyric-line.clickable {
  cursor: pointer;
}

.lyric-line.clickable:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.lyric-line.active {
  color: var(--accent);
  font-size: 19px;
  font-weight: 600;
}

.lyrics-empty {
  text-align: center;
  color: var(--text-secondary);
}

.empty-main {
  font-size: 16px;
  color: var(--text-primary);
  margin-bottom: 8px;
}

.empty-sub {
  font-size: 13px;
  color: var(--text-muted);
  line-height: 1.6;
}

.empty-sub code {
  background: var(--bg-subtle);
  padding: 2px 6px;
  border-radius: 4px;
}

.lyrics-slide-enter-active,
.lyrics-slide-leave-active {
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease;
}

.lyrics-slide-enter-from,
.lyrics-slide-leave-to {
  transform: translateY(100%);
  opacity: 0;
}
</style>
