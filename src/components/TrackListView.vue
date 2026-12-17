<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import AppIcon from './AppIcon.vue';
import {
  activePlaylist,
  addTracksToPlaylist,
  favoriteSet,
  formatDuration,
  getCoverUrl,
  importFiles,
  importFolder,
  playFromList,
  removeTrackFromLibrary,
  removeTrackFromPlaylist,
  store,
  toggleFavorite,
  togglePlay,
  visibleTracks,
} from '../store/playerStore';
import type { Playlist, Track } from '../shared/types';

const emit = defineEmits<{
  (e: 'open-add-from-library', playlist: Playlist): void;
  (e: 'create-playlist-with-track', trackId: string): void;
  (e: 'rename-playlist', playlist: Playlist): void;
}>();

const viewTitle = computed(() => {
  if (store.activeNav.type === 'all') return '本地歌曲';
  if (store.activeNav.type === 'favorites') return '我喜欢';
  return activePlaylist.value?.name || '歌单';
});

const contextMenu = ref<{
  visible: boolean;
  x: number;
  y: number;
  track: Track | null;
}>({
  visible: false,
  x: 0,
  y: 0,
  track: null,
});

function openContextMenu(e: MouseEvent, track: Track) {
  e.preventDefault();
  const menuW = 196;
  const menuH = 260;
  const x = Math.min(e.clientX, window.innerWidth - menuW - 12);
  const y = Math.min(e.clientY, window.innerHeight - menuH - 12);
  contextMenu.value = { visible: true, x, y, track };
}

function openAddPopover(e: MouseEvent, track: Track) {
  e.stopPropagation();
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
  const menuW = 196;
  const menuH = 260;
  const x = Math.min(rect.left, window.innerWidth - menuW - 12);
  const y = Math.min(rect.bottom + 6, window.innerHeight - menuH - 12);
  contextMenu.value = { visible: true, x, y, track };
}

function closeContextMenu() {
  contextMenu.value.visible = false;
}

function onRowPlay(track: Track) {
  if (store.currentTrackId === track.id) {
    togglePlay();
  } else {
    playFromList(visibleTracks.value, track);
  }
}

function onPlayAll() {
  if (visibleTracks.value.length > 0) {
    playFromList(visibleTracks.value);
  }
}

function handleRemoveTrack(track: Track) {
  if (store.activeNav.type === 'playlist' && activePlaylist.value) {
    removeTrackFromPlaylist(activePlaylist.value.id, track.id);
  } else if (store.activeNav.type === 'favorites') {
    toggleFavorite(track.id);
  } else {
    removeTrackFromLibrary(track.id);
  }
  closeContextMenu();
}

function openInExplorer(track: Track) {
  window.pureMusic.showItemInFolder(track.filePath);
  closeContextMenu();
}

onMounted(() => document.addEventListener('click', closeContextMenu));
onBeforeUnmount(() => document.removeEventListener('click', closeContextMenu));
</script>

