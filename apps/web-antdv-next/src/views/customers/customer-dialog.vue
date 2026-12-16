<script setup lang="ts">
import type { CustomerAction } from './model';

import type {
  Customer,
  CustomerContact,
  CustomerDetail,
  CustomerInput,
} from '#/api';

import { onMounted, ref } from 'vue';

import { useVbenModal } from '@vben/common-ui';
import { useAccessStore, useUserStore } from '@vben/stores';

import { Alert, Button, message } from 'antdv-next';

import { useVbenForm } from '#/adapter/form';
import {
  createCustomerApi,
  deleteCustomerApi,
  setCustomerStatusApi,
  updateCustomerApi,
} from '#/api';
import {
  ApiErrorCode,
  getApiErrorCode,
  getApiErrorMessage,
  isWriteResultUncertain,
} from '#/api/error-codes';
import { useDiscardGuard } from '#/composables/use-discard-guard';
import { editorModalOptions } from '#/forms/editor';
import { discardPrompt, statusLabels, unchangedMessage } from '#/forms/labels';
import { formatApiTime } from '#/utils/format-api-time';

import ContactEditor from './contact-editor.vue';
import {
  canWrite,
  contactError,
  contactLabels,
  contactsChanged,
  customerChanges,
  customerTypeLabels,
  normalizeCustomer,
} from './model';
import { customerFields } from './schema';
const props = defineProps<{ action: CustomerAction; target?: Customer }>();
const emit = defineEmits<{
  close: [];
  review: [customer: Customer];
  refresh: [page?: number];
}>();

const dialogTitles = {
  create: '新建客户',
  edit: '编辑客户',
  view: '查看详情',
  enable: '启用',
  disable: '停用',
  delete: '删除',
};
const notices: Partial<Record<CustomerAction, string>> = {
  enable: '启用后，新增业务可再次选择此客户。',
  disable: '停用后，新增业务将无法选择此客户。已有记录保留，单位名称仍被占用。',
  delete: '删除后无法恢复。已有记录保留原关联，新建同名客户不会继承这些记录。',
};
const detailLabels = { created_at: '创建时间', updated_at: '更新时间' };
const { action, target } = props;
const users = useUserStore();

const access = useAccessStore();
const token = access.accessToken;

const busy = ref(false);
const conflict = ref<string>();
const invalidTarget = ref(false);
const editing = action === 'create' || action === 'edit';
const destructive = action === 'disable' || action === 'delete';
const contacts = ref<CustomerContact[]>(
  (target?.contacts ?? []).map((row) => ({ ...row })),
);
function addContact() {
  if (contacts.value.length < 3) contacts.value.push({});
}
function updateContact(
  index: number,
  field: keyof CustomerContact,
  value: string,
) {
  const row = contacts.value[index];
  if (row) row[field] = value;
}
const validateContacts = ref(false);
const detail =
  action === 'view' && target && 'created_at' in target
    ? (target as CustomerDetail)
    : undefined;
const schema = editing ? customerFields(target) : [];
const [Form, formApi] = useVbenForm({
  commonConfig: { controlClass: 'w-full', formItemClass: 'mb-0' },
  wrapperClass:
    'grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]',
  layout: 'vertical',
  schema,
  showDefaultActions: false,
  handleValuesChange() {
    conflict.value = undefined;
  },

  handleSubmit: (values) =>
    save({ ...values, contacts: contacts.value } as CustomerInput),
});

const { canClose, DiscardModal } = useDiscardGuard(
  () =>
    !!formApi.form.meta?.dirty ||
    contactsChanged(target?.contacts ?? [], contacts.value),
  () => busy.value,
);

const [Modal, modalApi] = useVbenModal({
  closeOnClickModal: false,
  fullscreenButton: false,
  ...editorModalOptions(editing),
  onBeforeClose: canClose,
  onOpenChange(open) {
    if (!open) emit('close');
  },
});

onMounted(() => modalApi.open());

