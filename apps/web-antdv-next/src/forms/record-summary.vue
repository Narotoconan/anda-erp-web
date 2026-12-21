<script setup lang="ts">
import type { statusLabels } from './labels';

import { computed } from 'vue';

import RecordStatus from './record-status.vue';

const props = defineProps<{
  detail: string;
  headline?: string;
  name: string;
  notice?: string;
  status: keyof typeof statusLabels;
  tone?: 'danger' | 'primary';
}>();

const isConfirmMode = computed(() => Boolean(props.notice || props.headline));
const resolvedTone = computed<'danger' | 'primary'>(
  () => props.tone ?? (props.status === 'enabled' ? 'danger' : 'primary'),
);
</script>

<template>
  <!-- 二次确认态（方案 1）：后果警示卡置顶作为视觉主角，轻对象核对胶囊置底作为辅助信息。 -->
  <div v-if="isConfirmMode" class="space-y-3">
    <div
      class="rounded-2xl border px-4 py-3.5 text-left"
      :class="
        resolvedTone === 'danger'
          ? 'border-destructive/20 bg-destructive/[0.07] dark:border-destructive/30 dark:bg-destructive/15'
          : 'border-primary/20 bg-primary/[0.08] dark:border-primary/30 dark:bg-primary/15'
      "
    >
      <p
        v-if="headline"
        class="erp-body font-semibold"
        :class="
          resolvedTone === 'danger'
            ? 'text-rose-700 dark:text-rose-300'
            : 'text-primary'
        "
      >
        {{ headline }}
      </p>
      <p
        v-if="notice"
        class="erp-body text-pretty"
        :class="
          headline
            ? 'text-foreground/85 mt-1.5'
            : resolvedTone === 'danger'
              ? 'font-medium text-rose-700 dark:text-rose-300'
              : 'text-primary font-medium'
        "
      >
        {{ notice }}
      </p>
    </div>

    <div
      class="border-border/80 bg-foreground/[0.05] dark:bg-foreground/[0.06] erp-caption text-muted-foreground flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 rounded-xl border px-3 py-2 text-center"
    >
      <span class="inline-flex items-center gap-1.5">
        <svg
          aria-hidden="true"
          class="size-3.5 shrink-0 opacity-75"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M10 2.75 16.5 6.2v7.6L10 17.25 3.5 13.8V6.2L10 2.75Z" />
          <path d="M10 10v7.25M16.5 6.2 10 10 3.5 6.2" />
        </svg>
        <span class="text-foreground/90 font-medium break-all">
          {{ name }}
        </span>
      </span>
      <span class="inline-flex items-center gap-1.5 break-all tabular-nums">
        <span aria-hidden="true" class="opacity-50">·</span>
        <span>{{ detail }}</span>
      </span>
    </div>
  </div>

  <!-- 常规详情/非确认摘要态：保持原有卡片结构。 -->
  <div
    v-else
    class="bg-muted/70 mb-4 flex items-center gap-3 rounded-2xl px-4 py-3.5"
  >
    <div class="min-w-0 flex-1 break-all">
      <div class="erp-section-title">{{ name }}</div>
      <div class="erp-body text-muted-foreground mt-0.5">
        {{ detail }}
      </div>
    </div>
    <RecordStatus :status="status" />
  </div>
</template>
