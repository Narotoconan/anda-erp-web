<script setup lang="ts">
import type { UserAction } from './model';

import type { UserAccount, UserProfile } from '#/api';

import { nextTick } from 'vue';

import { useUserStore } from '@vben/stores';

import { Alert, Button, message } from 'antdv-next';

import { useVbenForm } from '#/adapter/form';
import {
  createUserApi,
  deleteUserApi,
  setUserPasswordApi,
  setUserStatusApi,
  updateUserApi,
} from '#/api';
import { ApiErrorCode, getApiErrorMessage } from '#/api/error-codes';
import { useEntityDialog } from '#/composables/use-entity-dialog';
import { passwordFields } from '#/forms/account';
import ConfirmTitle from '#/forms/confirm-title.vue';
import {
  detailModalOptions,
  editorFieldConfig,
  editorGroup,
  editorModalOptions,
} from '#/forms/editor';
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
const resetNotice = '重置后，该用户需要使用新密码重新登录。';
const confirmNotices: Partial<
  Record<UserAction, { headline: string; notice: string }>
> = {
  enable: {
    headline: '该用户将恢复登录权限',
    notice: '启用后可使用原账号和密码重新登录系统。',
  },
  disable: {
    headline: '该用户将立即无法登录系统',
    notice: '停用后用户名仍会保留，可随时重新启用。',
  },
  delete: {
    headline: '删除后无法恢复，该用户将无法登录',
    notice: '用户名可重新使用，新建同名账号不会继承原账号的身份。',
  },
};
const { action, target } = props;
const users = useUserStore();
const auth = useAuthStore();
const self = target?.id === users.userInfo?.userId;
const isProfile = action === 'create' || action === 'edit';
const confirming =
  action === 'enable' || action === 'disable' || action === 'delete';
const destructive = action === 'disable' || action === 'delete';
const confirmCopy = confirmNotices[action];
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
  commonConfig: editorFieldConfig,
  wrapperClass: isProfile ? 'grid-cols-1 gap-4' : 'grid-cols-1 gap-y-0',
  layout: 'vertical',
  schema,
  showDefaultActions: false,
  submitOnEnter: true,
  handleSubmit: (values) => save(values as UserProfile & { password: string }),
});

const { DiscardModal, Modal, busy, invalidTarget, modalApi, runWrite } =
  useEntityDialog({
    isDirty: () => !!formApi.form.meta?.dirty,
    modalOptions:
      action === 'reset'
        ? detailModalOptions
        : editorModalOptions(isProfile, confirming),
    onClose: () => emit('close'),
    onRefresh: () => emit('refresh'),
  });

function save(values?: UserProfile & { password: string }) {
  const role = users.userRoles[0] ?? '';
  return runWrite(
    async () => {
      if (action === 'create' && values) {
        await createUserApi({
          username: values.username.trim(),
          nickname: values.nickname.trim(),
          role: values.role,
          password: values.password,
        });
        return;
      }
      if (!target) return false;
      switch (action) {
        case 'delete': {
          if (target.status !== 'disabled') return false;
          await deleteUserApi(target.id);
          return;
        }
        case 'disable':
        case 'enable': {
          await setUserStatusApi(
            target.id,
            action === 'enable' ? 'enabled' : 'disabled',
          );
          return;
        }
        case 'edit': {
          if (!values) return false;
          const changes = profileChanges(target, values);
          if (Object.keys(changes).length === 0) {
            message.info(unchangedMessage);
            return false;
          }
          await updateUserApi(target.id, changes);
          return;
        }
        case 'reset': {
          if (!values || !canReset(role, users.userInfo?.userId ?? '', target))
            return false;
          await setUserPasswordApi(target.id, values.password);
          return;
        }
        default: {
          return false;
        }
      }
    },
    {
      canRun: () =>
        canManage(role, target) &&
        !(
          isProfile &&
          (!values || (role === 'admin' && values.role !== 'user'))
        ),
      async onError(error, code) {
        if (action === 'delete' && code === ApiErrorCode.DisableBeforeDelete) {
          emit('close');
          emit('refresh');
          return true;
        }
        if (isProfile && code === ApiErrorCode.NameExists) {
          const detail = getApiErrorMessage(error);
          if (detail) await formApi.setFieldError('username', detail);
          busy.value = false;
          await nextTick();
          formApi
            .getFieldComponentRef<{ focus?: () => void }>('username')
            ?.focus?.();
          return true;
        }
        if (code === ApiErrorCode.OperationNotAllowed) {
          emit('refresh');
          return true;
        }
        return false;
      },
      async onSuccess() {
        message.success(self ? '操作成功，请重新登录' : '操作成功');
        emit('close');
        if (self) await auth.logout(false);
        else emit('refresh');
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
    :title="confirming ? `${dialogTitles[action]}账号？` : dialogTitles[action]"
    :closable="!busy"
  >
    <template v-if="confirming" #title>
      <ConfirmTitle
        :title="`${dialogTitles[action]}账号？`"
        :tone="destructive ? 'danger' : 'primary'"
      />
    </template>
    <RecordSummary
      v-if="target && !isProfile"
      :name="target.username"
      :detail="`${target.nickname} · ${roleLabels[target.role]}`"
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
      title="账号已不存在或你无权操作，请返回列表核对。"
    />
    <p v-else-if="action === 'reset'" class="erp-body text-foreground/75">
      {{ resetNotice }}
    </p>
    <Form
      v-if="schema.length"
      class="user-fields erp-editor"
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
        :type="isProfile || action === 'reset' ? 'text' : 'default'"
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
</style>
