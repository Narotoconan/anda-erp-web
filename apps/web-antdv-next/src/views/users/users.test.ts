import type { Component } from 'vue';

import type { UserAccount } from '#/api';

import { createApp, nextTick } from 'vue';
import { createMemoryHistory, createRouter, RouterView } from 'vue-router';

import {
  afterEach,
  assert,
  beforeAll,
  beforeEach,
  expect,
  it,
  vi,
} from 'vitest';

import { initComponentAdapter } from '#/adapter/component';
import { initSetupVbenForm } from '#/adapter/form';
import { textRule } from '#/forms/account';
import PasswordSetting from '#/views/_core/profile/password-setting.vue';

import Users from './index.vue';
import { canManage, canReset, cleanFilters, profileChanges } from './model';
import { searchFields } from './schema';

const api = vi.hoisted(() => ({
  getUsersApi: vi.fn(),
  getUserApi: vi.fn(),
  createUserApi: vi.fn(),
  updateUserApi: vi.fn(),
  setUserStatusApi: vi.fn(),
  deleteUserApi: vi.fn(),
  setUserPasswordApi: vi.fn(),
  upload_file: vi.fn(),
}));
const logout = vi.hoisted(() => vi.fn());
const store = vi.hoisted(() => ({
  userRoles: ['super_admin'],
  userInfo: { userId: 'self' },
}));
vi.mock('#/api', () => api);
// 避免在 Node 测试中加载未使用的日期选择器及其浏览器专用依赖。
vi.mock('antdv-next', async () => {
  const { default: Alert } = await import('antdv-next/dist/alert/index');
  const { default: Button } = await import('antdv-next/dist/button/index');
  const { default: ConfigProvider } =
    await import('antdv-next/dist/config-provider/index');
  const { default: Dropdown } = await import('antdv-next/dist/dropdown/index');
  const { default: Switch } = await import('antdv-next/dist/switch/index');
  const { default: Modal } = await import('antdv-next/dist/modal/index');
  const { default: Tag } = await import('antdv-next/dist/tag/index');
  const { default: theme } = await import('antdv-next/dist/theme/index');
  const { default: Descriptions, ...descriptions } =
    await import('antdv-next/dist/descriptions/index');
  return {
    ...descriptions,
    Alert,
    Button,
    ConfigProvider,
    Descriptions,
    Dropdown,
    Modal,
    Switch,
    Tag,
    theme,
    message: { success: vi.fn(), info: vi.fn() },
  };
});
vi.mock('#/store', () => ({ useAuthStore: () => ({ logout }) }));
vi.mock('@vben/stores', async (original) => ({
  ...(await original<typeof import('@vben/stores')>()),
  useAccessStore: () => ({ accessToken: 'test' }),
  useUserStore: () => store,
}));
vi.mock('#/locales', () => ({ $t: (key: string) => key }));
vi.mock('@vben/locales', async (original) => ({
  ...(await original<typeof import('@vben/locales')>()),
  $t: (key: string) => key,
}));

const account: UserAccount = {
  id: 'target',
  nickname: '测试用户',
  username: 'demo',
  status: 'enabled',
  role: 'user',
  created_at: '2026-01-01 10:00:00',
  updated_at: '2026-01-01 10:00:00',
};
const page = { items: [account], total: 1, total_pages: 1 };
let app: ReturnType<typeof createApp> | undefined;

beforeAll(async () => {
  await initComponentAdapter();
  await initSetupVbenForm();
});

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  store.userInfo.userId = 'self';
  store.userRoles = ['super_admin'];
  api.getUsersApi.mockResolvedValue(page);
  api.getUserApi.mockResolvedValue(account);
});

afterEach(() => {
  vi.restoreAllMocks();
  app?.unmount();
  app = undefined;
  document.body.replaceChildren();
});

async function mount(component: Component = Users) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component }],
  });
  app = createApp(RouterView);
  app.use(router);
  await router.isReady();
  const host = document.createElement('div');
  document.body.append(host);
  app.mount(host);
  return router;
}

function click(element: HTMLElement | null | undefined) {
  assert.isOk(element, '未找到要点击的控件');
  element.click();
}

