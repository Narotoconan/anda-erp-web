import { createApp } from 'vue';
import { createMemoryHistory, createRouter, routerKey } from 'vue-router';

import { expect, it, vi } from 'vitest';

import { initSetupVbenForm } from '#/adapter/form';

import Login from './login.vue';

const authLogin = vi.hoisted(() => vi.fn());
vi.mock('#/store', () => ({
  useAuthStore: () => ({ authLogin, loginLoading: false }),
}));
vi.mock('@vben/locales', () => ({ $t: (key: string) => key }));

it('登录表单支持回车提交，失败后只清空密码', async () => {
  await initSetupVbenForm();
  authLogin.mockRejectedValueOnce(new Error('登录失败'));
  const root = document.createElement('div');
  document.body.append(root);
  const app = createApp(Login);
  app.provide(
    routerKey,
    createRouter({ history: createMemoryHistory(), routes: [] }),
  );
  try {
    app.mount(root);
    await vi.waitFor(() =>
      expect(root.querySelectorAll('input')).toHaveLength(2),
    );
    const inputs = root.querySelectorAll('input');
    const username = inputs.item(0);
    const password = inputs.item(1);
    function fill(input: HTMLInputElement, value: string) {
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    fill(username, 'demo');
    fill(password, ' p ');
    password.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
    );
    await vi.waitFor(() =>
      expect(authLogin).toHaveBeenCalledWith({
        username: 'demo',
        password: ' p ',
      }),
    );
    await vi.waitFor(() => expect(password.value).toBe(''));
    expect(username.value).toBe('demo');
    expect(authLogin).toHaveBeenCalledOnce();
  } finally {
    app.unmount();
    root.remove();
  }
});
