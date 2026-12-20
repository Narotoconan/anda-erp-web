<script setup lang="ts">
import type { DefaultSkuRow } from './model';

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

import { validateDefaultSkus } from './model';

const props = defineProps<{
  canUndo: boolean;
  removedLabel?: string;
  rows: DefaultSkuRow[];
  validateSeq: number;
}>();

const emit = defineEmits<{
  add: [];
  change: [index: number, field: 'model' | 'name', value: string];
  clearAll: [];
  remove: [index: number];
  undo: [];
}>();

const id = useId();
const sectionRef = useTemplateRef<HTMLElement>('section');
const touched = reactive(
  new WeakMap<DefaultSkuRow, { model?: boolean; name?: boolean }>(),
);

function touchRow(row: DefaultSkuRow, field: 'model' | 'name') {
  const state = touched.get(row) ?? {};
  state[field] = true;
  touched.set(row, state);
}

watch(
  () => props.validateSeq,
  (seq) => {
    if (seq <= 0) return;
    for (const row of props.rows) {
      touched.set(row, { name: true, model: true });
    }
  },
);

const rawErrors = computed(() => validateDefaultSkus(props.rows));

const errors = computed(() =>
  props.rows.map((row, index) => {
    const raw = rawErrors.value[index] ?? { name: '', model: '' };
    const state = touched.get(row);
    // 重名错误在两行都已填写时即时呈现，方便定位重复项；空值提示等待触摸或提交后展示。
    const isDuplicate = raw.name.includes('重复');
    return {
      name: state?.name || isDuplicate ? raw.name : '',
      model: state?.model ? raw.model : '',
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

const labels = {
  name: '规格名称',
  model: '型号（选填）',
} as const;
</script>

<template>
  <section
    ref="section"
    class="bg-card rounded-2xl px-4 py-4 shadow-sm sm:px-5"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <h3 class="erp-section-title">默认规格</h3>
        <span
          class="erp-caption bg-muted text-muted-foreground rounded-full px-2 py-0.5 tabular-nums"
        >
          {{ rows.length }} 项
        </span>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <template v-if="canUndo">
          <span v-if="removedLabel" class="erp-caption text-muted-foreground">
            {{ removedLabel }}
          </span>
          <Button type="link" size="small" @click="emit('undo')"> 撤销 </Button>
        </template>
        <Button
          v-if="rows.length > 0"
          type="link"
          size="small"
          danger
          @click="emit('clearAll')"
        >
          清空全部
        </Button>
        <Button type="link" size="small" @click="handleAdd">
          <template #icon><Plus class="size-4" /></template>
          添加默认规格
        </Button>
      </div>
    </div>

    <p class="erp-caption text-muted-foreground mt-1">
      只影响之后新建的货物档案，不会补录或覆盖已有货物档案的规格型号。名称忽略英文大小写查重。
    </p>

    <button
      v-if="rows.length === 0"
      type="button"
      class="erp-body border-border text-muted-foreground hover:border-primary hover:text-primary mt-3 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed bg-transparent py-4 transition-colors focus-visible:outline-2 focus-visible:outline-primary"
      @click="handleAdd"
    >
      <Plus class="size-4" />
      <span>暂未配置默认规格，点击添加第 1 项</span>
    </button>

    <template v-else>
      <div
        aria-hidden="true"
        class="erp-body mt-4 mb-2 hidden grid-cols-[24px_1fr_1fr_44px] gap-3 sm:grid"
      >
        <span class="col-start-2 font-medium">
          规格名称 <span class="text-destructive">*</span>
        </span>
        <span class="font-medium">型号（选填）</span>
      </div>
      <fieldset
        v-for="(row, index) in rows"
        :key="row.key"
        class="erp-body grid min-w-0 grid-cols-[24px_1fr_44px] items-start gap-x-3 sm:grid-cols-[24px_1fr_1fr_44px]"
      >
        <legend class="sr-only">默认规格 {{ index + 1 }}</legend>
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
              field === 'name' ? '如：4kg、8kg' : '选填，最多 50 个字符'
            "
            :aria-required="field === 'name'"
            :aria-invalid="!!errors[index]?.[field]"
            :aria-describedby="`${id}-${row.key}-${field}`"
            :status="errors[index]?.[field] ? 'error' : undefined"
            @update:value="emit('change', index, field, $event)"
            @blur="touchRow(row, field)"
          />
          <span
            :id="`${id}-${row.key}-${field}`"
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
          :aria-label="`移除默认规格 ${index + 1}`"
          @click="emit('remove', index)"
        >
          移除
        </Button>
      </fieldset>
    </template>
  </section>
</template>
