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

import {
  ApiErrorCode,
  getApiErrorCode,
  getApiErrorMessage,
} from './error-codes';

const { apiURL } = useAppConfig(import.meta.env, import.meta.env.PROD);

// 由指定请求的表单展示业务提示，其他错误仍使用全局反馈。
export const nameConflictFormOptions = {
  formErrorCodes: [ApiErrorCode.NameExists],
};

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
      // 集合接口没有目标账号，用户不存在只能指当前操作者。
      (['/auth/current', '/users'].includes(config?.url) &&
        getApiErrorCode(error) === ApiErrorCode.ResourceNotFound);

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
    const detail = getApiErrorMessage(error);
    const code = getApiErrorCode(error);
    if (
      detail &&
      code !== undefined &&
      error?.config?.formErrorCodes?.includes(code)
    )
      return;
    message.error(detail || fallback);
  }),
);