function button(text: string) {
  return [...document.querySelectorAll('button')].find(
    (el) => el.textContent?.trim() === text,
  );
}

async function showMenu() {
  click(button('users.more'));
  await vi.waitFor(() => expect(menuItem('users.delete')).toBeDefined());
}

function menuItem(label: string) {
  return [...document.querySelectorAll<HTMLElement>('[role=menuitem]')].find(
    (item) => item.textContent?.trim() === label,
  );
}

function accountSwitch() {
  return document.querySelector<HTMLButtonElement>('[role=switch]');
}

function dialogButton(text: string) {
  return [
    ...document.querySelectorAll<HTMLButtonElement>('[role=dialog] button'),
  ].find((el) => el.textContent?.trim() === text);
}

function fill(input: HTMLInputElement, value: string) {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

it('列设置锁定首列和操作列，按登录用户恢复显隐和顺序', async () => {
  const headers = () =>
    [
      ...document.querySelectorAll(
        '.vxe-table--main-wrapper .vxe-header--column',
      ),
    ].map((cell) => cell.textContent?.trim());
  const defaults = [
    'authentication.username',
    'page.auth.nickname',
    'page.auth.role',
    'users.status',
    'users.created',
    'users.actions',
  ];
  const custom = [
    'authentication.username',
    'users.status',
    'page.auth.role',
    'users.created',
    'users.actions',
  ];
  async function openList(userId: string, expected: string[]) {
    app?.unmount();
    document.body.replaceChildren();
    store.userInfo.userId = userId;
    await mount();
    await vi.waitFor(() => expect(button('users.edit')).toBeDefined());
    await vi.waitFor(() => expect(headers()).toEqual(expected));
  }
  await openList('self', defaults);
  expect(document.querySelector('.vxe-table.border--full')).not.toBeNull();
  click(document.querySelector<HTMLElement>('.vxe-toolbar-custom-target'));
  const options = () => [
    ...document.querySelectorAll<HTMLElement>(
      '.vxe-table-custom--option[colid]',
    ),
  ];
  await vi.waitFor(() =>
    expect(options().map((el) => el.textContent?.trim())).toEqual(
      defaults.slice(1, -1),
    ),
  );
  const [nickname, role, status] = options();
  click(
    nickname?.querySelector<HTMLElement>('.vxe-table-custom--checkbox-option'),
  );
  await vi.waitFor(() => expect(headers()).not.toContain('page.auth.nickname'));
  assert.isDefined(role);
  assert.isDefined(status);
  const dragHandle = role.querySelector('.vxe-table-custom--sort-btn');
  assert.isOk(dragHandle);
  dragHandle.dispatchEvent(new MouseEvent('mousedown'));
  role.dispatchEvent(new MouseEvent('dragstart'));
  status.dispatchEvent(new MouseEvent('dragover', { clientY: 20 }));
  role.dispatchEvent(new MouseEvent('dragend'));
  await vi.waitFor(() => expect(headers()).toEqual(custom));
  await openList('another', defaults);
  await openList('self', custom);
});

it('拖动表头保存列宽，恢复默认后清除调整', async () => {
  // happy-dom 不计算布局，VXE 会跳过宽度为 0 的表格。
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(
    function (this: HTMLElement) {
      return this.classList.contains('vxe-table') ? 900 : 0;
    },
  );
  const width = () =>
    document
      .querySelector<HTMLElement>('.vxe-table--main-wrapper thead')
      ?.closest('table')
      ?.querySelector('col')?.style.width;
  await mount();
  await vi.waitFor(() => expect(width()).toBe('182px'));
  const handle = document.querySelector(
    '.vxe-header--column .vxe-cell--col-resizable',
  );
  assert.isOk(handle);
  handle.dispatchEvent(new MouseEvent('mousedown'));
  document.dispatchEvent(new MouseEvent('mousemove', { clientX: 200 }));
  document.dispatchEvent(new MouseEvent('mouseup'));
  await vi.waitFor(() => expect(width()).toBe('382px'));
  app?.unmount();
  await mount();
  await vi.waitFor(() => expect(width()).toBe('382px'));
  click(document.querySelector<HTMLElement>('.vxe-toolbar-custom-target'));
  const reset = () =>
    document.querySelector<HTMLButtonElement>(
      '.vxe-table-custom--footer button',
    );
  await vi.waitFor(() => expect(reset()?.disabled).toBe(false));
  click(reset());
  const confirm = () =>
    document.querySelector<HTMLButtonElement>(
      '.vxe-modal--footer-right button:last-child',
    );
  await vi.waitFor(() => expect(confirm()).not.toBeNull());
  click(confirm());
  await vi.waitFor(() => expect(width()).toBe('182px'));
  app?.unmount();
  await mount();
  await vi.waitFor(() => expect(width()).toBe('182px'));
});

it('拖动标题栏可以移动用户弹窗，取消后关闭', async () => {
  await mount();
  click(button('users.create'));
  await vi.waitFor(() => expect(dialogButton('users.save')).toBeDefined());
  const dialog = document.querySelector<HTMLElement>('[role=dialog]');
  assert.isOk(dialog);
  const handle = dialog.querySelector('.cursor-move');
  assert.isOk(handle);
  vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(
    1280,
  );
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(
    800,
  );
  handle.dispatchEvent(
    new MouseEvent('mousedown', { clientX: 10, clientY: 10 }),
  );
  document.dispatchEvent(
    new MouseEvent('mousemove', { clientX: 50, clientY: 30 }),
  );
  document.dispatchEvent(new MouseEvent('mouseup'));
  expect(dialog.style.transform).toBe('translate(40px, 20px)');
  click(dialogButton('common.cancel'));
  await vi.waitFor(() =>
    expect(document.querySelector('[role=dialog]')).toBeNull(),
  );
});

it('取消放弃修改后保留新用户输入，确认后才关闭表单', async () => {
  await mount();
  click(button('users.create'));
  const username = () =>
    document.querySelector<HTMLInputElement>('[role=dialog] input');
  await vi.waitFor(() => expect(username()).not.toBeNull());
  const input = username();
  assert.isOk(input);
  fill(input, 'edited');
  await nextTick();
  click(dialogButton('common.cancel'));
  await vi.waitFor(() =>
    expect(button('sharedForm.discardAction')).toBeDefined(),
  );
  click(button('sharedForm.continueEditing'));
  await vi.waitFor(() =>
    expect(button('sharedForm.discardAction')).toBeUndefined(),
  );
  expect(username()?.value).toBe('edited');
  click(dialogButton('common.cancel'));
  await vi.waitFor(() =>
    expect(button('sharedForm.discardAction')).toBeDefined(),
  );
  click(button('sharedForm.discardAction'));
  await vi.waitFor(() =>
    expect(document.querySelector('[role=dialog]')).toBeNull(),
  );
  expect(api.createUserApi).not.toHaveBeenCalled();
});

it('改密表单有输入时等待放弃确认后才离开路由', async () => {
  const router = await mount(PasswordSetting);
  router.addRoute({ path: '/next', component: { render: () => null } });
  await vi.waitFor(() =>
    expect(document.querySelectorAll('input')).toHaveLength(3),
  );
  fill(document.querySelectorAll('input').item(0), 'edited');
  await nextTick();
  const navigation = router.push('/next');
  await vi.waitFor(() =>
    expect(button('sharedForm.discardAction')).toBeDefined(),
  );
  expect(router.currentRoute.value.path).toBe('/');
  click(button('sharedForm.discardAction'));
  await navigation;
  expect(router.currentRoute.value.path).toBe('/next');
  expect(api.setUserPasswordApi).not.toHaveBeenCalled();
});

it('权限与字段边界符合账号规则', () => {
  expect(canManage('user')).toBe(false);
  expect(canManage('admin', account)).toBe(true);
  expect(canManage('admin', { ...account, role: 'admin' })).toBe(false);
  expect(canManage('admin', { ...account, role: 'super_admin' })).toBe(false);
  expect(canReset('admin', 'self', account)).toBe(false);
  expect(canReset('super_admin', account.id, account)).toBe(false);
  expect(canReset('super_admin', 'self', account)).toBe(true);
  expect(textRule('username').safeParse('  a ').success).toBe(false);
  expect(textRule('nickname').safeParse('xx\tyy').success).toBe(false);
  expect(textRule('username').safeParse('😀'.repeat(64)).success).toBe(true);
  expect(textRule('username').safeParse('x'.repeat(65)).success).toBe(false);
  const password = textRule('password');
  for (const value of [
    '123456',
    'abcdef',
    '中文1234',
    'abc12',
    `a1${'x'.repeat(63)}`,
  ]) {
    expect(password.safeParse(value).success).toBe(false);
  }
  for (const value of ['A12345', '中a1234', ' a123 ', `1a${'😀'.repeat(62)}`]) {
    expect(password.safeParse(value).success).toBe(true);
  }
  expect(searchFields(true).map((field) => field.fieldName)).toEqual([
    'username',
    'nickname',
    'status',
    'role',
  ]);
  expect(searchFields(false).map((field) => field.fieldName)).toEqual([
    'username',
    'nickname',
    'status',
  ]);
  expect(profileChanges(account, { ...account, username: ' demo ' })).toEqual(
    {},
  );
  expect(cleanFilters({ username: ' demo ', id: ' ', role: 'admin' })).toEqual({
    username: 'demo',
    role: 'admin',
  });
});

it('用户名只展示文本，更多菜单不提供详情，编辑目标已删除时刷新列表', async () => {
  api.getUserApi.mockRejectedValueOnce({
    response: { data: { code: 40_402 } },
  });
  await mount();
  await vi.waitFor(() => expect(button('users.edit')).toBeDefined());
  expect(document.body.textContent).toContain('demo');
  expect(button('demo')).toBeUndefined();
  await showMenu();
  expect(menuItem('users.detail')).toBeUndefined();
  click(button('users.more'));
  expect(api.getUserApi).not.toHaveBeenCalled();
  click(button('users.edit'));
  await vi.waitFor(() => expect(api.getUsersApi).toHaveBeenCalledTimes(2));
  expect(logout).not.toHaveBeenCalled();
  expect(document.querySelector('[role=dialog]')).toBeNull();
});

it('管理员仅展示普通账号，编辑先加载详情且仅提交变化的昵称', async () => {
  store.userRoles = ['admin'];
  api.getUsersApi.mockResolvedValueOnce({
    ...page,
    items: [
      account,
      { ...account, username: 'hidden', id: 'other', role: 'super_admin' },
    ],
  });
  await mount();
  await vi.waitFor(() => expect(button('users.edit')).toBeDefined());
  expect(document.body.textContent).not.toContain('hidden');
  await showMenu();
  expect(menuItem('users.reset')).toBeUndefined();
  click(button('users.more'));
  expect(api.getUsersApi).toHaveBeenCalledWith(
    { page: 1, page_size: 20 },
    expect.anything(),
  );
  click(button('users.edit'));
  await vi.waitFor(() =>
    expect(document.querySelectorAll('[role=dialog] input')).toHaveLength(3),
  );
  expect(api.getUserApi).toHaveBeenCalledWith(account.id, expect.anything());
  const inputs = document.querySelectorAll<HTMLInputElement>(
    '[role=dialog] input',
  );
  expect(inputs.item(0).value).toBe('demo');
  fill(inputs.item(1), '  新昵称 ');
  await nextTick();
  click(button('users.save'));
  await vi.waitFor(() =>
    expect(api.updateUserApi).toHaveBeenCalledWith('target', {
      nickname: '新昵称',
    }),
  );
  expect(api.getUsersApi).toHaveBeenCalledTimes(2);
});

it('列表失败可重试，空数据与筛选无结果分别提示', async () => {
  api.getUsersApi
    .mockRejectedValueOnce(new Error('用户列表请求失败'))
    .mockResolvedValue({ items: [], total: 0, total_pages: 0 });
  await mount();
  await vi.waitFor(() => expect(button('users.retry')).toBeDefined());
  click(button('users.retry'));
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('users.empty'),
  );
  const input = document.querySelector('input');
  assert.isOk(input);
  fill(input, ' demo ');
  await nextTick();
  click(button('users.search'));
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('users.noMatch'),
  );
  expect(api.getUsersApi).toHaveBeenLastCalledWith(
    { page: 1, page_size: 20, username: 'demo' },
    expect.anything(),
  );
});

