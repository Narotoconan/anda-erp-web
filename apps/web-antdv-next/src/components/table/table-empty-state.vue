<script setup lang="ts">
import { Button } from 'antdv-next';

const {
  loading,
  forbidden,
  failed,
  filtered,
  entityName,
  forbiddenText = undefined,
  failedText = undefined,
  filteredText = undefined,
  emptyText = undefined,
} = defineProps<{
  emptyText?: string;
  entityName: string;
  failed: boolean;
  failedText?: string;
  filtered: boolean;
  filteredText?: string;
  forbidden: boolean;
  forbiddenText?: string;
  loading: boolean;
}>();

const emit = defineEmits<{ retry: [] }>();
</script>

<template>
  <template v-if="!loading">
    <div v-if="forbidden">
      {{ forbiddenText ?? `你没有查看${entityName}的权限` }}
    </div>
    <div v-else-if="failed">
      {{ failedText ?? `${entityName}列表加载失败` }}
      <Button type="link" @click="emit('retry')"> 重试 </Button>
    </div>
    <div v-else>
      {{
        filtered
          ? (filteredText ?? `没有符合筛选条件的${entityName}`)
          : (emptyText ?? `暂无${entityName}`)
      }}
    </div>
  </template>
</template>
