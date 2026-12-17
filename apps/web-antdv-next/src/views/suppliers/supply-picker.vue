<script setup lang="ts">
import type { Supplier } from '#/api';

import { computed, onMounted, ref, shallowRef, watch } from 'vue';

import { useUserStore } from '@vben/stores';

import { Button, Checkbox, message, Select } from 'antdv-next';

import {
  bindSupplierSkusApi,
  getSupplyGoodsApi,
  getSupplyOptionsApi,
} from '#/api';
import { ApiErrorCode, isWriteResultUncertain } from '#/api/error-codes';
import { useAsyncQuery } from '#/composables/use-async-query';
import { useEntityDialog } from '#/composables/use-entity-dialog';
import { editorModalOptions } from '#/forms/editor';
import { isAdminRole } from '#/utils/roles';

const props = defineProps<{ supplier: Supplier }>();
const emit = defineEmits<{ close: []; refresh: []; invalid: [] }>();
const goods = useAsyncQuery(getSupplyGoodsApi);
const selected = shallowRef<string>();
const options = useAsyncQuery((signal) =>
  getSupplyOptionsApi(selected.value ?? '', signal),
);
const goodsItems = computed(
  () =>
    goods.data.value?.map((g) => ({
      label: `${g.name} · ${g.code}`,
      value: g.id,
    })) ?? [],
);
const available = computed(
  () => options.data.value?.filter((s) => s.available_for_new_reference) ?? [],
);
const picked = ref(new Map<string, string>());
const users = useUserStore();

const {
  DiscardModal,
  Modal,
  busy,
  modalApi: modal,
  runWrite,
} = useEntityDialog({
  isDirty: () => picked.value.size > 0,
  modalOptions: editorModalOptions(true),
  onClose: () => emit('close'),
  onRefresh: () => emit('refresh'),
});

watch(selected, () => {
  if (selected.value) void options.load();
  else options.clear();
});
onMounted(() => {
  void goods.load();
});
function toggle(code: string, name: string) {
  if (picked.value.has(code)) picked.value.delete(code);
  else picked.value.set(code, name);
}
function save() {
  let bound: undefined | { added: number; existing: number };
  return runWrite(
    async () => {
      bound = await bindSupplierSkusApi(props.supplier.id, [
        ...picked.value.keys(),
      ]);
    },
    {
      canRun: () =>
        picked.value.size > 0 &&
        isAdminRole(users.userRoles) &&
        props.supplier.status === 'enabled',
      onError(_error, code) {
        if (isWriteResultUncertain(code)) {
          emit('refresh');
          emit('close');
          return true;
        }
        if (
          code === ApiErrorCode.Forbidden ||
          code === ApiErrorCode.ResourceNotFound
        ) {
          emit('invalid');
          return true;
        }
        return true;
      },
      onSuccess() {
        if (bound)
          message.success(
            `已添加 ${bound.added} 个规格，已有 ${bound.existing} 个`,
          );
        emit('refresh');
        emit('close');
      },
    },
  );
}
</script>
<template>
  <Modal title="添加供应货物" :closable="!busy">
    <section class="bg-card space-y-3 rounded-2xl p-5" :inert="busy">
      <h3 class="erp-section-title">{{ supplier.name }}</h3>
      <Button v-if="goods.failed.value" @click="goods.load()">
        重新加载货物
      </Button>
      <Select
        v-else
        v-model:value="selected"
        aria-label="选择货物"
        class="w-full"
        :show-search="{ optionFilterProp: 'label' }"
        :options="goodsItems"
        :loading="goods.loading.value"
        placeholder="按货物名称或编码查找"
      />
      <p v-if="options.loading.value">正在加载规格…</p>
      <Button v-else-if="options.failed.value" @click="options.load()">
        重新加载规格
      </Button>
      <p v-else-if="selected && !available.length">该货物暂无可用规格</p>
      <div class="max-h-64 overflow-auto">
        <div
          v-for="sku in available"
          :key="sku.code"
          class="border-border border-b py-3"
        >
          <Checkbox
            :checked="picked.has(sku.code)"
            @change="toggle(sku.code, sku.name)"
          >
            {{ [sku.name, sku.model, sku.code].filter(Boolean).join(' · ') }}
          </Checkbox>
        </div>
      </div>
      <p class="erp-body text-muted-foreground">
        已选 {{ picked.size }} 个规格，切换货物可继续选择。
      </p>
      <div class="flex flex-wrap gap-2">
        <Button
          v-for="[code, name] in picked"
          :key="code"
          size="small"
          @click="picked.delete(code)"
        >
          {{ name }} · {{ code }} ×
        </Button>
      </div>
    </section>
    <template #footer>
      <Button type="text" :disabled="busy" @click="modal.close()">取消</Button>
      <Button
        type="primary"
        :loading="busy"
        :disabled="!picked.size"
        @click="save"
      >
        确认添加
      </Button>
    </template>
  </Modal>
  <DiscardModal>放弃已选的供货规格？</DiscardModal>
</template>
