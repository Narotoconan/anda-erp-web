<script setup lang="ts">
import type { Supplier } from '#/api';

import { computed, onMounted, ref, watch } from 'vue';

import { useVbenModal } from '@vben/common-ui';
import { useAccessStore, useUserStore } from '@vben/stores';

import { Button, Checkbox, message, Select } from 'antdv-next';

import {
  bindSupplierSkusApi,
  getSupplyGoodsApi,
  getSupplyOptionsApi,
} from '#/api';
import {
  ApiErrorCode,
  getApiErrorCode,
  isWriteResultUncertain,
} from '#/api/error-codes';
import { useDiscardGuard } from '#/composables/use-discard-guard';
import { editorModalOptions } from '#/forms/editor';

import { canWrite } from './model';
import { useSupplierQuery } from './use-supplier-query';
const props = defineProps<{ supplier: Supplier }>();
const emit = defineEmits<{ close: []; refresh: []; invalid: [] }>();
const goods = useSupplierQuery(getSupplyGoodsApi);
const selected = ref<string>();
const options = useSupplierQuery((signal) =>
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
const access = useAccessStore();
const users = useUserStore();
const token = access.accessToken;
const busy = ref(false);
const { canClose, DiscardModal } = useDiscardGuard(
  () => picked.value.size > 0,
  () => busy.value,
);
const [Modal, modal] = useVbenModal({
  ...editorModalOptions(true),
  fullscreenButton: false,
  closeOnClickModal: false,
  onBeforeClose: canClose,
  onOpenChange(open) {
    if (!open) emit('close');
  },
});
watch(selected, () => {
  if (selected.value) void options.load();
  else options.clear();
});
onMounted(() => {
  modal.open();
  void goods.load();
});
function toggle(code: string, name: string) {
  if (picked.value.has(code)) picked.value.delete(code);
  else picked.value.set(code, name);
}
async function save() {
  if (
    picked.value.size === 0 ||
    busy.value ||
    token !== access.accessToken ||
    !canWrite(users.userRoles) ||
    props.supplier.status !== 'enabled'
  )
    return;
  busy.value = true;
  try {
    const result = await bindSupplierSkusApi(props.supplier.id, [
      ...picked.value.keys(),
    ]);
    if (token !== access.accessToken) return;
    message.success(
      `已添加 ${result.added} 个规格，已有 ${result.existing} 个`,
    );
    emit('refresh');
    emit('close');
  } catch (error) {
    const code = getApiErrorCode(error);
    if (isWriteResultUncertain(code)) {
      emit('refresh');
      emit('close');
    } else if (
      code === ApiErrorCode.Forbidden ||
      code === ApiErrorCode.ResourceNotFound
    )
      emit('invalid');
  } finally {
    busy.value = false;
  }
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