it('删除末页唯一账号后，自动回查新的最后一页', async () => {
  const twoPages = { ...page, total: 21, total_pages: 2 };
  api.getUsersApi
    .mockResolvedValueOnce(twoPages)
    .mockResolvedValueOnce(twoPages)
    .mockResolvedValueOnce({ items: [], total: 20, total_pages: 1 })
    .mockResolvedValue(page);
  await mount();
  await vi.waitFor(() => expect(button('users.more')).toBeDefined());
  click(document.querySelector<HTMLElement>('.vxe-pager--next-btn'));
  await vi.waitFor(() => expect(api.getUsersApi).toHaveBeenCalledTimes(2));
  await vi.waitFor(() => expect(button('users.more')).toBeDefined());
  await showMenu();
  click(menuItem('users.delete'));
  await vi.waitFor(() => expect(dialogButton('users.delete')).toBeDefined());
  click(dialogButton('users.delete'));
  await vi.waitFor(() => expect(api.getUsersApi).toHaveBeenCalledTimes(4));
  expect(api.deleteUserApi).toHaveBeenCalledWith('target');
  expect(api.getUsersApi.mock.calls.map(([params]) => params.page)).toEqual([
    1, 2, 2, 1,
  ]);
});

it('新建账号校验确认密码，重名保留输入，保存时不上传确认字段', async () => {
  store.userRoles = ['admin'];
  api.createUserApi
    .mockRejectedValueOnce({
      response: { data: { code: 40_902, message: '用户名已存在' } },
    })
    .mockResolvedValue(account);
  await mount();
  await vi.waitFor(() => expect(button('users.create')).toBeDefined());
  click(button('users.create'));
  await vi.waitFor(() =>
    expect(document.querySelectorAll('[role=dialog] input')).toHaveLength(5),
  );
  const inputs = document.querySelectorAll<HTMLInputElement>(
    '[role=dialog] input',
  );
  fill(inputs.item(0), ' demo ');
  fill(inputs.item(1), ' 测试用户 ');
  fill(inputs.item(3), ' Ab1234 ');
  fill(inputs.item(4), ' Ab12345');
  await vi.waitFor(() => {
    const bars = document.querySelectorAll(
      String.raw`[role=dialog] .w-1\/5 span`,
    );
    expect(bars).toHaveLength(5);
    expect(
      [...bars].some((bar) => bar.getAttribute('style')?.includes('100%')),
    ).toBe(true);
  });
  await nextTick();
  click(dialogButton('users.save'));
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('users.mismatch'),
  );
  expect(api.createUserApi).not.toHaveBeenCalled();
  fill(inputs.item(4), ' Ab1234 ');
  await nextTick();
  click(dialogButton('users.save'));
  await vi.waitFor(() =>
    expect(api.createUserApi).toHaveBeenCalledWith({
      username: 'demo',
      nickname: '测试用户',
      role: 'user',
      password: ' Ab1234 ',
    }),
  );
  await vi.waitFor(() =>
    expect(document.querySelector('[role=dialog]')?.textContent).toContain(
      '用户名已存在',
    ),
  );
  expect(inputs.item(1).value).toBe(' 测试用户 ');
  expect(inputs.item(3).value).toBe(' Ab1234 ');
  fill(inputs.item(0), 'demo2');
  await nextTick();
  click(dialogButton('users.save'));
  await vi.waitFor(() =>
    expect(document.querySelector('[role=dialog]')).toBeNull(),
  );
  expect(api.createUserApi).toHaveBeenCalledTimes(2);
});

