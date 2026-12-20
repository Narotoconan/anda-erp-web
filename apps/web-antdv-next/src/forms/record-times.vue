<script setup lang="ts">
import { computed } from 'vue';

import { formatApiTime } from '#/utils/format-api-time';

const props = defineProps<{
  record: { created_at: string; updated_at: string };
}>();

function splitDateTime(timestamp: string) {
  const formatted = formatApiTime(timestamp);
  const spaceIndex = formatted.indexOf(' ');
  if (spaceIndex === -1) return { date: formatted, time: '' };
  return {
    date: formatted.slice(0, spaceIndex),
    time: formatted.slice(spaceIndex + 1),
  };
}

const items = computed(() => [
  {
    key: 'created',
    label: '创建时间',
    ...splitDateTime(props.record.created_at),
  },
  {
    key: 'updated',
    label: '更新时间',
    ...splitDateTime(props.record.updated_at),
  },
]);
</script>

<template>
  <dl class="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
    <div
      v-for="item in items"
      :key="item.key"
      class="border-border/75 bg-muted/40 space-y-1 rounded-xl border px-3.5 py-2.5"
    >
      <dt
        class="erp-caption text-muted-foreground flex items-center justify-between gap-2"
      >
        <span>{{ item.label }}</span>
        <svg
          aria-hidden="true"
          class="size-4 shrink-0"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <g v-if="item.key === 'created'">
            <circle cx="10" cy="10" r="7.25" />
            <path d="M10 6.25V10l2.5 1.5" />
          </g>
          <g v-else>
            <path d="M16.5 10a6.5 6.5 0 1 1-1.9-4.6" />
            <path d="M16.5 4v3.5H13" />
          </g>
        </svg>
      </dt>
      <dd class="erp-body text-foreground tabular-nums">
        <span class="font-semibold">{{ item.date }}</span>
        <template v-if="item.time">
          {{ ' '
          }}<span class="erp-caption text-muted-foreground font-normal">
            {{ item.time }}
          </span>
        </template>
      </dd>
    </div>
  </dl>
</template>
