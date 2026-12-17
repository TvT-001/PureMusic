<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import Sidebar from './components/Sidebar.vue';
import TitleBar from './components/TitleBar.vue';
import TrackListView from './components/TrackListView.vue';
import PlayerBar from './components/PlayerBar.vue';
import LyricsDrawer from './components/LyricsDrawer.vue';
import ModalsAndQueue from './components/ModalsAndQueue.vue';
import {
  activePlaylist,
  importDroppedPaths,
  initPlayerStore,
  playNext,
  playPrev,
  setVolume,
  store,
  togglePlay,
} from './store/playerStore';
import type { Playlist } from './shared/types';

const playlistModal = ref<{
  open: boolean;
  mode: 'create' | 'rename';
  playlist?: Playlist;
  initialTrackId?: string;
}>({
  open: false,
  mode: 'create',
});

const deleteConfirmPlaylist = ref<Playlist | null>(null);
const pickerPlaylist = ref<Playlist | null>(null);
const isDragOver = ref(false);

function openCreatePlaylist() {
  playlistModal.value = { open: true, mode: 'create' };
}

function openCreatePlaylistWithTrack(trackId: string) {
  playlistModal.value = { open: true, mode: 'create', initialTrackId: trackId };
}

function openRenamePlaylist(pl: Playlist) {
  playlistModal.value = { open: true, mode: 'rename', playlist: pl };
}

function onDragOver(e: DragEvent) {
  e.preventDefault();
  isDragOver.value = true;
}

function onDragLeave(e: DragEvent) {
  if (e.currentTarget === e.target) {
    isDragOver.value = false;
  }
}

function onDrop(e: DragEvent) {
  e.preventDefault();
  isDragOver.value = false;
  const files = e.dataTransfer?.files;
  if (!files || files.length === 0) return;

  const apiWithFileHelper = window.pureMusic as typeof window.pureMusic & {
    getPathForFile?: (file: File) => string;
  };
  const paths: string[] = [];
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const p =
      apiWithFileHelper.getPathForFile?.(f) ||
      (f as unknown as { path?: string }).path ||
      '';
    if (p) paths.push(p);
  }
  if (paths.length > 0) {
    importDroppedPaths(paths, activePlaylist.value?.id);
  }
}

function onKeyDown(e: KeyboardEvent) {
  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;

  if (e.code === 'Space') {
    e.preventDefault();
    togglePlay();
  } else if (e.ctrlKey && e.code === 'ArrowRight') {
    e.preventDefault();
    playNext('manual');
  } else if (e.ctrlKey && e.code === 'ArrowLeft') {
    e.preventDefault();
    playPrev();
  } else if (e.ctrlKey && e.code === 'ArrowUp') {
    e.preventDefault();
    setVolume(store.volume + 0.05);
  } else if (e.ctrlKey && e.code === 'ArrowDown') {
    e.preventDefault();
    setVolume(store.volume - 0.05);
  } else if (e.code === 'Escape') {
    if (store.queueOpen) store.queueOpen = false;
    else if (store.lyricsOpen) store.lyricsOpen = false;
  }
}

onMounted(() => {
  initPlayerStore();
  window.addEventListener('keydown', onKeyDown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown);
});
</script>

<template>
  <div
    class="app-shell"
    :class="{ 'is-maximized': store.isMaximized }"
    @dragover="onDragOver"
    @dragleave="onDragLeave"
    @drop="onDrop"
  >
    <div class="upper-area">
      <Sidebar
        @create-playlist="openCreatePlaylist"
        @rename-playlist="openRenamePlaylist"
        @delete-playlist="(pl) => (deleteConfirmPlaylist = pl)"
      />

      <div class="right-column">
        <TitleBar />
        <TrackListView
          @open-add-from-library="(pl) => (pickerPlaylist = pl)"
          @create-playlist-with-track="openCreatePlaylistWithTrack"
          @rename-playlist="openRenamePlaylist"
        />
      </div>
    </div>

    <PlayerBar />

    <LyricsDrawer />

    <ModalsAndQueue
      :playlist-modal="playlistModal"
      :delete-confirm-playlist="deleteConfirmPlaylist"
      :picker-playlist="pickerPlaylist"
      @close-playlist-modal="playlistModal.open = false"
      @close-delete-confirm="deleteConfirmPlaylist = null"
      @close-picker="pickerPlaylist = null"
    />

    <!-- Importing Progress Pill -->
    <div v-if="store.scanProgress" class="scan-banner">
      正在导入 ({{ store.scanProgress.current }}/{{ store.scanProgress.total }})：{{
        store.scanProgress.currentFile
      }}
    </div>

    <!-- Clean White & Emerald Toast -->
    <transition name="toast-fade">
      <div v-if="store.toastText" class="toast-pill">
        <span class="toast-dot"></span>
        <span>{{ store.toastText }}</span>
      </div>
    </transition>

    <!-- Drag & Drop Overlay -->
    <div v-if="isDragOver" class="drop-overlay" @dragleave="isDragOver = false">
      <div class="drop-box">松开鼠标即可导入本地音乐或文件夹</div>
    </div>
  </div>
</template>

<style scoped>
.upper-area {
  flex: 1;
  min-height: 0;
  display: flex;
  border-bottom: 1px solid var(--border-hairline);
}

.right-column {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: #ffffff;
}

.scan-banner {
  position: fixed;
  bottom: 88px;
  left: 50%;
  transform: translateX(-50%);
  background: #ffffff;
  border: 1px solid var(--border-control);
  box-shadow: var(--shadow-popover);
  padding: 8px 18px;
  border-radius: 999px;
  font-size: 12.5px;
  color: var(--text-primary);
  z-index: 160;
  max-width: 440px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.toast-pill {
  position: fixed;
  top: 62px;
  left: 50%;
  transform: translateX(-50%);
  background: #ffffff;
  border: 1px solid #e6e8ec;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
  padding: 8px 18px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-primary);
  z-index: 200;
  pointer-events: none;
}

.toast-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--accent);
}

.toast-fade-enter-active,
.toast-fade-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.toast-fade-enter-from,
.toast-fade-leave-to {
  opacity: 0;
  transform: translate(-50%, -8px);
}

.drop-overlay {
  position: fixed;
  inset: 0;
  background: rgba(255, 255, 255, 0.88);
  z-index: 190;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.drop-box {
  padding: 36px 56px;
  border-radius: 16px;
  border: 2px dashed var(--accent);
  background: #ffffff;
  color: var(--accent);
  font-size: 16px;
  font-weight: 500;
}
</style>
