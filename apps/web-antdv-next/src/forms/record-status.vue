<script setup lang="ts">
import { statusLabels } from './labels';

defineProps<{ status: keyof typeof statusLabels; code?: string }>();
</script>

<template>
  <span
    class="erp-caption text-muted-foreground inline-flex items-center gap-2"
  >
    <span v-if="code" class="tabular-nums">{{ code }}</span>
    <span
      class="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 whitespace-nowrap"
      :class="
        status === 'enabled'
          ? 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
          : 'bg-foreground/[0.07] text-muted-foreground'
      "
    >
      <span class="size-1.5 rounded-full bg-current" aria-hidden="true"></span>
      已{{ statusLabels[status] }}
    </span>
  </span>
</template>
