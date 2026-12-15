import type { InternalAxiosRequestConfig } from '@vben/request';

import { createApp } from 'vue';
import { createMemoryHistory, createRouter, routerKey } from 'vue-router';

import { LOGIN_PATH } from '@vben/constants';
import { initStores, useAccessStore, useUserStore } from '@vben/stores';

import { message } from 'antdv-next';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { requestClient } from '#/api/request';
import {
  createUserApi,
  deleteUserApi,
  getUserApi,
  getUsersApi,
  setUserPasswordApi,
  setUserStatusApi,
  updateUserApi,
} from '#/api/users';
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

  it.each([40_101, 40_102, 40_402, 50_001])(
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

  it('用户管理请求使用当前会话，按契约区分资料、状态及两种密码请求', async () => {
    const { access } = await setup();
    access.setAccessToken('stored');
    const requests: unknown[] = [];
    requestClient.instance.defaults.adapter = async (config) => {
      expect(config.headers.Authorization).toBe('Bearer stored');
      const { data, method, params, url } = config;
      requests.push([method, url, data ? JSON.parse(data) : params]);
      const empty = method === 'delete' || url?.endsWith('/password');
      return {
        ...response(config, empty ? null : current),
        status: method === 'post' ? 201 : 200,
      };
    };
    const query = { page: 2, page_size: 20, status: 'enabled' } as const;
    const input = { ...credentials, nickname: '采购员', role: 'user' } as const;
    await getUsersApi(query);
    await getUserApi('u2');
    await expect(createUserApi(input)).resolves.toEqual(current);
    await updateUserApi('u2', { nickname: '采购员' });
    await setUserStatusApi('u2', 'disabled');
    await expect(
      setUserPasswordApi('u1', ' 123456 ', ' x '),
    ).resolves.toBeNull();
    await setUserPasswordApi('u2', ' 123456 ');
    await expect(deleteUserApi('u2')).resolves.toBeNull();
    expect(requests).toEqual([
      ['get', '/users', query],
      ['get', '/users/u2', undefined],
      ['post', '/users', input],
      ['patch', '/users/u2', { nickname: '采购员' }],
      ['put', '/users/u2/status', { status: 'disabled' }],
      [
        'put',
        '/users/u1/password',
        { old_password: ' x ', new_password: ' 123456 ' },
      ],
      ['put', '/users/u2/password', { new_password: ' 123456 ' }],
      ['delete', '/users/u2', undefined],
    ]);
  });

  it.each(['/brands/b1', '/users/u2'])(
    '目标资源不存在时保留当前会话 %s',
    async (url) => {
      const { access, router } = await setup();
      access.setAccessToken('stored');
      requestClient.instance.defaults.adapter = async (config) =>
        config.url === '/auth/current'
          ? response(config, current)
          : fail(config, 40_402);
      await router.push('/dashboard');
      await expect(requestClient.get(url)).rejects.toThrow('请求失败');
      expect(access.accessToken).toBe('stored');
    },
  );
  it('仅表单接管的重名错误跳过全局提示', async () => {
    requestClient.instance.defaults.adapter = async (config) =>
      fail(config, 40_902);
    await expect(
      createUserApi({ ...credentials, role: 'user', nickname: '测试' }),
    ).rejects.toThrow('请求失败');
    expect(message.error).not.toHaveBeenCalled();
    await expect(requestClient.post('/users', {})).rejects.toThrow('请求失败');
    expect(message.error).toHaveBeenCalledTimes(1);
  });
  it('用户集合接口返回 40402 时，清除已删除操作者的会话', async () => {
    const { access, router } = await setup();
    access.setAccessToken('stored');
    requestClient.instance.defaults.adapter = async (config) =>
      config.url === '/auth/current'
        ? response(config, current)
        : fail(config, 40_402);
    await router.push('/dashboard');
    await expect(requestClient.get('/users')).rejects.toThrow('请求失败');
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
