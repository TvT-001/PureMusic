<script setup lang="ts">
import AppIcon from './AppIcon.vue';
import { store } from '../store/playerStore';
import type { Playlist } from '../shared/types';

const emit = defineEmits<{
  (e: 'create-playlist'): void;
  (e: 'rename-playlist', playlist: Playlist): void;
  (e: 'delete-playlist', playlist: Playlist): void;
}>();

function selectAll() {
  store.activeNav = { type: 'all' };
  store.lyricsOpen = false;
}

function selectFavorites() {
  store.activeNav = { type: 'favorites' };
  store.lyricsOpen = false;
}

function selectPlaylist(id: string) {
  store.activeNav = { type: 'playlist', playlistId: id };
  store.lyricsOpen = false;
}
</script>

<template>
  <aside class="sidebar">
    <div class="brand-header">
      <div class="brand-logo">
        <AppIcon name="music" :size="17" />
      </div>
      <span class="brand-title">纯白音乐</span>
    </div>

    <div class="nav-scroll">
      <div class="nav-section">
        <div class="section-label">我的音乐</div>
        <button
          class="nav-item"
          :class="{ active: store.activeNav.type === 'all' }"
          @click="selectAll"
        >
          <AppIcon name="music" :size="17" />
          <span class="nav-text">本地歌曲</span>
          <span class="nav-count">{{ store.tracks.length }}</span>
        </button>

        <button
          class="nav-item"
          :class="{ active: store.activeNav.type === 'favorites' }"
          @click="selectFavorites"
        >
          <AppIcon name="heart" :size="17" />
          <span class="nav-text">我喜欢</span>
          <span class="nav-count">{{ store.favoriteIds.length }}</span>
        </button>
      </div>

      <div class="nav-section">
        <div class="section-header">
          <span class="section-label">创建的歌单</span>
          <button
            class="add-pl-btn"
            title="新建歌单"
            @click="emit('create-playlist')"
          >
            <AppIcon name="plus" :size="15" />
          </button>
        </div>

        <div v-if="store.playlists.length === 0" class="empty-pl-hint">
          点击右上角 + 新建歌单
        </div>

        <div
          v-for="pl in store.playlists"
          :key="pl.id"
          class="nav-item playlist-item"
          :class="{
            active:
              store.activeNav.type === 'playlist' &&
              store.activeNav.playlistId === pl.id,
          }"
          @click="selectPlaylist(pl.id)"
        >
          <AppIcon name="playlist" :size="16" />
          <span class="nav-text" :title="pl.name">{{ pl.name }}</span>
          <span class="nav-count pl-count">{{ pl.trackIds.length }}</span>

          <div class="pl-actions" @click.stop>
            <button
              class="pl-act-btn"
              title="重命名歌单"
              @click="emit('rename-playlist', pl)"
            >
              <AppIcon name="edit" :size="13" />
            </button>
            <button
              class="pl-act-btn"
              title="删除歌单"
              @click="emit('delete-playlist', pl)"
            >
              <AppIcon name="trash" :size="13" />
            </button>
          </div>
        </div>
      </div>
    </div>
  </aside>
</template>

<style scoped>
.sidebar {
  width: 208px;
  flex-shrink: 0;
  background: var(--bg-sidebar);
  border-right: 1px solid var(--border-hairline);
  display: flex;
  flex-direction: column;
  height: 100%;
}

.brand-header {
  height: 54px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 22px;
  -webkit-app-region: drag;
}

.brand-logo {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: var(--accent);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
}

.brand-title {
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.3px;
  color: var(--text-primary);
}

.nav-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 8px 14px 18px;
}

.nav-section {
  margin-bottom: 22px;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-right: 4px;
}

.section-label {
  font-size: 12px;
  color: var(--text-muted);
  padding: 6px 10px;
}

.add-pl-btn {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
  transition: background 0.12s ease, color 0.12s ease;
}

.add-pl-btn:hover {
  background: #eceef2;
  color: var(--accent);
}

.empty-pl-hint {
  font-size: 12px;
  color: var(--text-muted);
  padding: 8px 10px;
}

.nav-item {
  width: 100%;
  height: 36px;
  border-radius: 8px;
  padding: 0 12px;
  margin-top: 3px;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13.5px;
  color: #33363c;
  cursor: pointer;
  transition: background 0.12s ease, color 0.12s ease;
  text-align: left;
  position: relative;
}

.nav-item:hover {
  background: #eff1f4;
}

/* Iconic QQ Music green pill for selected sidebar item */
.nav-item.active {
  background: var(--accent);
  color: #ffffff;
  font-weight: 500;
}

.nav-text {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.nav-count {
  font-size: 12px;
  color: var(--text-muted);
}

.nav-item.active .nav-count {
  color: rgba(255, 255, 255, 0.85);
}

.pl-actions {
  display: none;
  align-items: center;
  gap: 2px;
}

.playlist-item:hover .pl-count {
  display: none;
}

.playlist-item:hover .pl-actions {
  display: flex;
}

.pl-act-btn {
  width: 22px;
  height: 22px;
  border-radius: 5px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: inherit;
  opacity: 0.78;
}

.pl-act-btn:hover {
  opacity: 1;
  background: rgba(0, 0, 0, 0.07);
}

.nav-item.active .pl-act-btn:hover {
  background: rgba(255, 255, 255, 0.2);
}
</style>
