<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import AppIcon from './AppIcon.vue';
import {
  addTracksToPlaylist,
  clearQueue,
  createPlaylist,
  deletePlaylist,
  formatDuration,
  loadAndPlayTrack,
  queueTracks,
  removeFromQueue,
  renamePlaylist,
  store,
} from '../store/playerStore';
import { PLAY_MODE_LABELS } from '../shared/playbackQueue';
import type { Playlist } from '../shared/types';

const props = defineProps<{
  playlistModal: {
    open: boolean;
    mode: 'create' | 'rename';
    playlist?: Playlist;
    initialTrackId?: string;
  };
  deleteConfirmPlaylist: Playlist | null;
  pickerPlaylist: Playlist | null;
}>();

const emit = defineEmits<{
  (e: 'close-playlist-modal'): void;
  (e: 'close-delete-confirm'): void;
  (e: 'close-picker'): void;
}>();

const nameInput = ref('');
const nameInputEl = ref<HTMLInputElement | null>(null);

watch(
  () => props.playlistModal.open,
  async (open) => {
    if (open) {
      nameInput.value =
        props.playlistModal.mode === 'rename'
          ? props.playlistModal.playlist?.name || ''
          : '';
      await nextTick();
      nameInputEl.value?.focus();
      nameInputEl.value?.select();
    }
  }
);

function submitPlaylistModal() {
  const trimmed = nameInput.value.trim();
  if (!trimmed) return;
  if (props.playlistModal.mode === 'create') {
    const initial = props.playlistModal.initialTrackId
      ? [props.playlistModal.initialTrackId]
      : [];
    const created = createPlaylist(trimmed, initial);
    if (created && !props.playlistModal.initialTrackId) {
      store.activeNav = { type: 'playlist', playlistId: created.id };
    }
  } else if (props.playlistModal.playlist) {
    renamePlaylist(props.playlistModal.playlist.id, trimmed);
  }
  emit('close-playlist-modal');
}

function confirmDelete() {
  if (props.deleteConfirmPlaylist) {
    deletePlaylist(props.deleteConfirmPlaylist.id);
  }
  emit('close-delete-confirm');
}

// Library Track Picker Modal state
const pickerSearch = ref('');
const selectedIds = ref<Set<string>>(new Set());

watch(
  () => props.pickerPlaylist,
  (pl) => {
    pickerSearch.value = '';
    selectedIds.value = new Set();
    if (pl) {
      // Pre-exclude tracks already in playlist
    }
  }
);

const availableLibraryTracks = computed(() => {
  const pl = props.pickerPlaylist;
  if (!pl) return [];
  const inPl = new Set(pl.trackIds);
  const q = pickerSearch.value.trim().toLowerCase();
  return store.tracks.filter((t) => {
    if (inPl.has(t.id)) return false;
    if (!q) return true;
    return (
      t.title.toLowerCase().includes(q) ||
      t.artist.toLowerCase().includes(q) ||
      t.album.toLowerCase().includes(q)
    );
  });
});

