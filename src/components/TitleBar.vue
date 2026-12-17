<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue';
import AppIcon from './AppIcon.vue';
import { store, scheduleSave } from '../store/playerStore';

const showSettings = ref(false);
const settingsWrapRef = ref<HTMLElement | null>(null);

function minimizeWindow() {
  window.pureMusic.windowMinimize();
}

function toggleMaximize() {
  window.pureMusic.windowToggleMaximize().then((max) => {
    store.isMaximized = max;
  });
}

function closeWindow() {
  window.pureMusic.windowClose();
}

function quitApp() {
  window.pureMusic.quitApp();
}

function setCloseBehavior(toTray: boolean) {
  store.closeToTray = toTray;
  scheduleSave();
  showSettings.value = false;
}

function handleDocClick(e: MouseEvent) {
  if (
    showSettings.value &&
    settingsWrapRef.value &&
    !settingsWrapRef.value.contains(e.target as Node)
  ) {
    showSettings.value = false;
  }
}

onMounted(() => document.addEventListener('mousedown', handleDocClick));
onBeforeUnmount(() => document.removeEventListener('mousedown', handleDocClick));
</script>

<template>
  <header class="titlebar">
    <div class="titlebar-left">
      <button
        v-if="store.lyricsOpen"
        class="icon-btn collapse-lyrics-btn"
        title="收起歌词页"
        @click="store.lyricsOpen = false"
      >
        <AppIcon name="chevron-down" :size="18" />
      </button>

      <div class="search-box">
        <AppIcon name="search" :size="15" class="search-icon" />
        <input
          v-model="store.searchQuery"
          type="text"
          placeholder="搜索本地歌曲、歌手、专辑"
          @focus="store.lyricsOpen = false"
        />
        <button
          v-if="store.searchQuery"
          class="clear-btn"
          title="清空搜索"
          @click="store.searchQuery = ''"
        >
          ×
        </button>
      </div>
    </div>

    <div class="titlebar-right">
      <div ref="settingsWrapRef" class="settings-wrap">
        <button class="win-btn" title="设置" @click="showSettings = !showSettings">
          <AppIcon name="settings" :size="15" />
        </button>

        <div v-if="showSettings" class="settings-popover">
          <div class="popover-title">点击右上角关闭按钮时</div>
          <button
            class="popover-option"
            :class="{ active: store.closeToTray }"
            @click="setCloseBehavior(true)"
          >
            <span>最小化到系统托盘后台播放</span>
            <AppIcon v-if="store.closeToTray" name="check" :size="15" class="check-icon" />
          </button>
          <button
            class="popover-option"
            :class="{ active: !store.closeToTray }"
            @click="setCloseBehavior(false)"
          >
            <span>直接退出程序</span>
            <AppIcon v-if="!store.closeToTray" name="check" :size="15" class="check-icon" />
          </button>
          <div class="popover-divider"></div>
          <button class="popover-quit" @click="quitApp">立即退出纯白音乐</button>
        </div>
      </div>

      <button class="win-btn" title="最小化" @click="minimizeWindow">
        <AppIcon name="minimize" :size="15" />
      </button>
      <button
        class="win-btn"
        :title="store.isMaximized ? '向下还原' : '最大化'"
        @click="toggleMaximize"
      >
        <AppIcon :name="store.isMaximized ? 'restore' : 'maximize'" :size="14" />
      </button>
      <button
        class="win-btn close-btn"
        :title="store.closeToTray ? '最小化到托盘' : '关闭'"
        @click="closeWindow"
      >
        <AppIcon name="close" :size="15" />
      </button>
    </div>
  </header>
</template>

<style scoped>
.titlebar {
  height: 54px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 12px 0 22px;
  background: #ffffff;
  -webkit-app-region: drag;
  position: relative;
  z-index: 40;
}

.titlebar-left {
  display: flex;
  align-items: center;
  gap: 10px;
  -webkit-app-region: no-drag;
}

.collapse-lyrics-btn {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
}

.collapse-lyrics-btn:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.search-box {
  width: 240px;
  height: 32px;
  border-radius: 999px;
  background: var(--bg-subtle);
  display: flex;
  align-items: center;
  padding: 0 12px;
  gap: 8px;
  border: 1px solid transparent;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.search-box:focus-within {
  background: #ffffff;
  border-color: var(--accent);
}

.search-icon {
  color: var(--text-muted);
}

.search-box input {
  flex: 1;
  border: none;
  outline: none;
  background: transparent;
  font-size: 13px;
  color: var(--text-primary);
}

.search-box input::placeholder {
  color: var(--text-muted);
}

.clear-btn {
  font-size: 16px;
  line-height: 1;
  color: var(--text-muted);
  padding: 0 2px;
}

.clear-btn:hover {
  color: var(--text-primary);
}

.titlebar-right {
  display: flex;
  align-items: center;
  gap: 2px;
  -webkit-app-region: no-drag;
}

.win-btn {
  width: 36px;
  height: 32px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #666a73;
  transition: background 0.12s ease, color 0.12s ease;
}

.win-btn:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.win-btn.close-btn:hover {
  background: #e81123;
  color: #ffffff;
}

.settings-wrap {
  position: relative;
}

.settings-popover {
  position: absolute;
  top: 38px;
  right: 0;
  width: 235px;
  background: #ffffff;
  border: 1px solid var(--border-hairline);
  border-radius: 10px;
  box-shadow: var(--shadow-popover);
  padding: 8px;
  z-index: 100;
}

.popover-title {
  font-size: 12px;
  color: var(--text-muted);
  padding: 4px 10px 6px;
}

.popover-option {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  border-radius: 7px;
  font-size: 13px;
  color: var(--text-primary);
  text-align: left;
}

.popover-option:hover {
  background: var(--bg-hover);
}

.popover-option.active {
  color: var(--accent);
  font-weight: 500;
}

.check-icon {
  color: var(--accent);
}

.popover-divider {
  height: 1px;
  background: var(--border-hairline);
  margin: 6px 4px;
}

.popover-quit {
  width: 100%;
  padding: 8px 10px;
  border-radius: 7px;
  font-size: 13px;
  color: #e54d42;
  text-align: left;
}

.popover-quit:hover {
  background: #fff5f5;
}
</style>
