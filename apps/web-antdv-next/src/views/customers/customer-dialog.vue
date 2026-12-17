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
import ContactItem from '#/forms/contact-item.vue';
import {
  detailModalOptions,
  editorFieldConfig,
  editorModalOptions,
} from '#/forms/editor';
import { discardPrompt, unchangedMessage } from '#/forms/labels';
import RecordStatus from '#/forms/record-status.vue';
import RecordSummary from '#/forms/record-summary.vue';
import RecordTimes from '#/forms/record-times.vue';

import ContactEditor from './contact-editor.vue';
import {
  canWrite,
  cleanContacts,
  contactError,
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
  view: '客户详情',
  enable: '启用',
  disable: '停用',
  delete: '删除',
};
const notices: Partial<Record<CustomerAction, string>> = {
  enable: '启用后，新增业务可再次选择此客户。',
  disable: '停用后，新增业务将无法选择此客户。已有记录保留，单位名称仍被占用。',
  delete: '删除后无法恢复。已有记录保留原关联，新建同名客户不会继承这些记录。',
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
const contacts = ref<CustomerContact[]>(
  (target?.contacts ?? []).map((row) => ({ ...row })),
);
const removed = ref<{ row: CustomerContact; index: number }>();
function removeContact(index: number) {
  const [row] = contacts.value.splice(index, 1);
  if (row && cleanContacts([row]).length > 0) removed.value = { row, index };
}
function undoRemoval() {
  if (!removed.value || contacts.value.length >= 3) return;
  contacts.value.splice(removed.value.index, 0, removed.value.row);
  removed.value = undefined;
}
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
  commonConfig: editorFieldConfig,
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
  ...(action === 'view'
    ? detailModalOptions
    : editorModalOptions(editing, changingStatus)),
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
  if (editing && contacts.value.some(contactError)) return;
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
  if (editing) {
    validateContacts.value = true;
    void formApi.validateAndSubmit();
  } else {
    void save();
  }
}
</script>

<template>
  <Modal
    :title="
      changingStatus ? `${dialogTitles[action]}客户？` : dialogTitles[action]
    "
    :closable="!busy"
  >
    <RecordSummary
      v-if="target && !editing"
      :name="target.name"
      :detail="`${target.code} · ${customerTypeLabels[target.customer_type]}`"
      :status="target.status"
      :notice="changingStatus && !invalidTarget ? notices[action] : undefined"
    />
    <Alert
      v-if="invalidTarget"
      type="error"
      show-icon
      title="客户已不存在或你无权操作，请返回列表核对。"
    />
    <Alert
      v-else-if="!changingStatus && target && !editing && action !== 'view'"
      :type="destructive ? 'warning' : 'info'"
      show-icon
      :title="notices[action]"
    />
    <template v-if="detail">
      <h3 class="erp-section-title mb-2">联系人</h3>
      <ul v-if="detail.contacts.length">
        <li
          v-for="(contact, index) in detail.contacts"
          :key="index"
          class="py-2"
        >
          <ContactItem :contact="contact" :index="index" detail />
        </li>
      </ul>
      <p v-else class="erp-body text-muted-foreground">暂无联系人</p>
      <RecordTimes :record="detail" />
    </template>
    <div v-if="editing" class="customer-editor space-y-4">
      <Alert v-if="conflict" type="error" show-icon :title="conflict" />
      <section
        class="bg-card rounded-2xl px-4 pt-4 pb-1 shadow-sm sm:px-5 sm:pt-5"
      >
        <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 class="erp-section-title">基本资料</h3>
          <RecordStatus
            v-if="target"
            :status="target.status"
            :code="target.code"
          />
        </div>
        <Form :inert="busy || invalidTarget" />
        <p v-if="!target" class="erp-caption text-muted-foreground pb-4">
          保存后自动生成客户编码，默认启用。
        </p>
      </section>
      <ContactEditor
        :rows="contacts"
        :validate="validateContacts"
        :inert="busy || invalidTarget"
        @add="addContact"
        :can-undo="!!removed && contacts.length < 3"
        @remove="removeContact"
        @undo="undoRemoval"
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