<template>
  <main class="list-view">
    <!-- Pure White Header -->
    <div class="view-header">
      <div class="title-group">
        <h1 class="view-title">{{ viewTitle }}</h1>
        <span class="view-count">共 {{ visibleTracks.length }} 首</span>
        <button
          v-if="activePlaylist"
          class="rename-inline-btn"
          title="重命名歌单"
          @click="emit('rename-playlist', activePlaylist)"
        >
          <AppIcon name="edit" :size="15" />
        </button>
      </div>

      <div class="action-row">
        <button
          class="btn-primary"
          :disabled="visibleTracks.length === 0"
          @click="onPlayAll"
        >
          <AppIcon name="play" :size="16" />
          <span>播放全部</span>
        </button>

        <template v-if="store.activeNav.type === 'all'">
          <button
            class="btn-outline"
            :disabled="store.isImporting"
            @click="importFiles()"
          >
            <AppIcon name="plus" :size="15" />
            <span>导入歌曲</span>
          </button>
          <button
            class="btn-outline"
            :disabled="store.isImporting"
            @click="importFolder()"
          >
            <AppIcon name="folder" :size="15" />
            <span>导入文件夹</span>
          </button>
        </template>

        <template v-else-if="activePlaylist">
          <button
            class="btn-outline"
            @click="emit('open-add-from-library', activePlaylist)"
          >
            <AppIcon name="plus" :size="15" />
            <span>从曲库添加歌曲</span>
          </button>
          <button
            class="btn-outline"
            :disabled="store.isImporting"
            @click="importFiles(activePlaylist.id)"
          >
            <AppIcon name="folder" :size="15" />
            <span>导入新文件到此歌单</span>
          </button>
        </template>
      </div>
    </div>

    <!-- Table Header -->
    <div v-if="visibleTracks.length > 0" class="table-head">
      <div class="col-idx">#</div>
      <div class="col-song">歌曲</div>
      <div class="col-artist">歌手</div>
      <div class="col-album">专辑</div>
      <div class="col-dur">时长</div>
    </div>

    <!-- Track Rows -->
    <div v-if="visibleTracks.length > 0" class="table-body">
      <div
        v-for="(track, index) in visibleTracks"
        :key="track.id"
        class="track-row"
        :class="{ playing: store.currentTrackId === track.id }"
        @dblclick="playFromList(visibleTracks, track)"
        @contextmenu="openContextMenu($event, track)"
      >
        <div class="col-idx">
          <div
            v-if="store.currentTrackId === track.id"
            class="eq-bars"
            :class="{ paused: !store.isPlaying }"
          >
            <span></span><span></span><span></span>
          </div>
          <span v-else class="row-num">{{ String(index + 1).padStart(2, '0') }}</span>

          <button
            class="row-play-trigger"
            :title="store.currentTrackId === track.id && store.isPlaying ? '暂停' : '播放'"
            @click.stop="onRowPlay(track)"
          >
            <AppIcon
              :name="store.currentTrackId === track.id && store.isPlaying ? 'pause' : 'play'"
              :size="15"
            />
          </button>
        </div>

        <div class="col-song">
          <div class="mini-cover">
            <img
              v-if="track.coverPath"
              :src="getCoverUrl(track.coverPath)"
              alt=""
              loading="lazy"
            />
            <AppIcon v-else name="music" :size="15" class="mini-placeholder" />
          </div>

          <span class="cell-title" :title="track.title">{{ track.title }}</span>

          <div class="row-quick-actions" @dblclick.stop>
            <button
              class="q-btn"
              title="播放"
              @click.stop="onRowPlay(track)"
            >
              <AppIcon
                :name="store.currentTrackId === track.id && store.isPlaying ? 'pause' : 'play'"
                :size="15"
              />
            </button>
            <button
              class="q-btn"
              title="添加到歌单"
              @click="openAddPopover($event, track)"
            >
              <AppIcon name="add-to-list" :size="15" />
            </button>
            <button
              class="q-btn"
              :class="{ liked: favoriteSet.has(track.id) }"
              :title="favoriteSet.has(track.id) ? '取消喜欢' : '我喜欢'"
              @click.stop="toggleFavorite(track.id)"
            >
              <AppIcon
                :name="favoriteSet.has(track.id) ? 'heart-solid' : 'heart'"
                :size="15"
              />
            </button>
            <button
              class="q-btn"
              :title="store.activeNav.type === 'playlist' ? '从歌单移除' : '从列表移除'"
              @click.stop="handleRemoveTrack(track)"
            >
              <AppIcon name="trash" :size="14" />
            </button>
          </div>
        </div>

        <div class="col-artist" :title="track.artist">{{ track.artist }}</div>
        <div class="col-album" :title="track.album">{{ track.album }}</div>
        <div class="col-dur">{{ formatDuration(track.duration) }}</div>
      </div>
    </div>

    <!-- Clean Empty States -->
    <div v-else class="empty-state">
      <div class="empty-icon-circle">
        <AppIcon name="music" :size="32" />
      </div>

      <template v-if="store.searchQuery.trim()">
        <p class="empty-title">没有找到匹配「{{ store.searchQuery }}」的歌曲</p>
        <button class="btn-outline" @click="store.searchQuery = ''">清除搜索关键词</button>
      </template>

      <template v-else-if="store.activeNav.type === 'all'">
        <p class="empty-title">还没有导入本地音乐</p>
        <p class="empty-desc">
          支持 MP3 / FLAC / WAV / M4A / AAC / OGG，也可直接将歌曲或文件夹拖入窗口
        </p>
        <div class="empty-actions">
          <button class="btn-primary" @click="importFolder()">
            <AppIcon name="folder" :size="15" />
            <span>导入音乐文件夹</span>
          </button>
          <button class="btn-outline" @click="importFiles()">
            <AppIcon name="plus" :size="15" />
            <span>选择单曲文件</span>
          </button>
        </div>
      </template>

      <template v-else-if="store.activeNav.type === 'favorites'">
        <p class="empty-title">暂无喜欢的歌曲</p>
        <p class="empty-desc">在歌曲列表或底部播放栏点击爱心图标即可收藏到这里</p>
      </template>

      <template v-else-if="activePlaylist">
        <p class="empty-title">歌单「{{ activePlaylist.name }}」还是空的</p>
        <p class="empty-desc">可以从已导入的本地曲库中勾选添加，或直接导入新歌曲</p>
        <div class="empty-actions">
          <button class="btn-primary" @click="emit('open-add-from-library', activePlaylist)">
            <AppIcon name="plus" :size="15" />
            <span>从曲库选择歌曲</span>
          </button>
          <button class="btn-outline" @click="importFiles(activePlaylist.id)">
            <AppIcon name="folder" :size="15" />
            <span>直接导入本地文件</span>
          </button>
        </div>
      </template>
    </div>

    <!-- Clean White Context / Add-to-Playlist Menu -->
    <div
      v-if="contextMenu.visible && contextMenu.track"
      class="ctx-menu"
      :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
      @click.stop
    >
      <button
        class="ctx-item"
        @click="
          playFromList(visibleTracks, contextMenu.track!);
          closeContextMenu();
        "
      >
        播放此歌曲
      </button>
      <button
        class="ctx-item"
        @click="
          toggleFavorite(contextMenu.track!.id);
          closeContextMenu();
        "
      >
        {{ favoriteSet.has(contextMenu.track.id) ? '取消「我喜欢」' : '添加到「我喜欢」' }}
      </button>

      <div class="ctx-divider"></div>
      <div class="ctx-section-label">添加到歌单</div>

      <button
        class="ctx-item accent"
        @click="
          emit('create-playlist-with-track', contextMenu.track!.id);
          closeContextMenu();
        "
      >
        + 新建歌单并加入
      </button>

      <div v-if="store.playlists.length > 0" class="ctx-playlists">
        <button
          v-for="pl in store.playlists"
          :key="pl.id"
          class="ctx-item"
          @click="
            addTracksToPlaylist(pl.id, [contextMenu.track!.id]);
            closeContextMenu();
          "
        >
          {{ pl.name }}
        </button>
      </div>

      <div class="ctx-divider"></div>
      <button class="ctx-item" @click="openInExplorer(contextMenu.track!)">
        打开文件所在位置
      </button>
      <button class="ctx-item danger" @click="handleRemoveTrack(contextMenu.track!)">
        {{ store.activeNav.type === 'playlist' ? '从当前歌单移除' : '从曲库列表移除' }}
      </button>
    </div>
  </main>
