import type { InternalAxiosRequestConfig } from '@vben/request';

import { createApp } from 'vue';
import { createMemoryHistory, createRouter, routerKey } from 'vue-router';

import { LOGIN_PATH } from '@vben/constants';
import { initStores, useAccessStore, useUserStore } from '@vben/stores';

import { message } from 'antdv-next';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { requestClient } from '#/api/request';
import { createRouterGuard } from '#/router/guard';

import { useAuthStore } from './auth';

vi.mock('@vben/hooks', () => ({ useAppConfig: () => ({ apiURL: '/api' }) }));
vi.mock('@vben/locales', () => ({
  $t: (key: string) => key,
  i18n: { global: { locale: { value: 'zh-CN' } } },
}));
vi.mock('@vben/preferences', () => ({
  preferences: {
    app: { defaultHomePath: '/dashboard', defaultAvatar: 'avatar' },
    transition: { progress: false },
  },
}));
vi.mock('antdv-next', () => ({
  message: { error: vi.fn() },
  notification: { success: vi.fn() },
}));
vi.mock('#/locales', () => ({ $t: (key: string) => key }));
vi.mock('#/router', () => ({ resetRoutes: vi.fn() }));
vi.mock('#/router/routes', () => ({
  accessRoutes: [],
  coreRouteNames: ['Login'],
}));
vi.mock('#/router/access', () => ({
  generateAccess: () => ({ accessibleMenus: [], accessibleRoutes: [] }),
}));

const credentials = { username: '  demo  ', password: ' p ' };
const current = {
  id: 'u1',
  username: 'demo',
  nickname: '采购员',
  role: 'user',
  status: 'enabled',
};

function response(config: InternalAxiosRequestConfig, data: unknown) {
  return {
    config,
    data: { code: 0, data },
    headers: {},
    status: 200,
    statusText: 'OK',
  };
}

function fail(config: InternalAxiosRequestConfig, code: number): never {
  throw Object.assign(new Error('请求失败'), {
    config,
    response: {
      status: Math.floor(code / 100),
      data: { code, message: '请求失败' },
    },
  });
}

async function setup() {
  const app = createApp({});
  await initStores(app, { namespace: 'auth-test' });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { name: 'Login', path: LOGIN_PATH, component: {} },
      { name: 'Dashboard', path: '/dashboard', component: {} },
      { name: 'Profile', path: '/profile', component: {} },
    ],
  });
  app.provide(routerKey, router);
  createRouterGuard(router);
  const auth = useAuthStore();
  const access = useAccessStore();
  const user = useUserStore();
  return { access, auth, router, user };
}

describe('登录与会话', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('只提交账号密码，确认角色后进入原页面，并阻止重复提交', async () => {
    const { access, auth, router, user } = await setup();
    await router.push('/profile');
    const adapter = vi.fn(async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/auth/login') {
        return response(config, { token: 'test-token' });
      }
      expect(config.url).toBe('/auth/current');
      expect(config.headers.Authorization).toBe('Bearer test-token');
      expect(access.accessToken).toBeNull();
      return response(config, current);
    });
    requestClient.instance.defaults.adapter = adapter;
    await Promise.all([
      auth.authLogin(credentials),
      auth.authLogin(credentials),
    ]);
    expect(adapter).toHaveBeenCalledTimes(2);
    const login = adapter.mock.calls[0]?.[0];
    expect(login?.method).toBe('post');
    expect(JSON.parse(login?.data)).toEqual({
      username: 'demo',
      password: ' p ',
    });
    expect(login?.headers.Authorization).toBeUndefined();
    expect(router.currentRoute.value.path).toBe('/profile');
    expect(user.userInfo).toMatchObject({
      realName: '采购员',
      userId: 'u1',
      roles: ['user'],
    });
    expect(access.accessToken).toBe('test-token');
    expect(access.isAccessChecked).toBe(true);
    await auth.logout(false);
    expect(access.accessToken).toBeNull();
    expect(user.userInfo).toBeNull();
    expect(router.currentRoute.value.fullPath).toBe(LOGIN_PATH);
    expect(adapter).toHaveBeenCalledTimes(2);
  });

  it.each([40_101, 40_102, 40_402, 50_000])(
    '登录或确认身份失败时不保存半登录状态 (%i)',
    async (code) => {
      const { access, auth, router, user } = await setup();
      await router.push(LOGIN_PATH);
      requestClient.instance.defaults.adapter = async (config) =>
        config.url === '/auth/login' && code !== 40_101
          ? response(config, { token: 'test-token' })
          : fail(config, code);
      await expect(auth.authLogin(credentials)).rejects.toThrow('请求失败');
      expect(auth.loginLoading).toBe(false);
      expect(access.accessToken).toBeNull();
      expect(user.userInfo).toBeNull();
      expect(router.currentRoute.value.path).toBe(LOGIN_PATH);
      expect(message.error).toHaveBeenCalledOnce();
    },
  );

  it('恢复会话时重新读取角色，普通资源不存在不登出，过期后不重放请求', async () => {
    const { access, router, user } = await setup();
    access.setAccessToken('stored');
    const adapter = vi.fn(async (config: InternalAxiosRequestConfig) => {
      expect(config.headers.Authorization).toBe('Bearer stored');
      if (config.url === '/auth/current')
        return response(config, { ...current, role: 'admin' });
      return fail(config, config.method === 'get' ? 40_402 : 40_102);
    });
    requestClient.instance.defaults.adapter = adapter;
    await router.push('/dashboard');
    expect(user.userRoles).toEqual(['admin']);
    await expect(requestClient.get('/users/unknown')).rejects.toThrow(
      '请求失败',
    );
    expect(access.accessToken).toBe('stored');
    await expect(requestClient.post('/brands', {})).rejects.toThrow('请求失败');
    expect(adapter).toHaveBeenCalledTimes(3);
    expect(access.accessToken).toBeNull();
    expect(router.currentRoute.value.path).toBe(LOGIN_PATH);
  });

  it.each([40_102, 40_402])('无效会话重载时回到登录页 (%i)', async (code) => {
    const { access, router } = await setup();
    access.setAccessToken('expired');
    requestClient.instance.defaults.adapter = async (config) =>
      fail(config, code);
    await router.push('/profile');
    expect(access.accessToken).toBeNull();
    expect(router.currentRoute.value.path).toBe(LOGIN_PATH);
  });
});
