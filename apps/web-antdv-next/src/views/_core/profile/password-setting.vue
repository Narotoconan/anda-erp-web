<script setup lang="ts">
import { ref } from 'vue';

import { useAccessStore, useUserStore } from '@vben/stores';

import { Button, message } from 'antdv-next';

import { useVbenForm } from '#/adapter/form';
import { setUserPasswordApi } from '#/api';
import { $t } from '#/locales';
import { useAuthStore } from '#/store';
import { errorCode } from '#/views/users/model';
import { passwordFields } from '#/views/users/schema';
import { useDiscardGuard } from '#/views/users/use-discard-guard';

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
      message.success($t('users.signInAgain'));
      await auth.logout(false);
    } catch (error) {
      if (token === access.accessToken && errorCode(error) === 40_402)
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
    <p class="text-muted-foreground mb-5">{{ $t('users.passwordNotice') }}</p>
    <Form :inert="saving" />
    <Button
      type="primary"
      :loading="saving"
      @click="formApi.validateAndSubmit()"
    >
      {{ $t('users.changePassword') }}
    </Button>
  </div>
  <DiscardModal>{{ $t('users.discard') }}</DiscardModal>
</template>