</template>

<style scoped>
.list-view {
  flex: 1;
  min-width: 0;
  height: 100%;
  background: #ffffff;
  display: flex;
  flex-direction: column;
}

.view-header {
  padding: 10px 30px 18px;
  flex-shrink: 0;
}

.title-group {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.view-title {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-primary);
}

.view-count {
  font-size: 13px;
  color: var(--text-muted);
}

.rename-inline-btn {
  color: var(--text-muted);
  padding: 4px;
  border-radius: 6px;
}

.rename-inline-btn:hover {
  color: var(--accent);
  background: var(--bg-hover);
}

.action-row {
  margin-top: 14px;
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.table-head {
  height: 34px;
  padding: 0 30px;
  display: flex;
  align-items: center;
  font-size: 12px;
  color: var(--text-muted);
  border-bottom: 1px solid var(--border-hairline);
  flex-shrink: 0;
}

.table-body {
  flex: 1;
  overflow-y: auto;
  padding: 4px 20px 20px;
}

.track-row {
  height: 52px;
  padding: 0 10px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  transition: background 0.1s ease;
}

.track-row:hover {
  background: var(--bg-hover);
}

.track-row.playing {
  background: var(--bg-active-row);
}

.track-row.playing .cell-title,
.track-row.playing .col-artist {
  color: var(--accent);
}

.col-idx {
  width: 42px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  color: var(--text-muted);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
}

.row-play-trigger {
  display: none;
  color: var(--accent);
  align-items: center;
  justify-content: center;
}

.track-row:hover .row-num,
.track-row:hover .eq-bars {
  display: none;
}

.track-row:hover .row-play-trigger {
  display: inline-flex;
}

.col-song {
  flex: 1;
  min-width: 180px;
  display: flex;
  align-items: center;
  gap: 11px;
  padding-right: 12px;
}

.mini-cover {
  width: 36px;
  height: 36px;
  border-radius: 6px;
  background: var(--bg-subtle);
  overflow: hidden;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid #f2f2f2;
}

.mini-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.mini-placeholder {
  color: #b8bcc4;
}

.cell-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 14px;
  color: var(--text-primary);
}

