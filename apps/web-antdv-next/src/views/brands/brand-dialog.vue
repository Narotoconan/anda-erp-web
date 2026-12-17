<script setup lang="ts">
import type { BrandAction } from './model';

import type { Brand, BrandInput } from '#/api';

import { onMounted, ref } from 'vue';

import { useVbenModal } from '@vben/common-ui';
import { useAccessStore, useUserStore } from '@vben/stores';

import { Alert, Button, message } from 'antdv-next';

import { useVbenForm } from '#/adapter/form';
import {
  createBrandApi,
  deleteBrandApi,
  setBrandStatusApi,
  updateBrandApi,
} from '#/api';
import {
  ApiErrorCode,
  getApiErrorCode,
  getApiErrorMessage,
  isWriteResultUncertain,
} from '#/api/error-codes';
import { useDiscardGuard } from '#/composables/use-discard-guard';
import {
  detailModalOptions,
  editorFieldConfig,
  editorGroup,
  editorModalOptions,
} from '#/forms/editor';
import { discardPrompt, unchangedMessage } from '#/forms/labels';
import RecordSummary from '#/forms/record-summary.vue';
import RecordTimes from '#/forms/record-times.vue';

import { brandChanges, canWrite, normalizeBrand } from './model';
import { brandFields } from './schema';
const props = defineProps<{ action: BrandAction; target?: Brand }>();
const emit = defineEmits<{
  close: [];
  review: [brand: Brand];
  refresh: [page?: number];
}>();

const dialogTitles = {
  create: '新建品牌',
  edit: '编辑品牌',
  view: '品牌详情',
  enable: '启用',
  disable: '停用',
  delete: '删除',
};
const notices: Partial<Record<BrandAction, string>> = {
  enable: '启用后，货物可重新选择该品牌。',
  disable: '停用后，新增或改选货物品牌时无法选择该品牌。已有货物保留关联。',
  delete: '删除后无法恢复。已有货物保留原关联，不会自动关联到同名新品牌。',
};
const detailLabels = {
  company_name: '品牌企业名称',
  remark: '备注',
};
const { action, target } = props;
const users = useUserStore();

const access = useAccessStore();
const token = access.accessToken;

const busy = ref(false);
const conflict = ref<string>();
const invalidTarget = ref(false);
const editing = action === 'create' || action === 'edit';
const changingStatus = action === 'enable' || action === 'disable';
const destructive = action === 'disable' || action === 'delete';
const schema = editing
  ? [
      {
        ...editorGroup('品牌资料', brandFields(target), target),
        formItemClass:
          'bg-card rounded-2xl px-4 pt-4 pb-1 shadow-sm sm:px-5 sm:pt-5',
        wrapperClass:
          'grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]',
      },
    ]
  : [];
const [Form, formApi] = useVbenForm({
  commonConfig: editorFieldConfig,
  wrapperClass: editing ? 'grid-cols-1 gap-4' : 'grid-cols-1',
  layout: 'vertical',
  schema,
  showDefaultActions: false,
  handleValuesChange() {
    conflict.value = undefined;
  },

  handleSubmit: (values) => save(values as BrandInput),
});

const { canClose, DiscardModal } = useDiscardGuard(
  () => !!formApi.form.meta?.dirty,
  () => busy.value,
);

const [Modal, modalApi] = useVbenModal({
  closeOnClickModal: false,
  fullscreenButton: false,
  ...(action === 'view'
    ? detailModalOptions
    : editorModalOptions(editing, changingStatus)),
  onBeforeClose: canClose,
  onOpenChange(open) {
    if (!open) emit('close');
  },
});

onMounted(() => modalApi.open());

