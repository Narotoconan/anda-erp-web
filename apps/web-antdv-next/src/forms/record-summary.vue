<script setup lang="ts">
import type { statusLabels } from './labels';

import RecordStatus from './record-status.vue';

defineProps<{
  name: string;
  detail: string;
  status: keyof typeof statusLabels;
  notice?: string;
}>();
</script>

<template>
  <div
    class="mb-4 flex items-center gap-3 rounded-2xl px-4 py-3.5"
    :class="
      notice ? 'bg-foreground/[0.08] dark:bg-foreground/10' : 'bg-muted/70'
    "
  >
    <div class="min-w-0 flex-1 break-all">
      <div class="erp-section-title">{{ name }}</div>
      <div
        class="erp-body mt-0.5"
        :class="notice ? 'text-foreground/75' : 'text-muted-foreground'"
      >
        {{ detail }}
      </div>
    </div>
    <RecordStatus :status="status" />
  </div>
  <p v-if="notice" class="erp-body text-pretty px-1 text-center">
    {{ notice }}
  </p>
</template>
