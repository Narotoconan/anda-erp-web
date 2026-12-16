<script setup lang="ts">
import type { CustomerContact } from '#/api';

import { Plus } from '@vben/icons';

import { Button, Input } from 'antdv-next';

import { contactError, contactLabels } from './model';

defineProps<{ rows: CustomerContact[]; validate: boolean }>();
const emit = defineEmits<{
  add: [];
  remove: [index: number];
  change: [index: number, field: keyof CustomerContact, value: string];
}>();
const contactExamples = {
  name: '如：王明',
  description: '如：采购',
  contact_info: '电话或其他联系方式',
};
const fields = ['name', 'description', 'contact_info'] as const;
</script>
<template>
  <section class="bg-card rounded-2xl px-4 shadow-sm sm:px-5">
    <div class="py-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <h3 class="erp-section-title">联系人</h3>
          <span
            class="erp-caption bg-muted text-muted-foreground rounded-full px-2 py-0.5 tabular-nums"
            >{{ rows.length }} / 3</span>
        </div>
        <Button
          type="link"
          size="small"
          :disabled="rows.length >= 3"
          @click="emit('add')"
        >
          <template #icon><Plus class="size-4" /></template>
          添加联系人
        </Button>
      </div>
      <p class="erp-caption text-muted-foreground mt-1">
        最多添加 3 位联系人。填写姓名时须同时填写联系方式。
      </p>
    </div>
    <fieldset
      v-for="(row, index) in rows"
      :key="index"
      class="border-border/70 min-w-0 border-t py-4"
    >
      <div class="mb-3 flex items-center justify-between">
        <span class="erp-body">联系人 {{ index + 1 }}</span>
        <Button type="link" size="small" danger @click="emit('remove', index)">
          移除
        </Button>
      </div>
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_1.4fr]">
        <label
          v-for="field in fields"
          :key="field"
          class="erp-body flex min-w-0 flex-col gap-1.5"
          :class="{ 'col-span-2 sm:col-span-1': field === 'contact_info' }"
        >
          <span>{{ contactLabels[field]
            }}<span
              v-if="field === 'contact_info' && row.name?.trim()"
              class="text-destructive"
            >
              *</span></span>
          <Input
            :placeholder="contactExamples[field]"
            :value="row[field] ?? ''"
            :aria-required="field === 'contact_info' && !!row.name?.trim()"
            @update:value="emit('change', index, field, $event)"
          />
        </label>
      </div>
      <p
        v-if="validate && contactError(row)"
        role="alert"
        class="erp-body text-destructive mt-2"
      >
        {{ contactError(row) }}
      </p>
    </fieldset>
  </section>
</template>
