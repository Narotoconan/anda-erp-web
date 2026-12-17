<script setup lang="ts">
import type { SupplierContact } from '#/api';

import {
  computed,
  nextTick,
  reactive,
  useId,
  useTemplateRef,
  watch,
} from 'vue';

import { Plus } from '@vben/icons';

import { Button, Input } from 'antdv-next';

import { contactError } from './model';

const props = defineProps<{
  rows: SupplierContact[];
  validateSeq: number;
  canUndo: boolean;
  removedName?: string;
}>();

const emit = defineEmits<{
  add: [];
  remove: [index: number];
  undo: [];
  change: [index: number, field: keyof SupplierContact, value: string];
}>();

const id = useId();
const sectionRef = useTemplateRef<HTMLElement>('section');
const touched = reactive(
  new WeakMap<SupplierContact, { name?: boolean; contact_info?: boolean }>(),
);

function touchRow(row: SupplierContact, field: keyof SupplierContact) {
  const state = touched.get(row) ?? {};
  state[field] = true;
  touched.set(row, state);
}

watch(
  () => props.validateSeq,
  (seq) => {
    if (seq <= 0) return;
    for (const row of props.rows) {
      touched.set(row, { name: true, contact_info: true });
    }
  },
);

const errors = computed(() =>
  props.rows.map((row) => {
    const state = touched.get(row);
    if (!state) return { name: '', contact_info: '' };
    const result = contactError(row);
    return {
      name: state.name ? result.name : '',
      contact_info: state.contact_info ? result.contact_info : '',
    };
  }),
);

async function handleAdd() {
  const prevCount = props.rows.length;
  emit('add');
  await nextTick();
  if (props.rows.length > prevCount) {
    const sets = sectionRef.value?.querySelectorAll('fieldset');
    sets?.[sets.length - 1]?.querySelector<HTMLInputElement>('input')?.focus();
  }
}

const labels: Record<keyof SupplierContact, string> = {
  name: '姓名',
  contact_info: '联系方式',
};
</script>

<template>
  <section
    ref="section"
    class="bg-card rounded-2xl px-4 py-4 shadow-sm sm:px-5"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <h3 class="erp-section-title">联系人</h3>
        <span
          class="erp-caption bg-muted text-muted-foreground rounded-full px-2 py-0.5 tabular-nums"
        >
          {{ rows.length }} / 5
        </span>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <template v-if="canUndo">
          <span v-if="removedName" class="erp-caption text-muted-foreground">
            已移除「{{ removedName }}」
          </span>
          <Button type="link" size="small" @click="emit('undo')">
            撤销移除
          </Button>
        </template>
        <Button
          type="link"
          size="small"
          :disabled="rows.length >= 5"
          @click="handleAdd"
        >
          <template #icon><Plus class="size-4" /></template>添加联系人
        </Button>
      </div>
    </div>
    <p class="erp-caption text-muted-foreground mt-1">
      最多添加 5 位联系人，添加后姓名与联系方式均须填写。
    </p>

    <button
      v-if="!rows.length"
      type="button"
      class="erp-body border-border text-muted-foreground hover:border-primary hover:text-primary mt-3 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed bg-transparent py-4 transition-colors focus-visible:outline-2 focus-visible:outline-primary"
      @click="handleAdd"
    >
      <Plus class="size-4" />
      <span>暂未添加联系人，点击添加第 1 位</span>
    </button>

    <template v-else>
      <div
        aria-hidden="true"
        class="erp-body mt-4 mb-2 hidden grid-cols-[20px_1fr_1.8fr_44px] gap-3 sm:grid"
      >
        <span class="col-start-2 font-medium">
          姓名 <span class="text-destructive">*</span>
        </span>
        <span class="font-medium">
          联系方式 <span class="text-destructive">*</span>
        </span>
      </div>
      <fieldset
        v-for="(row, index) in rows"
        :key="index"
        class="erp-body grid min-w-0 grid-cols-[20px_1fr_44px] items-start gap-x-3 sm:grid-cols-[20px_1fr_1.8fr_44px]"
      >
        <legend class="sr-only">联系人 {{ index + 1 }}</legend>
        <span
          aria-hidden="true"
          class="text-foreground/75 flex h-10 items-center justify-center tabular-nums"
        >
          {{ index + 1 }}
        </span>
        <label
          v-for="(label, field) in labels"
          :key="field"
          class="col-start-2 min-w-0 sm:col-auto"
        >
          <span class="sm:sr-only">{{ label }}</span>
          <Input
            :value="row[field]"
            :placeholder="
              field === 'name' ? '如：张经理' : '手机、座机、微信或邮箱'
            "
            aria-required="true"
            :aria-invalid="!!errors[index]?.[field]"
            :aria-describedby="`${id}-${index}${field}`"
            :status="errors[index]?.[field] ? 'error' : undefined"
            @update:value="emit('change', index, field, $event)"
            @blur="touchRow(row, field)"
          />
          <span
            :id="`${id}-${index}${field}`"
            role="alert"
            class="text-destructive block min-h-[1lh]"
          >
            {{ errors[index]?.[field] }}
          </span>
        </label>
        <Button
          type="link"
          danger
          size="small"
          class="col-start-3 row-start-1 flex h-10 items-center justify-center sm:col-start-4"
          :aria-label="`移除联系人 ${index + 1}`"
          @click="emit('remove', index)"
        >
          移除
        </Button>
      </fieldset>
    </template>
  </section>
</template>
