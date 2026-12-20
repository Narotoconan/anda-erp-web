<script setup lang="ts">
import type { GoodsCategoryNodeType } from '#/api';

import { computed } from 'vue';

import { nodeTypeBadgeClasses, nodeTypeLabels } from './model';

const { nodeType, compact = false } = defineProps<{
  compact?: boolean;
  nodeType: GoodsCategoryNodeType;
}>();

const label = computed(() => nodeTypeLabels[nodeType]);
const badgeClass = computed(() => nodeTypeBadgeClasses[nodeType]);
</script>

<template>
  <span
    class="inline-flex shrink-0 items-center rounded-full font-medium whitespace-nowrap"
    :class="[
      badgeClass,
      compact ? 'erp-caption gap-1 px-2 py-0.5' : 'erp-body gap-1.5 px-3 py-1',
    ]"
  >
    <svg
      aria-hidden="true"
      class="shrink-0"
      :class="compact ? 'size-3.5' : 'size-4'"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path
        v-if="nodeType === 'category'"
        d="M2.5 5.75A1.75 1.75 0 0 1 4.25 4h3.2c.46 0 .9.22 1.18.6l.87 1.15c.28.38.72.6 1.18.6h5.07A1.75 1.75 0 0 1 17.5 8.1v6.15A1.75 1.75 0 0 1 15.75 16H4.25a1.75 1.75 0 0 1-1.75-1.75v-8.5Z"
      />
      <g v-else>
        <path d="M10 2.75 16.5 6.2v7.6L10 17.25 3.5 13.8V6.2L10 2.75Z" />
        <path d="M10 10v7.25M16.5 6.2 10 10 3.5 6.2" />
      </g>
    </svg>
    <span>{{ label }}</span>
  </span>
</template>
