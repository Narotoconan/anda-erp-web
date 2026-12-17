<script setup lang="ts">
import type { SupplierSource } from '#/api';

import { computed } from 'vue';

import { Tooltip } from 'antdv-next';

import {
  formatShopHost,
  sourceBadgeClasses,
  sourceLabels,
  validShop,
} from './model';

const {
  source,
  platform = null,
  shopUrl = null,
  interactive = false,
} = defineProps<{
  source: SupplierSource;
  platform?: null | string;
  shopUrl?: null | string;
  interactive?: boolean;
}>();

const safeHref = computed(() => {
  if (!interactive || source !== 'online_shop' || !shopUrl) return undefined;
  const trimmed = shopUrl.trim();
  return validShop(trimmed) ? trimmed : undefined;
});

const hostText = computed(() =>
  safeHref.value ? formatShopHost(safeHref.value) : '',
);

const label = computed(() => sourceLabels[source]);
const badgeClass = computed(() => sourceBadgeClasses[source]);
</script>

<template>
  <Tooltip v-if="safeHref" :trigger="['hover', 'focus']">
    <template #title>
      <div class="erp-body max-w-64 space-y-0.5">
        <div v-if="platform" class="font-medium">采购平台：{{ platform }}</div>
        <div class="erp-caption truncate opacity-85">{{ hostText }}</div>
        <div class="erp-caption opacity-90">点击直接打开店铺 ↗</div>
      </div>
    </template>
    <a
      :href="safeHref"
      target="_blank"
      rel="noopener noreferrer"
      class="source-link-pill inline-flex rounded-full align-middle no-underline focus-visible:outline-2 focus-visible:outline-primary"
      :aria-label="
        platform
          ? `${label}，采购平台 ${platform}，点击打开店铺`
          : `${label}，点击打开店铺`
      "
    >
      <span
        class="source-link-inner erp-body inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition-shadow"
        :class="badgeClass"
      >
        <svg
          aria-hidden="true"
          class="size-4 shrink-0"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M3 8.5h14l-1.2-4.5H4.2L3 8.5Z" />
          <path d="M4.5 8.5v8h11v-8M8 16.5v-4h4v4" />
        </svg>
        <span>{{ label }}</span>
      </span>
    </a>
  </Tooltip>
  <span
    v-else
    class="erp-body inline-flex items-center gap-1.5 rounded-full px-3 py-1 align-middle font-medium"
    :class="badgeClass"
  >
    <svg
      aria-hidden="true"
      class="size-4 shrink-0"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path
        v-if="source === 'manufacturer_direct'"
        d="M2.5 17.5h15M4 17.5V9l4-2.5V9l4-2.5V17.5M12 10.5l4-2v9M7 13h1.5M10.5 13H12M14 13h.5M5 6.5V3.5h2v2"
      />
      <g v-else-if="source === 'regional_agent'">
        <circle cx="10" cy="6" r="2.2" />
        <circle cx="4.8" cy="14.2" r="2" />
        <circle cx="15.2" cy="14.2" r="2" />
        <path d="M8.7 7.8 6 12.4M11.3 7.8l2.7 4.6M7 14.2h6" />
      </g>
      <g v-else-if="source === 'online_shop'">
        <path d="M3 8.5h14l-1.2-4.5H4.2L3 8.5Z" />
        <path d="M4.5 8.5v8h11v-8M8 16.5v-4h4v4" />
      </g>
      <g v-else>
        <rect x="3.5" y="4.5" width="13" height="11" rx="2" />
        <path d="M7.5 10h.01M10 10h.01M12.5 10h.01" />
      </g>
    </svg>
    <span>{{ label }}</span>
  </span>
</template>

<style scoped>
.source-link-pill:hover .source-link-inner {
  box-shadow: inset 0 0 0 1px currentcolor;
}

.source-link-pill:active .source-link-inner {
  transform: scale(0.97);
}

@media (prefers-reduced-motion: reduce) {
  .source-link-pill:active .source-link-inner {
    transform: none;
  }
}
</style>