async function save(values?: BrandInput) {
  if (
    busy.value ||
    invalidTarget.value ||
    token !== access.accessToken ||
    !canWrite(users.userRoles)
  )
    return;
  conflict.value = undefined;
  busy.value = true;
  try {
    if (action === 'create' && values) {
      await createBrandApi(normalizeBrand(values));
    } else if (target) {
      switch (action) {
        case 'delete': {
          if (target.status !== 'disabled') return;
          await deleteBrandApi(target.id);
          break;
        }
        case 'disable':
        case 'enable': {
          await setBrandStatusApi(
            target.id,
            action === 'enable' ? 'enabled' : 'disabled',
          );
          break;
        }
        case 'edit': {
          if (!values) return;
          const changes = brandChanges(target, values);
          if (Object.keys(changes).length === 0) {
            message.info(unchangedMessage);
            return;
          }
          await updateBrandApi(target.id, changes);
          break;
        }
        default: {
          return;
        }
      }
    } else return;
  } catch (error) {
    if (token !== access.accessToken) return;
    const code = getApiErrorCode(error);
    if (editing && code === ApiErrorCode.NameExists) {
      // 品牌名称和企业名称共用业务码，服务端没有返回冲突字段。
      conflict.value = getApiErrorMessage(error);
    } else if (
      action === 'delete' &&
      code === ApiErrorCode.DisableBeforeDelete &&
      target
    ) {
      emit('close');
      emit('refresh');
      emit('review', target);
    } else {
      invalidTarget.value =
        code === ApiErrorCode.ResourceNotFound ||
        code === ApiErrorCode.Forbidden;
      if (invalidTarget.value || isWriteResultUncertain(code)) emit('refresh');
    }
    return;
  } finally {
    busy.value = false;
  }
  if (token !== access.accessToken) return;
  message.success('操作成功');
  emit('close');
  emit('refresh', action === 'create' ? 1 : undefined);
}

function confirm() {
  if (schema.length > 0) void formApi.validateAndSubmit();
  else void save();
}
</script>

<template>
  <Modal
    :title="
      changingStatus ? `${dialogTitles[action]}品牌？` : dialogTitles[action]
    "
    :closable="!busy"
  >
    <RecordSummary
      v-if="target && !editing"
      :name="target.name"
      :detail="target.code"
      :status="target.status"
      :notice="changingStatus && !invalidTarget ? notices[action] : undefined"
    />
    <Alert
      v-if="invalidTarget"
      type="error"
      show-icon
      title="品牌已不存在或你无权操作，请返回列表核对。"
    />
    <Alert
      v-else-if="!changingStatus && target && !editing && action !== 'view'"
      :type="destructive ? 'warning' : 'info'"
      show-icon
      :title="notices[action]"
    />
    <template v-if="action === 'view' && target">
      <dl class="erp-body grid grid-cols-[auto_minmax(0,1fr)] gap-3">
        <template v-for="(label, field) in detailLabels" :key="field">
          <dt class="text-foreground/75">{{ label }}</dt>
          <dd class="break-all whitespace-pre-wrap">
            {{ target[field] || '—' }}
          </dd>
        </template>
      </dl>
      <RecordTimes :record="target" />
    </template>
    <Alert
      v-if="conflict"
      class="mb-4"
      type="error"
      show-icon
      :title="conflict"
    />
    <Form
      v-if="editing"
      :class="{ 'mt-4': invalidTarget }"
      :inert="busy || invalidTarget"
    />
    <p
      v-if="action === 'create'"
      class="erp-caption text-muted-foreground mt-3 px-1"
    >
      保存后自动生成品牌编码，默认启用。
    </p>
    <template #footer>
      <Button
        :type="editing ? 'text' : 'default'"
        :disabled="busy"
        @click="modalApi.close()"
      >
        {{ action === 'view' ? '关闭' : '取消' }}
      </Button>
      <Button
        v-if="action !== 'view'"
        type="primary"
        :loading="busy"
        :danger="destructive"
        :disabled="invalidTarget"
        @click="confirm"
      >
        {{ editing ? '保存品牌' : dialogTitles[action] }}
      </Button>
    </template>
  </Modal>
  <DiscardModal>{{ discardPrompt }}</DiscardModal>
</template>
