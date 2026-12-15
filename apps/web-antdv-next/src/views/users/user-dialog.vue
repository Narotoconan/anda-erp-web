<script setup lang="ts">
import type { UserAction } from './model';

import type { UserAccount, UserProfile } from '#/api';

import { nextTick, onMounted, ref } from 'vue';

import { useVbenModal } from '@vben/common-ui';
import { useAccessStore, useUserStore } from '@vben/stores';

import { Alert, Button, message } from 'antdv-next';

import { useVbenForm } from '#/adapter/form';
import {
  createUserApi,
  deleteUserApi,
  setUserPasswordApi,
  setUserStatusApi,
  updateUserApi,
} from '#/api';
import {
  ApiErrorCode,
  getApiErrorCode,
  getApiErrorMessage,
  isWriteResultUncertain,
} from '#/api/error-codes';
import { useDiscardGuard } from '#/composables/use-discard-guard';
import { passwordFields } from '#/forms/account';
import { $t } from '#/locales';
import { useAuthStore } from '#/store';

import { canManage, canReset, profileChanges } from './model';
import { profileFields } from './schema';

const props = defineProps<{ action: UserAction; target?: UserAccount }>();
const emit = defineEmits<{ close: []; refresh: [] }>();

const { action, target } = props;
const users = useUserStore();
const auth = useAuthStore();
const access = useAccessStore();
const token = access.accessToken;
const self = target?.id === users.userInfo?.userId;
const busy = ref(false);
const invalidTarget = ref(false);
const isProfile = action === 'create' || action === 'edit';
const destructive = action === 'disable' || action === 'delete';
const schema = isProfile
  ? profileFields(users.userRoles.includes('super_admin'), target)
  : [];
if (action === 'create' || action === 'reset')
  schema.push(...passwordFields(false));

const [Form, formApi] = useVbenForm({
  commonConfig: { controlClass: 'w-full' },
  layout: 'vertical',
  schema,
  showDefaultActions: false,
  submitOnEnter: true,
  handleSubmit: (values) => save(values as UserProfile & { password: string }),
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

async function save(values?: UserProfile & { password: string }) {
  const role = users.userRoles[0] ?? '';
  if (
    busy.value ||
    invalidTarget.value ||
    token !== access.accessToken ||
    !canManage(role, target)
  )
    return;
  if (isProfile && (!values || (role === 'admin' && values.role !== 'user')))
    return;
  busy.value = true;
  try {
    if (action === 'create' && values) {
      await createUserApi({
        username: values.username.trim(),
        nickname: values.nickname.trim(),
        role: values.role,
        password: values.password,
      });
    } else if (target) {
      switch (action) {
        case 'delete': {
          await deleteUserApi(target.id);
          break;
        }
        case 'disable':
        case 'enable': {
          await setUserStatusApi(
            target.id,
            action === 'enable' ? 'enabled' : 'disabled',
          );
          break;
        }
        case 'edit': {
          if (!values) return;
          const changes = profileChanges(target, values);
          if (Object.keys(changes).length === 0) {
            message.info($t('sharedForm.unchanged'));
            return;
          }
          await updateUserApi(target.id, changes);
          break;
        }
        case 'reset': {
          if (!values || !canReset(role, users.userInfo?.userId ?? '', target))
            return;
          await setUserPasswordApi(target.id, values.password);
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
    if (isProfile && code === ApiErrorCode.NameExists) {
      const detail = getApiErrorMessage(error);
      if (detail) await formApi.setFieldError('username', detail);
      busy.value = false;
      await nextTick();
      formApi
        .getFieldComponentRef<{ focus?: () => void }>('username')
        ?.focus?.();
      return;
    }
    if (
      code === ApiErrorCode.ResourceNotFound ||
      code === ApiErrorCode.Forbidden
    )
      invalidTarget.value = true;
    if (
      invalidTarget.value ||
      code === ApiErrorCode.OperationNotAllowed ||
      isWriteResultUncertain(code)
    )
      emit('refresh');
    return;
  } finally {
    busy.value = false;
  }
  if (token !== access.accessToken) return;
  message.success($t(self ? 'users.signInAgain' : 'users.saved'));
  emit('close');
  if (self) await auth.logout(false);
  else emit('refresh');
}

function confirm() {
  if (schema.length > 0) void formApi.validateAndSubmit();
  else void save();
}
</script>

<template>
  <Modal :title="$t(`users.${action}`)" :closable="!busy">
    <div v-if="target" class="bg-muted mb-4 rounded-md px-4 py-3 break-all">
      <div class="erp-body">{{ target.username }} · {{ target.nickname }}</div>
      <div class="erp-body text-muted-foreground mt-1">
        {{ $t(`page.auth.roles.${target.role}`) }} ·
        {{ $t(`users.${target.status}`) }}
      </div>
    </div>
    <Alert
      v-if="invalidTarget"
      type="error"
      show-icon
      :title="$t('users.unavailable')"
    />
    <Alert
      v-else-if="target"
      :type="destructive ? 'warning' : 'info'"
      show-icon
      :title="$t(`users.${action}Notice`)"
    />
    <Form v-if="schema.length" class="mt-4" :inert="busy || invalidTarget" />
    <template #footer>
      <Button :disabled="busy" @click="modalApi.close()">
        {{ $t('common.cancel') }}
      </Button>
      <Button
        type="primary"
        :loading="busy"
        :danger="destructive"
        :disabled="invalidTarget"
        @click="confirm"
      >
        {{ $t(isProfile ? 'users.save' : `users.${action}`) }}
      </Button>
    </template>
  </Modal>
  <DiscardModal>{{ $t('sharedForm.discard') }}</DiscardModal>
</template>
