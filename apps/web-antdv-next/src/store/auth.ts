import type { AuthApi } from '#/api';

import { ref } from 'vue';
import { useRouter } from 'vue-router';

import { LOGIN_PATH } from '@vben/constants';
import { preferences } from '@vben/preferences';
import { resetAllStores, useAccessStore, useUserStore } from '@vben/stores';

import { notification } from 'antdv-next';
import { defineStore } from 'pinia';

import { getUserInfoApi, loginApi } from '#/api';
import { resetRoutes } from '#/router';

export const useAuthStore = defineStore('auth', () => {
  const accessStore = useAccessStore();
  const userStore = useUserStore();
  const router = useRouter();
  const loginLoading = ref(false);

  async function authLogin(params: AuthApi.LoginParams) {
    if (loginLoading.value) return;

    loginLoading.value = true;
    try {
      const { token } = await loginApi(params);
      const user = await getUserInfoApi(token);
      userStore.setUserInfo(user);
      accessStore.setAccessCodes([]);
      accessStore.setAccessToken(token);
      await router.replace(preferences.app.defaultHomePath);
      notification.success({
        description: `欢迎回来：${user.realName}`,
        duration: 3,
        title: '登录成功',
      });
    } finally {
      loginLoading.value = false;
    }
  }

  async function logout(redirect = true) {
    const current = router.currentRoute.value;
    resetAllStores();
    resetRoutes();
    await router.replace({
      path: LOGIN_PATH,
      query:
        redirect && current.path !== LOGIN_PATH
          ? { redirect: encodeURIComponent(current.fullPath) }
          : {},
    });
  }

  function $reset() {
    loginLoading.value = false;
  }

  return { $reset, authLogin, loginLoading, logout };
});