it('超管重置其他账号时不需要旧密码，连续点击只提交一次', async () => {
  let finish!: () => void;
  api.setUserPasswordApi.mockReturnValue(
    new Promise<void>((resolve) => {
      finish = resolve;
    }),
  );
  await mount();
  await vi.waitFor(() => expect(button('users.more')).toBeDefined());
  await showMenu();
  click(menuItem('users.reset'));
  await vi.waitFor(() =>
    expect(document.querySelectorAll('[role=dialog] input')).toHaveLength(2),
  );
  const inputs = document.querySelectorAll<HTMLInputElement>(
    '[role=dialog] input',
  );
  fill(inputs.item(0), ' Ab1234 ');
  fill(inputs.item(1), ' Ab1234 ');
  await nextTick();
  click(dialogButton('users.reset'));
  click(dialogButton('users.reset'));
  await vi.waitFor(() =>
    expect(api.setUserPasswordApi).toHaveBeenCalledWith('target', ' Ab1234 '),
  );
  finish();
  await vi.waitFor(() =>
    expect(document.querySelector('[role=dialog]')).toBeNull(),
  );
  expect(api.setUserPasswordApi).toHaveBeenCalledOnce();
  expect(logout).not.toHaveBeenCalled();
});

it('状态开关在确认前保持原值，启用成功后按服务端状态显示', async () => {
  api.getUsersApi.mockResolvedValueOnce({
    ...page,
    items: [{ ...account, status: 'disabled' }],
  });
  await mount();
  await vi.waitFor(() =>
    expect(accountSwitch()?.getAttribute('aria-checked')).toBe('false'),
  );
  click(accountSwitch());
  await vi.waitFor(() => expect(dialogButton('users.enable')).toBeDefined());
  expect(accountSwitch()?.getAttribute('aria-checked')).toBe('false');
  expect(api.setUserStatusApi).not.toHaveBeenCalled();
  click(dialogButton('users.enable'));
  await vi.waitFor(() =>
    expect(accountSwitch()?.getAttribute('aria-checked')).toBe('true'),
  );
  expect(api.setUserStatusApi).toHaveBeenCalledWith('target', 'enabled');
});