function togglePickTrack(id: string) {
  const next = new Set(selectedIds.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  selectedIds.value = next;
}

function togglePickAll() {
  const list = availableLibraryTracks.value;
  if (list.length === 0) return;
  const allSelected = list.every((t) => selectedIds.value.has(t.id));
  const next = new Set(selectedIds.value);
  if (allSelected) {
    for (const t of list) next.delete(t.id);
  } else {
    for (const t of list) next.add(t.id);
  }
  selectedIds.value = next;
}

function submitPickedTracks() {
  if (props.pickerPlaylist && selectedIds.value.size > 0) {
    addTracksToPlaylist(props.pickerPlaylist.id, Array.from(selectedIds.value));
  }
  emit('close-picker');
}
</script>

<template>
  <!-- Create / Rename Playlist Modal -->
  <div
    v-if="playlistModal.open"
    class="modal-backdrop"
    @mousedown.self="emit('close-playlist-modal')"
  >
    <div class="modal-card">
      <div class="modal-header">
        <h3>{{ playlistModal.mode === 'create' ? '新建歌单' : '重命名歌单' }}</h3>
        <button class="close-x" @click="emit('close-playlist-modal')">
          <AppIcon name="close" :size="16" />
        </button>
      </div>

      <input
        ref="nameInputEl"
        v-model="nameInput"
        type="text"
        class="modal-input"
        maxlength="40"
        placeholder="请输入歌单名称，例如：通勤纯音乐"
        @keydown.enter="submitPlaylistModal"
        @keydown.esc="emit('close-playlist-modal')"
      />

      <div class="modal-footer">
        <button class="btn-outline" @click="emit('close-playlist-modal')">取消</button>
        <button
          class="btn-primary"
          :disabled="!nameInput.trim()"
          @click="submitPlaylistModal"
        >
          确定
        </button>
      </div>
    </div>
  </div>

  <!-- Delete Playlist Confirm Modal -->
  <div
    v-if="deleteConfirmPlaylist"
    class="modal-backdrop"
    @mousedown.self="emit('close-delete-confirm')"
  >
    <div class="modal-card">
      <div class="modal-header">
        <h3>删除歌单</h3>
        <button class="close-x" @click="emit('close-delete-confirm')">
          <AppIcon name="close" :size="16" />
        </button>
      </div>
      <p class="confirm-text">
        确定要删除歌单「{{ deleteConfirmPlaylist.name }}」吗？（不会删除你电脑上的本地歌曲文件）
      </p>
      <div class="modal-footer">
        <button class="btn-outline" @click="emit('close-delete-confirm')">取消</button>
        <button class="btn-outline danger" @click="confirmDelete">确认删除</button>
      </div>
    </div>
  </div>

  <!-- Add Tracks from Library to Playlist Modal -->
  <div
    v-if="pickerPlaylist"
    class="modal-backdrop"
    @mousedown.self="emit('close-picker')"
  >
    <div class="modal-card picker-card">
      <div class="modal-header">
        <h3>添加歌曲到「{{ pickerPlaylist.name }}」</h3>
        <button class="close-x" @click="emit('close-picker')">
          <AppIcon name="close" :size="16" />
        </button>
      </div>

      <div class="picker-toolbar">
        <input
          v-model="pickerSearch"
          type="text"
          class="modal-input compact"
          placeholder="搜索已导入的歌曲或歌手..."
        />
        <button
          v-if="availableLibraryTracks.length > 0"
          class="btn-outline compact-btn"
          @click="togglePickAll"
        >
          全选 / 反选
        </button>
      </div>

      <div v-if="availableLibraryTracks.length > 0" class="picker-list">
        <div
          v-for="t in availableLibraryTracks"
          :key="t.id"
          class="picker-row"
          :class="{ checked: selectedIds.has(t.id) }"
          @click="togglePickTrack(t.id)"
        >
          <span class="checkbox" :class="{ checked: selectedIds.has(t.id) }">
            <AppIcon v-if="selectedIds.has(t.id)" name="check" :size="12" />
          </span>
          <span class="p-title">{{ t.title }}</span>
          <span class="p-artist">{{ t.artist }}</span>
          <span class="p-dur">{{ formatDuration(t.duration) }}</span>
        </div>
      </div>

      <div v-else class="picker-empty">
        {{
          store.tracks.length === 0
            ? '本地曲库还没有歌曲，请先导入音乐文件或文件夹'
            : '曲库中的歌曲都已在该歌单中'
        }}
      </div>

      <div class="modal-footer">
        <button class="btn-outline" @click="emit('close-picker')">取消</button>
        <button
          class="btn-primary"
          :disabled="selectedIds.size === 0"
          @click="submitPickedTracks"
        >
          添加已选 ({{ selectedIds.size }})
        </button>
      </div>
    </div>
  </div>

  <!-- Right-side Playback Queue Drawer -->
  <div v-if="store.queueOpen" class="queue-backdrop" @click="store.queueOpen = false"></div>
  <transition name="queue-slide">
    <aside v-if="store.queueOpen" class="queue-drawer">
      <div class="queue-header">
        <div>
          <div class="queue-title">播放队列</div>
          <div class="queue-sub">
            {{ PLAY_MODE_LABELS[store.playMode] }} · 共 {{ queueTracks.length }} 首
          </div>
        </div>
        <button
          v-if="queueTracks.length > 0"
          class="clear-queue-btn"
          @click="clearQueue"
        >
          清空
        </button>
      </div>

      <div v-if="queueTracks.length > 0" class="queue-list">
        <div
          v-for="t in queueTracks"
          :key="t.id"
          class="queue-item"
          :class="{ active: store.currentTrackId === t.id }"
          @dblclick="loadAndPlayTrack(t.id, true)"
        >
          <div class="q-item-main" @click="loadAndPlayTrack(t.id, true)">
            <div class="q-item-title">{{ t.title }}</div>
            <div class="q-item-artist">{{ t.artist }}</div>
          </div>
          <span class="q-item-dur">{{ formatDuration(t.duration) }}</span>
          <button
            class="q-remove-btn"
            title="从队列移除"
            @click.stop="removeFromQueue(t.id)"
          >
            <AppIcon name="close" :size="13" />
          </button>
        </div>
      </div>

      <div v-else class="queue-empty">当前播放队列为空</div>
    </aside>
  </transition>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.22);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 150;
}

