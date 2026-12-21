<script setup lang="ts">
const {
  title,
  tone = 'primary',
  compact = false,
} = defineProps<{
  compact?: boolean;
  title: string;
  tone?: 'danger' | 'primary';
}>();
</script>

<template>
  <span
    class="flex flex-col items-center text-center"
    :class="compact ? 'gap-2.5' : 'gap-2'"
  >
    <span
      aria-hidden="true"
      class="inline-flex items-center justify-center rounded-2xl"
      :class="[
        compact ? 'size-10' : 'size-11',
        tone === 'danger'
          ? 'bg-destructive/12 text-rose-600 dark:text-rose-400'
          : 'bg-primary/12 text-primary',
      ]"
    >
      <svg
        v-if="tone === 'danger'"
        class="size-5"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path
          d="M10 3.2 17.4 16a1 1 0 0 1-.87 1.5H3.47A1 1 0 0 1 2.6 16L10 3.2Z"
        />
        <path d="M10 8v4" />
        <circle cx="10" cy="14.5" r=".6" fill="currentColor" stroke="none" />
      </svg>
      <svg
        v-else
        class="size-5"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <circle cx="10" cy="10" r="7.5" />
        <path d="M10 9v4.5" />
        <circle cx="10" cy="6.5" r=".7" fill="currentColor" stroke="none" />
      </svg>
    </span>
    <span>{{ title }}</span>
  </span>
</template>
