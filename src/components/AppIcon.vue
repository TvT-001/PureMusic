<script setup lang="ts">
defineProps<{
  name:
    | 'music'
    | 'heart'
    | 'heart-solid'
    | 'folder'
    | 'plus'
    | 'play'
    | 'pause'
    | 'prev'
    | 'next'
    | 'mode-list-loop'
    | 'mode-single-loop'
    | 'mode-shuffle'
    | 'mode-sequential'
    | 'volume'
    | 'mute'
    | 'queue'
    | 'search'
    | 'trash'
    | 'edit'
    | 'chevron-up'
    | 'chevron-down'
    | 'minimize'
    | 'maximize'
    | 'restore'
    | 'close'
    | 'settings'
    | 'playlist'
    | 'add-to-list'
    | 'check';
  size?: number;
}>();
</script>

<template>
  <svg
    :width="size || 18"
    :height="size || 18"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    style="flex-shrink: 0; display: block"
  >
    <template v-if="name === 'music'">
      <path
        d="M9 18V5l12-2v13"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <circle cx="6" cy="18" r="3" stroke="currentColor" stroke-width="1.8" />
      <circle cx="18" cy="16" r="3" stroke="currentColor" stroke-width="1.8" />
    </template>

    <template v-else-if="name === 'heart'">
      <path
        d="M12 20.5s-7.5-4.6-9.3-9C1.4 8.2 3.4 4.5 7 4.5c2.1 0 3.8 1.2 5 2.8 1.2-1.6 2.9-2.8 5-2.8 3.6 0 5.6 3.7 4.3 7-1.8 4.4-9.3 9-9.3 9z"
        stroke="currentColor"
        stroke-width="1.75"
        stroke-linejoin="round"
      />
    </template>

    <template v-else-if="name === 'heart-solid'">
      <path
        d="M12 20.5s-7.5-4.6-9.3-9C1.4 8.2 3.4 4.5 7 4.5c2.1 0 3.8 1.2 5 2.8 1.2-1.6 2.9-2.8 5-2.8 3.6 0 5.6 3.7 4.3 7-1.8 4.4-9.3 9-9.3 9z"
        fill="currentColor"
      />
    </template>

    <template v-else-if="name === 'folder'">
      <path
        d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.38a1.5 1.5 0 0 1 1.17.56L11.2 7H19.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5v-11z"
        stroke="currentColor"
        stroke-width="1.75"
        stroke-linejoin="round"
      />
    </template>

    <template v-else-if="name === 'plus'">
      <path
        d="M12 5v14M5 12h14"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
      />
    </template>

    <template v-else-if="name === 'play'">
      <path d="M8 5.5v13l10.5-6.5L8 5.5z" fill="currentColor" />
    </template>

    <template v-else-if="name === 'pause'">
      <rect x="7" y="5.5" width="3.5" height="13" rx="1" fill="currentColor" />
      <rect x="13.5" y="5.5" width="3.5" height="13" rx="1" fill="currentColor" />
    </template>

    <template v-else-if="name === 'prev'">
      <path d="M6 6v12" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
      <path d="M18 6l-9 6 9 6V6z" fill="currentColor" />
    </template>

    <template v-else-if="name === 'next'">
      <path d="M18 6v12" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
      <path d="M6 6l9 6-9 6V6z" fill="currentColor" />
    </template>

    <template v-else-if="name === 'mode-list-loop'">
      <path
        d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"
        stroke="currentColor"
        stroke-width="1.75"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>

    <template v-else-if="name === 'mode-single-loop'">
      <path
        d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"
        stroke="currentColor"
        stroke-width="1.75"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <path
        d="M11 10.5l1.5-1v5"
        stroke="currentColor"
        stroke-width="1.75"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>

    <template v-else-if="name === 'mode-shuffle'">
      <path
        d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"
        stroke="currentColor"
        stroke-width="1.75"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>

    <template v-else-if="name === 'mode-sequential'">
      <path
        d="M4 7h12M4 12h12M4 17h15M16 14l3 3-3 3"
        stroke="currentColor"
        stroke-width="1.75"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>

    <template v-else-if="name === 'volume'">
      <path
        d="M11 5L6 9H2v6h4l5 4V5zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"
        stroke="currentColor"
        stroke-width="1.75"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>

    <template v-else-if="name === 'mute'">
      <path
        d="M11 5L6 9H2v6h4l5 4V5zM22 9l-6 6M16 9l6 6"
        stroke="currentColor"
        stroke-width="1.75"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>

    <template v-else-if="name === 'queue'">
      <path
        d="M4 6h16M4 12h10M4 18h10M18 13v6M15 16h6"
        stroke="currentColor"
        stroke-width="1.75"
        stroke-linecap="round"
      />
    </template>

    <template v-else-if="name === 'search'">
      <circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="1.75" />
      <path d="M20 20l-3.8-3.8" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" />
    </template>

    <template v-else-if="name === 'trash'">
      <path
        d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>

    <template v-else-if="name === 'edit'">
      <path
        d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>

    <template v-else-if="name === 'chevron-up'">
      <path
        d="M6 15l6-6 6 6"
        stroke="currentColor"
        stroke-width="1.9"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>

    <template v-else-if="name === 'chevron-down'">
      <path
        d="M6 9l6 6 6-6"
        stroke="currentColor"
        stroke-width="1.9"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>

    <template v-else-if="name === 'minimize'">
      <path d="M6 12h12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
    </template>

    <template v-else-if="name === 'maximize'">
      <rect x="6" y="6" width="12" height="12" rx="1.5" stroke="currentColor" stroke-width="1.5" />
    </template>

    <template v-else-if="name === 'restore'">
      <rect x="6" y="8" width="10" height="10" rx="1.2" stroke="currentColor" stroke-width="1.5" />
      <path
        d="M8.5 8V6.2c0-.66.54-1.2 1.2-1.2h7.1c.66 0 1.2.54 1.2 1.2v7.1c0 .66-.54 1.2-1.2 1.2H16"
        stroke="currentColor"
        stroke-width="1.5"
      />
    </template>

    <template v-else-if="name === 'close'">
      <path
        d="M6.5 6.5l11 11M17.5 6.5l-11 11"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
      />
    </template>

    <template v-else-if="name === 'settings'">
      <circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.7" />
      <path
        d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>

    <template v-else-if="name === 'playlist'">
      <path
        d="M4 6h11M4 11h11M4 16h7M18 11v7.5a2.5 2.5 0 1 1-1.8-2.4L18 16v-5l3-1v2"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>

    <template v-else-if="name === 'add-to-list'">
      <path
        d="M4 7h11M4 12h8M4 17h8M17 12v6M14 15h6"
        stroke="currentColor"
        stroke-width="1.75"
        stroke-linecap="round"
      />
    </template>

    <template v-else-if="name === 'check'">
      <path
        d="M5 12.5l4.5 4.5L19 7.5"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>
  </svg>
</template>