async function save(values?: CustomerInput) {
  if (
    busy.value ||
    invalidTarget.value ||
    token !== access.accessToken ||
    !canWrite(users.userRoles)
  )
    return;
  if (editing) {
    validateContacts.value = true;
    if (contacts.value.some(contactError)) return;
  }
  conflict.value = undefined;
  busy.value = true;
  try {
    if (action === 'create' && values) {
      await createCustomerApi(normalizeCustomer(values));
    } else if (target) {
      switch (action) {
        case 'delete': {
          if (target.status !== 'disabled') return;
          await deleteCustomerApi(target.id);
          break;
        }
        case 'disable':
        case 'enable': {
          await setCustomerStatusApi(
            target.id,
            action === 'enable' ? 'enabled' : 'disabled',
          );
          break;
        }
        case 'edit': {
          if (!values) return;
          const changes = customerChanges(target, values);
          if (Object.keys(changes).length === 0) {
            message.info(unchangedMessage);
            return;
          }
          await updateCustomerApi(target.id, changes);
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
      conflict.value = [
        getApiErrorMessage(error),
        '请核对客户类型，并查找同名单位（含已停用单位）。',
      ]
        .filter(Boolean)
        .join(' ');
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
  <Modal :title="dialogTitles[action]" :closable="!busy">
    <div
      v-if="target && !editing"
      class="bg-muted mb-4 rounded-md px-4 py-3 break-all"
    >
      <div class="erp-body">{{ target.code }} · {{ target.name }}</div>
      <div class="erp-body text-muted-foreground mt-1">
        {{ customerTypeLabels[target.customer_type] }} ·
        {{ statusLabels[target.status] }}
      </div>
    </div>
    <Alert
      v-if="invalidTarget"
      type="error"
      show-icon
      title="客户已不存在或你无权操作，请返回列表核对。"
    />
    <Alert
      v-else-if="target && !editing && action !== 'view'"
      :type="destructive ? 'warning' : 'info'"
      show-icon
      :title="notices[action]"
    />
    <dl v-if="detail" class="erp-body grid grid-cols-[auto_1fr] gap-3">
      <dt class="text-muted-foreground">联系人</dt>
      <dd class="break-all">
        <div v-for="(row, index) in detail.contacts" :key="index" class="mb-2">
          <div
            v-for="key in ['name', 'description', 'contact_info'] as const"
            :key="key"
          >
            {{ contactLabels[key] }} · {{ row[key] || '—' }}
          </div>
        </div>
        <span v-if="!detail.contacts.length">—</span>
      </dd>
      <template
        v-for="field in ['created_at', 'updated_at'] as const"
        :key="field"
      >
        <dt class="text-muted-foreground">{{ detailLabels[field] }}</dt>
        <dd>{{ formatApiTime(detail[field]) }}</dd>
      </template>
    </dl>
    <div v-if="editing" class="customer-editor space-y-4">
      <Alert v-if="conflict" type="error" show-icon :title="conflict" />
      <section class="bg-card rounded-2xl p-4 shadow-sm sm:p-5">
        <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 class="erp-section-title">基本资料</h3>
          <div
            v-if="target"
            class="erp-caption text-muted-foreground flex items-center gap-3"
          >
            <span class="tabular-nums">{{ target.code }}</span>
            <span class="inline-flex items-center gap-1.5"><span
                class="size-1.5 rounded-full"
                :class="
                  target.status === 'enabled'
                    ? 'bg-emerald-500'
                    : 'bg-muted-foreground'
                "
              ></span>{{ statusLabels[target.status] }}</span>
          </div>
        </div>
        <Form :inert="busy || invalidTarget" />
        <p v-if="!target" class="erp-caption text-muted-foreground mt-3">
          保存后自动生成客户编码，默认启用。
        </p>
      </section>
      <ContactEditor
        :rows="contacts"
        :validate="validateContacts"
        :inert="busy || invalidTarget"
        @add="addContact"
        @remove="contacts.splice($event, 1)"
        @change="updateContact"
      />
    </div>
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
        {{ editing ? '保存客户' : dialogTitles[action] }}
      </Button>
    </template>
  </Modal>
  <DiscardModal>{{ discardPrompt }}</DiscardModal>
</template>

<style scoped>
.customer-editor :deep(.customer-type-picker) {
  display: flex;
  height: 40px;
  padding: 3px;
  background: hsl(var(--muted));
  border-radius: 10px;
}

.customer-editor :deep(.customer-type-picker .ant-radio-button-wrapper) {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  height: 100%;
  padding-inline: 4px;
  color: hsl(var(--muted-foreground));
  background: transparent;
  border: 0;
  border-radius: 8px;
}

.customer-editor
  :deep(.customer-type-picker .ant-radio-button-wrapper::before) {
  display: none;
}

.customer-editor
  :deep(
    .customer-type-picker
      .ant-radio-button-wrapper.ant-radio-button-wrapper-checked
  ) {
  color: hsl(var(--foreground));
  background: hsl(var(--card));
  box-shadow: 0 1px 4px rgb(0 0 0 / 14%);
}

.customer-editor
  :deep(
    .customer-type-picker .ant-radio-button-wrapper:has(input:focus-visible)
  ) {
  outline: 2px solid hsl(var(--primary));
  outline-offset: 1px;
}
</style>
