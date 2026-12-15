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
import { $t } from '#/locales';
import { formatApiTime } from '#/utils/format-api-time';

import ContactEditor from './contact-editor.vue';
import {
  canWrite,
  contactError,
  contactsChanged,
  customerChanges,
  normalizeCustomer,
} from './model';
import { customerFields } from './schema';
const props = defineProps<{ action: CustomerAction; target?: Customer }>();
const emit = defineEmits<{
  close: [];
  review: [customer: Customer];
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
  commonConfig: { controlClass: 'w-full' },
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
  contentClass: 'min-h-0 px-5 pb-5',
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
            message.info($t('sharedForm.unchanged'));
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
      conflict.value = [getApiErrorMessage(error), $t('customers.conflictHint')]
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
  message.success($t('customers.saved'));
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
    :class="editing ? 'w-[640px] max-w-[95vw]' : ''"
    :title="$t(`customers.${action}`)"
    :closable="!busy"
  >
    <div v-if="target" class="bg-muted mb-4 rounded-md px-4 py-3 break-all">
      <div class="erp-body">{{ target.code }} · {{ target.name }}</div>
      <div class="erp-body text-muted-foreground mt-1">
        {{ $t(`customers.${target.customer_type}`) }} ·
        {{ $t(`customers.${target.status}`) }}
      </div>
    </div>
    <Alert
      v-if="invalidTarget"
      type="error"
      show-icon
      :title="$t('customers.unavailable')"
    />
    <Alert
      v-else-if="target && !editing && action !== 'view'"
      :type="destructive ? 'warning' : 'info'"
      show-icon
      :title="$t(`customers.${action}Notice`)"
    />
    <dl v-if="detail" class="erp-body grid grid-cols-[auto_1fr] gap-3">
      <dt class="text-muted-foreground">{{ $t('customers.contacts') }}</dt>
      <dd class="break-all">
        <div v-for="(row, index) in detail.contacts" :key="index" class="mb-2">
          <div
            v-for="key in ['name', 'description', 'contact_info'] as const"
            :key="key"
          >
            {{ $t(`customers.contactFields.${key}`) }} · {{ row[key] || '—' }}
          </div>
        </div>
        <span v-if="!detail.contacts.length">—</span>
      </dd>
      <template
        v-for="field in ['created_at', 'updated_at'] as const"
        :key="field"
      >
        <dt class="text-muted-foreground">{{ $t(`customers.${field}`) }}</dt>
        <dd>{{ formatApiTime(detail[field]) }}</dd>
      </template>
    </dl>
    <div
      v-if="action === 'create'"
      class="erp-body bg-muted text-muted-foreground rounded-lg px-4 py-3"
    >
      {{ $t('customers.autoCode') }}
    </div>
    <Alert
      v-if="conflict"
      class="mt-4"
      type="error"
      show-icon
      :title="conflict"
    />
    <Form v-if="schema.length" class="mt-4" :inert="busy || invalidTarget" />
    <ContactEditor
      v-if="editing"
      :rows="contacts"
      @add="addContact"
      @remove="contacts.splice($event, 1)"
      @change="updateContact"
      :validate="validateContacts"
      :inert="busy || invalidTarget"
    />
    <template #footer>
      <Button :disabled="busy" @click="modalApi.close()">
        {{ $t(action === 'view' ? 'customers.close' : 'common.cancel') }}
      </Button>
      <Button
        v-if="action !== 'view'"
        type="primary"
        :loading="busy"
        :danger="destructive"
        :disabled="invalidTarget"
        @click="confirm"
      >
        {{ $t(editing ? 'customers.save' : `customers.${action}`) }}
      </Button>
    </template>
  </Modal>
  <DiscardModal>{{ $t('sharedForm.discard') }}</DiscardModal>
</template>
