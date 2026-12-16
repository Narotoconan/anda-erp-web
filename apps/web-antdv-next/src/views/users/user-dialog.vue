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
import { editorGroup, editorModalOptions } from '#/forms/editor';
import { discardPrompt, roleLabels, unchangedMessage } from '#/forms/labels';
import RecordSummary from '#/forms/record-summary.vue';
import { useAuthStore } from '#/store';

import { canManage, canReset, profileChanges } from './model';
import { profileFields } from './schema';

const props = defineProps<{ action: UserAction; target?: UserAccount }>();
const emit = defineEmits<{ close: []; refresh: [] }>();

const dialogTitles = {
  create: '新建账号',
  edit: '编辑账号',
  reset: '重置密码',
  enable: '启用',
  disable: '停用',
  delete: '删除',
};
const notices: Partial<Record<UserAction, string>> = {
  reset: '重置后，该用户需要使用新密码重新登录。',
  enable: '启用后，该用户可以重新登录。',
  disable: '停用后，该用户将无法登录，用户名仍会保留。',
  delete:
    '删除后，该用户将无法登录，用户名可重新使用。新建同名账号不会继承原账号的身份。',
};
const { action, target } = props;
const users = useUserStore();
const auth = useAuthStore();
const access = useAccessStore();
const token = access.accessToken;
const self = target?.id === users.userInfo?.userId;
const busy = ref(false);
const invalidTarget = ref(false);
const isProfile = action === 'create' || action === 'edit';
const changingStatus = action === 'enable' || action === 'disable';
const destructive = action === 'disable' || action === 'delete';
function buildSchema() {
  if (action === 'reset') return passwordFields(false);
  if (!isProfile) return [];
  const groups = [
    {
      ...editorGroup(
        '账号资料',
        profileFields(users.userRoles.includes('super_admin'), target),
        target ? { status: target.status } : undefined,
      ),
      wrapperClass: 'grid-cols-1 gap-x-4 gap-y-0 sm:grid-cols-2',
    },
  ];
  if (action === 'create') {
    groups.push({
      ...editorGroup('登录密码', passwordFields(false)),
      wrapperClass: 'grid-cols-1 gap-y-0',
    });
  }
  return groups;
}
const schema = buildSchema();

const [Form, formApi] = useVbenForm({
  commonConfig: {
    controlClass: 'w-full',
    formItemClass: 'erp-body user-field mb-0 pb-0',
  },
  wrapperClass: isProfile ? 'grid-cols-1 gap-4' : 'grid-cols-1 gap-y-0',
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
  ...editorModalOptions(isProfile, changingStatus),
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
          if (target.status !== 'disabled') return;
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
            message.info(unchangedMessage);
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
    if (action === 'delete' && code === ApiErrorCode.DisableBeforeDelete) {
      emit('close');
      emit('refresh');
      return;
    }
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
  message.success(self ? '操作成功，请重新登录' : '操作成功');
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
  <Modal
    :title="
      changingStatus ? `${dialogTitles[action]}账号？` : dialogTitles[action]
    "
    :closable="!busy"
  >
    <RecordSummary
      v-if="target && !isProfile"
      :name="target.username"
      :detail="`${target.nickname} · ${roleLabels[target.role]}`"
      :status="target.status"
      :notice="changingStatus && !invalidTarget ? notices[action] : undefined"
    />
    <Alert
      v-if="invalidTarget"
      type="error"
      show-icon
      title="账号已不存在或你无权操作，请返回列表核对。"
    />
    <Alert
      v-else-if="!changingStatus && target && !isProfile"
      :type="destructive ? 'warning' : 'info'"
      show-icon
      :title="notices[action]"
    />
    <Form
      v-if="schema.length"
      class="user-fields"
      :class="{ 'mt-4': !isProfile || invalidTarget }"
      :inert="busy || invalidTarget"
    />
    <p
      v-if="action === 'edit'"
      class="erp-caption text-muted-foreground mt-3 px-1"
    >
      保存后，该用户需要重新登录。
    </p>
    <template #footer>
      <Button
        :type="isProfile ? 'text' : 'default'"
        :disabled="busy"
        @click="modalApi.close()"
      >
        取消
      </Button>
      <Button
        type="primary"
        :loading="busy"
        :danger="destructive"
        :disabled="invalidTarget"
        @click="confirm"
      >
        {{ isProfile ? '保存' : dialogTitles[action] }}
      </Button>
    </template>
  </Modal>
  <DiscardModal>{{ discardPrompt }}</DiscardModal>
</template>

<style scoped>
.user-fields :deep(.form-group) {
  padding-block: 1rem 0.25rem;
}

.user-fields :deep(.form-group-header) {
  margin-bottom: 0.5rem;
}

/* 空闲时预留一行提示，校验时由实际文案占用，长提示仍可换行。 */
.user-fields
  :deep(
    .user-field:not(
      :has([data-slot='form-message'], [data-slot='form-description'])
    )
  ) {
  padding-bottom: 1lh;
}
</style>
