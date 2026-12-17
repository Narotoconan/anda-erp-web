<script setup lang="ts">
import type { EntityStatus } from '#/api';

import { Switch, Tag } from 'antdv-next';

import { statusLabels } from '#/forms/labels';

const {
  status,
  label,
  editable = false,
  disabled = false,
} = defineProps<{
  disabled?: boolean;
  editable?: boolean;
  label: string;
  status: EntityStatus;
}>();

const emit = defineEmits<{
  toggle: [next: EntityStatus];
}>();
</script>

<template>
  <Tag v-if="!editable" :color="status === 'enabled' ? 'green' : 'default'">
    {{ statusLabels[status] }}
  </Tag>
  <Switch
    v-else
    :aria-label="label"
    :checked="status === 'enabled'"
    checked-children="启用"
    un-checked-children="停用"
    :disabled="disabled"
    @change="emit('toggle', status === 'enabled' ? 'disabled' : 'enabled')"
  />
</template>