it('最后一个启用超管停用被拒绝时重新加载列表，不退出或更改显示状态', async () => {
  api.getUsersApi.mockResolvedValue({
    ...page,
    items: [{ ...account, id: 'self', role: 'super_admin' }],
  });
  api.setUserStatusApi.mockRejectedValue({
    response: { data: { code: 40_907 } },
  });
  await mount();
  await vi.waitFor(() => expect(accountSwitch()).not.toBeNull());
  expect(button('users.disable')).toBeUndefined();
  click(accountSwitch());
  await vi.waitFor(() => expect(dialogButton('users.disable')).toBeDefined());
  expect(document.querySelector('[role=dialog]')?.textContent).toContain(
    '测试用户',
  );
  click(dialogButton('users.disable'));
  await vi.waitFor(() => expect(api.getUsersApi).toHaveBeenCalledTimes(2));
  expect(api.setUserStatusApi).toHaveBeenCalledWith('self', 'disabled');
  await vi.waitFor(() =>
    expect(accountSwitch()?.getAttribute('aria-checked')).toBe('true'),
  );
  expect(logout).not.toHaveBeenCalled();
});

it('旧密码校验失败保留输入，成功后退出，密码原样提交', async () => {
  api.setUserPasswordApi
    .mockRejectedValueOnce({ response: { data: { code: 40_002 } } })
    .mockResolvedValue(null);
  await mount(PasswordSetting);
  await vi.waitFor(() =>
    expect(document.querySelectorAll('input')).toHaveLength(3),
  );
  const inputs = document.querySelectorAll('input');
  fill(inputs.item(0), ' x ');
  fill(inputs.item(1), ' Ab1234 ');
  fill(inputs.item(2), ' Ab1234 ');
  await nextTick();
  click(button('users.changePassword'));
  await vi.waitFor(() =>
    expect(api.setUserPasswordApi).toHaveBeenCalledWith(
      'self',
      ' Ab1234 ',
      ' x ',
    ),
  );
  expect(logout).not.toHaveBeenCalled();
  expect(inputs.item(1).value).toBe(' Ab1234 ');
  click(button('users.changePassword'));
  await vi.waitFor(() => expect(logout).toHaveBeenCalledWith(false));
});
