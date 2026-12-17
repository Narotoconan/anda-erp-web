<script setup lang="ts">
import { formatApiTime } from '#/utils/format-api-time';
defineProps<{ record: { created_at: string; updated_at: string } }>();
</script>

<template>
  <dl
    class="erp-body border-border mt-4 grid grid-cols-1 gap-3 border-t pt-4 sm:grid-cols-2"
  >
    <div>
      <dt class="text-foreground/75 mb-1">创建时间</dt>
      <dd class="tabular-nums">{{ formatApiTime(record.created_at) }}</dd>
    </div>
    <div>
      <dt class="text-foreground/75 mb-1">更新时间</dt>
      <dd class="tabular-nums">{{ formatApiTime(record.updated_at) }}</dd>
    </div>
  </dl>
</template>
