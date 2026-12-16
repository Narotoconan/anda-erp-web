<script setup lang="ts">
import { ref } from 'vue';

import { useAccessStore, useUserStore } from '@vben/stores';

import { Button, message } from 'antdv-next';

import { useVbenForm } from '#/adapter/form';
import { setUserPasswordApi } from '#/api';
import { ApiErrorCode, getApiErrorCode } from '#/api/error-codes';
import { useDiscardGuard } from '#/composables/use-discard-guard';
import { passwordFields } from '#/forms/account';
import { discardPrompt } from '#/forms/labels';
import { useAuthStore } from '#/store';

const auth = useAuthStore();
const access = useAccessStore();
const users = useUserStore();
const saving = ref(false);

const [Form, formApi] = useVbenForm({
  layout: 'vertical',
  schema: passwordFields(true),
  showDefaultActions: false,
  submitOnEnter: true,
  async handleSubmit({ oldPassword, password }) {
    const id = users.userInfo?.userId;
    const token = access.accessToken;
    if (!id || !token || saving.value || !oldPassword || !password) return;
    saving.value = true;
    try {
      await setUserPasswordApi(id, password, oldPassword);
      if (token !== access.accessToken) return;
      message.success('操作成功，请重新登录');
      await auth.logout(false);
    } catch (error) {
      if (
        token === access.accessToken &&
        getApiErrorCode(error) === ApiErrorCode.ResourceNotFound
      )
        await auth.logout(false);
    } finally {
      saving.value = false;
    }
  },
});

const { canClose, DiscardModal } = useDiscardGuard(
  () => !!formApi.form.meta?.dirty,
  () => saving.value,
);

defineExpose({ canClose });
</script>

<template>
  <div class="max-w-md">
    <p class="text-muted-foreground mb-5">修改成功后，请使用新密码重新登录。</p>
    <Form :inert="saving" />
    <Button
      type="primary"
      :loading="saving"
      @click="formApi.validateAndSubmit()"
    >
      修改密码
    </Button>
  </div>
  <DiscardModal>{{ discardPrompt }}</DiscardModal>
</template>
