<script setup lang="ts">
import type { CustomerContact } from '#/api';

import { computed, useId } from 'vue';

import { Plus } from '@vben/icons';

import { Button, Input } from 'antdv-next';

import { contactError, contactLabels } from './model';

const props = defineProps<{
  rows: CustomerContact[];
  validate: boolean;
  canUndo: boolean;
}>();
const emit = defineEmits<{
  add: [];
  undo: [];
  remove: [index: number];
  change: [index: number, field: keyof CustomerContact, value: string];
}>();
const id = useId();
const errors = computed(() =>
  props.validate ? props.rows.map(contactError) : [],
);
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
          >
            {{ rows.length }} / 3
          </span>
        </div>
        <div class="flex flex-wrap gap-2">
          <Button v-if="canUndo" type="link" size="small" @click="emit('undo')">
            撤销移除
          </Button>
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
      </div>
      <p class="erp-caption text-muted-foreground mt-1">
        最多添加 3 位联系人。填写姓名时须同时填写联系方式。
      </p>
    </div>
    <div
      v-if="rows.length"
      aria-hidden="true"
      class="contact-grid erp-body mb-2 hidden sm:grid"
    >
      <span
        v-for="field in fields"
        :key="field"
        class="first:col-start-2 font-medium"
      >
        {{ contactLabels[field] }}
      </span>
    </div>
    <fieldset
      v-for="(row, index) in rows"
      :key="index"
      class="contact-grid erp-body grid min-w-0 items-start"
    >
      <legend class="sr-only">联系人 {{ index + 1 }}</legend>
      <span
        aria-hidden="true"
        class="text-foreground/75 flex h-10 items-center justify-center"
      >
        {{ index + 1 }}
      </span>
      <label
        v-for="field in fields"
        :key="field"
        class="relative min-w-0"
        :class="{
          'col-span-2 col-start-2 sm:col-auto': field === 'contact_info',
        }"
      >
        <span class="sm:sr-only">{{ contactLabels[field] }}</span>
        <span
          v-if="field === 'contact_info' && row.name?.trim()"
          aria-hidden="true"
          class="text-destructive sm:absolute sm:top-2.5 sm:-left-2"
        >
          *
        </span>
        <Input
          :placeholder="contactExamples[field]"
          :value="row[field] ?? ''"
          :aria-required="field === 'contact_info' && !!row.name?.trim()"
          :aria-invalid="errors[index]?.field === field"
          :aria-describedby="
            errors[index]?.field === field ? `${id}-${index}` : undefined
          "
          :status="errors[index]?.field === field ? 'error' : undefined"
          @update:value="emit('change', index, field, $event)"
        />
      </label>
      <Button
        class="col-start-4 row-start-1 self-center sm:col-start-5"
        :aria-label="`移除联系人 ${index + 1}`"
        type="link"
        size="small"
        danger
        @click="emit('remove', index)"
      >
        移除
      </Button>
      <p
        class="text-destructive col-start-2 col-end-[-1] min-h-[1lh]"
        :id="`${id}-${index}`"
        role="alert"
        :class="{
          'sm:col-start-3': errors[index]?.field === 'description',
          'sm:col-start-4': errors[index]?.field === 'contact_info',
        }"
      >
        {{ errors[index]?.message }}
      </p>
    </fieldset>
  </section>
</template>

<style scoped>
.contact-grid {
  grid-template-columns: 1.25rem repeat(2, minmax(0, 1fr)) 2.5rem;
  gap: 4px 12px;
}

@media (width >= 640px) {
  .contact-grid {
    grid-template-columns:
      1.25rem repeat(2, minmax(0, 1fr)) minmax(0, 1.43fr)
      2.5rem;
  }
}
</style>
