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
import { $t } from '#/locales';
import { formatApiTime } from '#/utils/format-api-time';

import { brandChanges, canWrite, normalizeBrand } from './model';
import { brandFields } from './schema';
const props = defineProps<{ action: BrandAction; target?: Brand }>();
const emit = defineEmits<{
  close: [];
  review: [brand: Brand];
  refresh: [page?: number];
}>();

const { action, target } = props;
const users = useUserStore();

const access = useAccessStore();
const token = access.accessToken;

const busy = ref(false);
const conflict = ref<string>();
const invalidTarget = ref(false);
const editing = action === 'create' || action === 'edit';
const destructive = action === 'disable' || action === 'delete';
const schema = editing ? brandFields(target) : [];
const [Form, formApi] = useVbenForm({
  commonConfig: { controlClass: 'w-full' },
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
  contentClass: 'min-h-0 px-5 pb-5',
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
            message.info($t('sharedForm.unchanged'));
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
  message.success($t('brands.saved'));
  emit('close');
  emit('refresh', action === 'create' ? 1 : undefined);
}

function confirm() {
  if (schema.length > 0) void formApi.validateAndSubmit();
  else void save();
}
</script>

<template>
  <Modal :title="$t(`brands.${action}`)" :closable="!busy">
    <div v-if="target" class="bg-muted mb-4 rounded-md px-4 py-3 break-all">
      <div class="erp-body">{{ target.code }} · {{ target.name }}</div>
      <div class="erp-body text-muted-foreground mt-1">
        {{ $t(`brands.${target.status}`) }}
      </div>
    </div>
    <Alert
      v-if="invalidTarget"
      type="error"
      show-icon
      :title="$t('brands.unavailable')"
    />
    <Alert
      v-else-if="target && !editing && action !== 'view'"
      :type="destructive ? 'warning' : 'info'"
      show-icon
      :title="$t(`brands.${action}Notice`)"
    />
    <dl
      v-if="action === 'view' && target"
      class="erp-body grid grid-cols-[auto_1fr] gap-3"
    >
      <template
        v-for="field in [
          'company_name',
          'remark',
          'created_at',
          'updated_at',
        ] as const"
        :key="field"
      >
        <dt class="text-muted-foreground">{{ $t(`brands.${field}`) }}</dt>
        <dd class="break-all whitespace-pre-wrap">
          {{
            field === 'created_at' || field === 'updated_at'
              ? formatApiTime(target[field])
              : target[field] || '—'
          }}
        </dd>
      </template>
    </dl>
    <div
      v-if="action === 'create'"
      class="erp-body bg-muted text-muted-foreground rounded-lg px-4 py-3"
    >
      {{ $t('brands.autoCode') }}
    </div>
    <Alert
      v-if="conflict"
      class="mt-4"
      type="error"
      show-icon
      :title="conflict"
    />
    <Form v-if="schema.length" class="mt-4" :inert="busy || invalidTarget" />
    <template #footer>
      <Button :disabled="busy" @click="modalApi.close()">
        {{ $t(action === 'view' ? 'brands.close' : 'common.cancel') }}
      </Button>
      <Button
        v-if="action !== 'view'"
        type="primary"
        :loading="busy"
        :danger="destructive"
        :disabled="invalidTarget"
        @click="confirm"
      >
        {{ $t(editing ? 'brands.save' : `brands.${action}`) }}
      </Button>
    </template>
  </Modal>
  <DiscardModal>{{ $t('sharedForm.discard') }}</DiscardModal>
</template>