.modal-card {
  width: 400px;
  background: #ffffff;
  border-radius: 14px;
  box-shadow: var(--shadow-modal);
  padding: 20px 22px;
  border: 1px solid var(--border-hairline);
}

.picker-card {
  width: 540px;
  max-height: 78vh;
  display: flex;
  flex-direction: column;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.modal-header h3 {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.close-x {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}

.close-x:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.modal-input {
  width: 100%;
  height: 38px;
  border-radius: 8px;
  border: 1px solid var(--border-control);
  padding: 0 12px;
  font-size: 13.5px;
  outline: none;
  color: var(--text-primary);
}

.modal-input:focus {
  border-color: var(--accent);
}

.modal-input.compact {
  height: 34px;
  flex: 1;
}

.confirm-text {
  font-size: 13.5px;
  color: var(--text-secondary);
  line-height: 1.6;
}

.modal-footer {
  margin-top: 20px;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.picker-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.compact-btn {
  height: 34px;
  white-space: nowrap;
}

.picker-list {
  flex: 1;
  min-height: 200px;
  max-height: 340px;
  overflow-y: auto;
  border: 1px solid var(--border-hairline);
  border-radius: 8px;
  padding: 4px;
}

.picker-row {
  height: 40px;
  padding: 0 10px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
}

.picker-row:hover {
  background: var(--bg-hover);
}

.picker-row.checked {
  background: var(--bg-active-row);
}

.checkbox {
  width: 17px;
  height: 17px;
  border-radius: 4px;
  border: 1.5px solid #c7cbd3;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  flex-shrink: 0;
}

.checkbox.checked {
  background: var(--accent);
  border-color: var(--accent);
}

.p-title {
  flex: 1;
  font-size: 13.5px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.p-artist {
  width: 120px;
  font-size: 12.5px;
  color: var(--text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.p-dur {
  width: 44px;
  text-align: right;
  font-size: 12px;
  color: var(--text-muted);
}

.picker-empty {
  padding: 42px 16px;
  text-align: center;
  color: var(--text-muted);
  font-size: 13px;
}

/* Queue Drawer */
.queue-backdrop {
  position: fixed;
  inset: 54px 0 76px 0;
  z-index: 41;
}

.queue-drawer {
  position: absolute;
  top: 54px;
  right: 0;
  bottom: 76px;
  width: 310px;
  background: #ffffff;
  border-left: 1px solid var(--border-hairline);
  box-shadow: -8px 0 28px rgba(0, 0, 0, 0.06);
  z-index: 42;
  display: flex;
  flex-direction: column;
}

.queue-header {
  padding: 16px 18px 12px;
  border-bottom: 1px solid var(--border-hairline);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.queue-title {
  font-size: 15px;
  font-weight: 600;
}

.queue-sub {
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 2px;
}

.clear-queue-btn {
  font-size: 12.5px;
  color: var(--text-secondary);
  padding: 4px 8px;
  border-radius: 6px;
}

.clear-queue-btn:hover {
  color: #e54d42;
  background: #fff5f5;
}

.queue-list {
  flex: 1;
  overflow-y: auto;
  padding: 6px 8px;
}

.queue-item {
  padding: 8px 10px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.queue-item:hover {
  background: var(--bg-hover);
}

.queue-item.active {
  background: var(--bg-active-row);
}

.queue-item.active .q-item-title,
.queue-item.active .q-item-artist {
  color: var(--accent);
}

.q-item-main {
  flex: 1;
  min-width: 0;
  cursor: pointer;
}

.q-item-title {
  font-size: 13.5px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.q-item-artist {
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.q-item-dur {
  font-size: 12px;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.q-remove-btn {
  opacity: 0;
  width: 22px;
  height: 22px;
  border-radius: 5px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}

.queue-item:hover .q-remove-btn {
  opacity: 1;
}

.q-remove-btn:hover {
  color: #e54d42;
  background: rgba(0, 0, 0, 0.05);
}

.queue-empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
  font-size: 13px;
}

.queue-slide-enter-active,
.queue-slide-leave-active {
  transition: transform 0.2s ease;
}

.queue-slide-enter-from,
.queue-slide-leave-to {
  transform: translateX(100%);
}
</style>