.row-quick-actions {
  display: none;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.track-row:hover .row-quick-actions {
  display: flex;
}

.q-btn {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #6b7078;
  transition: color 0.12s ease, background 0.12s ease;
}

.q-btn:hover {
  color: var(--accent);
  background: rgba(0, 0, 0, 0.04);
}

.q-btn.liked {
  color: var(--like-red);
}

.col-artist {
  width: 20%;
  min-width: 110px;
  padding-right: 12px;
  font-size: 13px;
  color: var(--text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.col-album {
  width: 22%;
  min-width: 120px;
  padding-right: 12px;
  font-size: 13px;
  color: var(--text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.col-dur {
  width: 58px;
  flex-shrink: 0;
  text-align: right;
  font-size: 12.5px;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 32px;
  text-align: center;
}

.empty-icon-circle {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: var(--bg-subtle);
  color: #b4b8c2;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}

.empty-title {
  font-size: 16px;
  font-weight: 500;
  color: var(--text-primary);
  margin-bottom: 8px;
}

.empty-desc {
  font-size: 13px;
  color: var(--text-muted);
  max-width: 420px;
  line-height: 1.6;
  margin-bottom: 20px;
}

.empty-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

/* Context Menu */
.ctx-menu {
  position: fixed;
  width: 196px;
  background: #ffffff;
  border: 1px solid var(--border-hairline);
  border-radius: 10px;
  box-shadow: var(--shadow-popover);
  padding: 6px;
  z-index: 120;
}

.ctx-section-label {
  font-size: 11px;
  color: var(--text-muted);
  padding: 4px 10px 3px;
}

.ctx-playlists {
  max-height: 130px;
  overflow-y: auto;
}

.ctx-item {
  width: 100%;
  padding: 7px 10px;
  border-radius: 6px;
  font-size: 13px;
  color: var(--text-primary);
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ctx-item:hover {
  background: var(--bg-hover);
}

.ctx-item.accent {
  color: var(--accent);
  font-weight: 500;
}

.ctx-item.danger {
  color: #e54d42;
}

.ctx-item.danger:hover {
  background: #fff5f5;
}

.ctx-divider {
  height: 1px;
  background: var(--border-hairline);
  margin: 5px 4px;
}
</style>
