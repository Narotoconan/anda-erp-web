<script lang="ts" setup>
import type { VbenFormSchema } from '@vben/common-ui';

import { computed, useTemplateRef } from 'vue';

import { AuthenticationLogin, z } from '@vben/common-ui';

import { useAuthStore } from '#/store';

defineOptions({ name: 'Login' });

const authStore = useAuthStore();
const loginForm = useTemplateRef('loginForm');

async function handleSubmit(values: Record<string, string>) {
  if (!values.username || !values.password || authStore.loginLoading) return;
  try {
    await authStore.authLogin({
      username: values.username,
      password: values.password,
    });
  } catch {
    // 请求拦截器已显示错误，保留用户名供重试。
    await loginForm.value?.getFormApi().setFieldValue('password', '');
  }
}

const formSchema = computed((): VbenFormSchema[] => {
  return [
    {
      component: 'VbenInput',
      componentProps: {
        placeholder: '请输入用户名',
      },
      fieldName: 'username',
      label: '账号',
      rules: z.string().trim().min(1, { message: '请输入用户名' }),
    },
    {
      component: 'VbenInputPassword',
      componentProps: {
        placeholder: '密码',
      },
      fieldName: 'password',
      label: '密码',
      rules: z.string().min(1, { message: '请输入密码' }),
    },
  ];
});
</script>

<template>
  <AuthenticationLogin
    ref="loginForm"
    :form-schema="formSchema"
    :loading="authStore.loginLoading"
    :show-code-login="false"
    :show-forget-password="false"
    :show-qrcode-login="false"
    :show-register="false"
    :show-third-party-login="false"
    @submit="handleSubmit"
  />
</template>
