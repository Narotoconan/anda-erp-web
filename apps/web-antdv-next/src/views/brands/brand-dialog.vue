<script setup lang="ts">
import type { BrandAction } from './model';

import type { Brand, BrandInput } from '#/api';

import { shallowRef } from 'vue';

import { useUserStore } from '@vben/stores';

import { Alert, Button, message } from 'antdv-next';

import { useVbenForm } from '#/adapter/form';
import {
  createBrandApi,
  deleteBrandApi,
  setBrandStatusApi,
  updateBrandApi,
} from '#/api';
import { ApiErrorCode, getApiErrorMessage } from '#/api/error-codes';
import { useEntityDialog } from '#/composables/use-entity-dialog';
import ConfirmTitle from '#/forms/confirm-title.vue';
import {
  detailModalOptions,
  editorFieldConfig,
  editorGroup,
  editorModalOptions,
} from '#/forms/editor';
import { discardPrompt, unchangedMessage } from '#/forms/labels';
import RecordSummary from '#/forms/record-summary.vue';
import RecordTimes from '#/forms/record-times.vue';
import { isAdminRole } from '#/utils/roles';

import { brandChanges, normalizeBrand } from './model';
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
const confirmNotices: Partial<
  Record<BrandAction, { headline: string; notice: string }>
> = {
  enable: {
    headline: '货物档案将可重新选择该品牌',
    notice: '启用后立即可用于新建或改选货物品牌。',
  },
  disable: {
    headline: '新增或改选货物品牌时将无法选择该品牌',
    notice: '已有货物保留原品牌关联。',
  },
  delete: {
    headline: '删除后无法恢复',
    notice: '已有货物保留原关联，不会自动关联到同名新品牌。',
  },
};
const detailLabels = {
  company_name: '品牌企业名称',
  remark: '备注',
};
const { action, target } = props;
const users = useUserStore();
const conflict = shallowRef<string>();
const editing = action === 'create' || action === 'edit';
const confirming =
  action === 'enable' || action === 'disable' || action === 'delete';
const destructive = action === 'disable' || action === 'delete';
const confirmCopy = confirmNotices[action];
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

const { DiscardModal, Modal, busy, invalidTarget, modalApi, runWrite } =
  useEntityDialog({
    isDirty: () => !!formApi.form.meta?.dirty,
    modalOptions:
      action === 'view'
        ? detailModalOptions
        : editorModalOptions(editing, confirming),
    onClose: () => emit('close'),
    onRefresh: (page) => emit('refresh', page),
  });

function save(values?: BrandInput) {
  return runWrite(
    async () => {
      conflict.value = undefined;
      if (action === 'create' && values) {
        await createBrandApi(normalizeBrand(values));
        return;
      }
      if (!target) return false;
      switch (action) {
        case 'delete': {
          if (target.status !== 'disabled') return false;
          await deleteBrandApi(target.id);
          return;
        }
        case 'disable':
        case 'enable': {
          await setBrandStatusApi(
            target.id,
            action === 'enable' ? 'enabled' : 'disabled',
          );
          return;
        }
        case 'edit': {
          if (!values) return false;
          const changes = brandChanges(target, values);
          if (Object.keys(changes).length === 0) {
            message.info(unchangedMessage);
            return false;
          }
          await updateBrandApi(target.id, changes);
          return;
        }
        default: {
          return false;
        }
      }
    },
    {
      canRun: () => isAdminRole(users.userRoles),
      refreshPage: action === 'create' ? 1 : undefined,
      onError(error, code) {
        if (editing && code === ApiErrorCode.NameExists) {
          // 品牌名称和企业名称共用业务码，服务端没有返回冲突字段。
          conflict.value = getApiErrorMessage(error);
          return true;
        }
        if (
          action === 'delete' &&
          code === ApiErrorCode.DisableBeforeDelete &&
          target
        ) {
          emit('close');
          emit('refresh');
          emit('review', target);
          return true;
        }
        return false;
      },
    },
  );
}

function confirm() {
  if (schema.length > 0) void formApi.validateAndSubmit();
  else void save();
}
</script>

<template>
  <Modal
    :title="confirming ? `${dialogTitles[action]}品牌？` : dialogTitles[action]"
    :closable="!busy"
  >
    <template v-if="confirming" #title>
      <ConfirmTitle
        :title="`${dialogTitles[action]}品牌？`"
        :tone="destructive ? 'danger' : 'primary'"
      />
    </template>
    <RecordSummary
      v-if="target && !editing"
      :name="target.name"
      :detail="target.code"
      :status="target.status"
      :tone="destructive ? 'danger' : 'primary'"
      :headline="
        confirming && !invalidTarget ? confirmCopy?.headline : undefined
      "
      :notice="confirming && !invalidTarget ? confirmCopy?.notice : undefined"
    />
    <Alert
      v-if="invalidTarget"
      type="error"
      show-icon
      title="品牌已不存在或你无权操作，请返回列表核对。"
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
