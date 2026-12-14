import { useAppConfig } from '@vben/hooks';
import { i18n } from '@vben/locales';
import { preferences } from '@vben/preferences';
import {
  defaultResponseInterceptor,
  errorMessageResponseInterceptor,
  RequestClient,
} from '@vben/request';
import { useAccessStore } from '@vben/stores';

import { message } from 'antdv-next';

import { useAuthStore } from '#/store';

const { apiURL } = useAppConfig(import.meta.env, import.meta.env.PROD);

export const requestClient = new RequestClient({
  baseURL: apiURL,
  responseReturn: 'data',
});

requestClient.addRequestInterceptor({
  fulfilled: (config) => {
    const { accessToken } = useAccessStore();
    if (accessToken && config.url !== '/auth/login') {
      config.headers.Authorization ??= `Bearer ${accessToken}`;
    }
    config.headers['Accept-Language'] =
      i18n.global.locale.value || preferences.app.locale;
    return config;
  },
});

requestClient.addResponseInterceptor(defaultResponseInterceptor({}));

requestClient.addResponseInterceptor({
  rejected: async (error) => {
    const { config, response } = error;
    const { accessToken, isAccessChecked } = useAccessStore();
    const expired =
      response?.status === 401 ||
      // 集合接口没有目标账号，40402 只能指当前操作者。
      (['/auth/current', '/users'].includes(config?.url) &&
        response?.data?.code === 40_402);

    // 恢复会话时由路由守卫处理失败。旧请求不能登出刚切换的账号。
    if (
      expired &&
      isAccessChecked &&
      accessToken &&
      config?.headers?.Authorization === `Bearer ${accessToken}`
    ) {
      await useAuthStore().logout();
    }
    throw error;
  },
});

requestClient.addResponseInterceptor(
  errorMessageResponseInterceptor((fallback, error) => {
    message.error(error?.response?.data?.message || fallback);
  }),
);
