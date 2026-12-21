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
import { cleanFilters } from '#/utils/filters';
import PasswordSetting from '#/views/_core/profile/password-setting.vue';

import Users from './index.vue';
import { canManage, canReset, profileChanges } from './model';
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
const disabledPage = { ...page, items: [{ ...account, status: 'disabled' }] };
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
    (el) => el.textContent?.replaceAll(/\s/g, '') === text,
  );
}

function accountSwitch() {
  return document.querySelector<HTMLButtonElement>('[role=switch]');
}

function dialogButton(text: string) {
  return [
    ...document.querySelectorAll<HTMLButtonElement>('[role=dialog] button'),
  ].find((el) => el.textContent?.replaceAll(/\s/g, '') === text);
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
  const defaults = ['账号', '昵称', '角色', '账号状态', '创建时间', '操作'];
  const custom = ['账号', '账号状态', '角色', '创建时间', '操作'];
  async function openList(userId: string, expected: string[]) {
    app?.unmount();
    document.body.replaceChildren();
    store.userInfo.userId = userId;
    await mount();
    await vi.waitFor(() => expect(button('编辑')).toBeDefined());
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
  await vi.waitFor(() => expect(headers()).not.toContain('昵称'));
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
  // VXE 在布局更新完成后才持久化，重新挂载前需等到对应账号的配置写入或清除。
  const hasStoredSettings = () =>
    Object.values(localStorage).some(
      (value) =>
        typeof value === 'string' && value.includes(':grid:self:users"'),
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
  await vi.waitFor(() => expect(hasStoredSettings()).toBe(true));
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
  const confirmDialog = document.querySelector(
    '.vxe-modal--wrapper.type--confirm',
  );
  expect(confirmDialog?.textContent).toContain('恢复默认列配置？');
  expect(confirmDialog?.textContent).toContain(
    '恢复后将重置当前列表的列显隐、排序和列宽调整。',
  );
  expect(confirm()?.textContent?.trim()).toBe('恢复默认');
  click(confirm());
  await vi.waitFor(() => expect(width()).toBe('182px'));
  await vi.waitFor(() => expect(hasStoredSettings()).toBe(false));
  app?.unmount();
  await mount();
  await vi.waitFor(() => expect(width()).toBe('182px'));
});

it('拖动标题栏可以移动用户弹窗，取消后关闭', async () => {
  await mount();
  click(button('新建账号'));
  await vi.waitFor(() => expect(dialogButton('保存')).toBeDefined());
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
  expect(dialog.style.transform).toBe('translate(40px, calc(-50% + 20px))');
  expect(
    [...dialog.querySelectorAll('.form-group-title')].map((el) =>
      el.textContent?.trim(),
    ),
  ).toEqual(['账号资料', '登录密码']);
  click(dialogButton('取消'));
  await vi.waitFor(() =>
    expect(document.querySelector('[role=dialog]')).toBeNull(),
  );
});

it('取消放弃修改后保留新用户输入，确认后才关闭表单', async () => {
  await mount();
  click(button('新建账号'));
  const username = () =>
    document.querySelector<HTMLInputElement>('[role=dialog] input');
  await vi.waitFor(() => expect(username()).not.toBeNull());
  const input = username();
  assert.isOk(input);
  fill(input, 'edited');
  await nextTick();
  click(dialogButton('取消'));
  await vi.waitFor(() => expect(button('放弃修改')).toBeDefined());
  click(button('继续编辑'));
  await vi.waitFor(() => expect(button('放弃修改')).toBeUndefined());
  expect(username()?.value).toBe('edited');
  click(dialogButton('取消'));
  await vi.waitFor(() => expect(button('放弃修改')).toBeDefined());
  click(button('放弃修改'));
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
  await vi.waitFor(() => expect(button('放弃修改')).toBeDefined());
  expect(router.currentRoute.value.path).toBe('/');
  click(button('放弃修改'));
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

it('用户名只展示文本，直接展示可用操作，编辑目标已删除时刷新列表', async () => {
  api.getUserApi.mockRejectedValueOnce({
    response: { data: { code: 40_402 } },
  });
  await mount();
  await vi.waitFor(() => expect(button('编辑')).toBeDefined());
  expect(document.body.textContent).toContain('demo');
  expect(button('demo')).toBeUndefined();
  expect(button('重置密码')).toBeDefined();
  expect(button('删除')).toBeUndefined();
  expect(document.querySelector('button[aria-haspopup="menu"]')).toBeNull();
  expect(api.getUserApi).not.toHaveBeenCalled();
  click(button('编辑'));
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
  await vi.waitFor(() => expect(button('编辑')).toBeDefined());
  expect(document.body.textContent).not.toContain('hidden');
  expect(button('删除')).toBeUndefined();
  expect(button('重置密码')).toBeUndefined();
  expect(api.getUsersApi).toHaveBeenCalledWith(
    { page: 1, page_size: 20 },
    expect.anything(),
  );
  click(button('编辑'));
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
  click(button('保存'));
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
  await vi.waitFor(() => expect(button('重试')).toBeDefined());
  click(button('重试'));
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('暂无账号'),
  );
  const input = document.querySelector('input');
  assert.isOk(input);
  fill(input, ' demo ');
  await nextTick();
  click(button('查询'));
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('没有符合筛选条件的账号'),
  );
  expect(api.getUsersApi).toHaveBeenLastCalledWith(
    { page: 1, page_size: 20, username: 'demo' },
    expect.anything(),
  );
});

it('删除时账号已重新启用，关闭确认框并刷新，不自动停用或重试', async () => {
  store.userRoles = ['admin'];
  api.getUsersApi.mockResolvedValueOnce(disabledPage);
  api.deleteUserApi.mockRejectedValueOnce({
    response: { data: { code: 40_903 } },
  });
  await mount();
  await vi.waitFor(() => expect(button('删除')).toBeDefined());
  expect(button('重置密码')).toBeUndefined();
  click(button('删除'));
  await vi.waitFor(() => expect(dialogButton('删除')).toBeDefined());
  const deleteDialog =
    document.querySelector('[role=dialog]')?.textContent ?? '';
  expect(deleteDialog).toContain('删除账号？');
  expect(deleteDialog).toContain('删除后无法恢复，该用户将无法登录');
  expect(deleteDialog.indexOf('删除后无法恢复，该用户将无法登录')).toBeLessThan(
    deleteDialog.indexOf(account.username),
  );
  expect(deleteDialog).not.toContain('已停用');
  click(dialogButton('删除'));
  await vi.waitFor(() => expect(api.getUsersApi).toHaveBeenCalledTimes(2));
  await vi.waitFor(() => expect(button('编辑')).toBeDefined());
  await vi.waitFor(() => expect(button('删除')).toBeUndefined());
  expect(api.deleteUserApi).toHaveBeenCalledTimes(1);
  expect(api.setUserStatusApi).not.toHaveBeenCalled();
});

it('删除末页唯一账号后，自动回查新的最后一页', async () => {
  const twoPages = { ...disabledPage, total: 21, total_pages: 2 };
  api.getUsersApi
    .mockResolvedValueOnce(twoPages)
    .mockResolvedValueOnce(twoPages)
    .mockResolvedValueOnce({ items: [], total: 20, total_pages: 1 })
    .mockResolvedValue(page);
  await mount();
  await vi.waitFor(() => expect(button('删除')).toBeDefined());
  click(document.querySelector<HTMLElement>('.vxe-pager--next-btn'));
  await vi.waitFor(() => expect(api.getUsersApi).toHaveBeenCalledTimes(2));
  await vi.waitFor(() => expect(button('删除')).toBeDefined());
  click(button('删除'));
  await vi.waitFor(() => expect(dialogButton('删除')).toBeDefined());
  const deleteDialog =
    document.querySelector('[role=dialog]')?.textContent ?? '';
  expect(deleteDialog).toContain('删除账号？');
  expect(deleteDialog).toContain('删除后无法恢复，该用户将无法登录');
  expect(deleteDialog.indexOf('删除后无法恢复，该用户将无法登录')).toBeLessThan(
    deleteDialog.indexOf(account.username),
  );
  expect(deleteDialog).not.toContain('已停用');
  click(dialogButton('删除'));
  await vi.waitFor(() => expect(api.getUsersApi).toHaveBeenCalledTimes(4));
  expect(api.deleteUserApi).toHaveBeenCalledWith('target');
  expect(api.getUsersApi.mock.calls.map(([params]) => params.page)).toEqual([
    1, 2, 2, 1,
  ]);
});

it('连续保存空账号仍显示用户名和昵称错误，修改后分别清除', async () => {
  await mount();
  click(button('新建账号'));
  const inputs = () =>
    document.querySelectorAll<HTMLInputElement>('[role=dialog] input');
  await vi.waitFor(() => expect(inputs()).toHaveLength(5));
  const messages = () =>
    [
      ...document.querySelectorAll('[role=dialog] [data-slot="form-message"]'),
    ].map((el) => el.textContent);
  for (let i = 0; i < 3; i++) {
    click(dialogButton('保存'));
    await nextTick();
    await vi.waitFor(() =>
      expect(messages()).toEqual(
        expect.arrayContaining([
          '2–64 个字符，不能包含控制字符',
          '2–128 个字符，不能包含控制字符',
          '请再次输入新密码',
        ]),
      ),
    );
  }
  expect(messages()).not.toContain('两次输入的密码不一致');
  fill(inputs().item(0), 'demo');
  await vi.waitFor(() =>
    expect(messages()).not.toContain('2–64 个字符，不能包含控制字符'),
  );
  expect(messages()).toContain('2–128 个字符，不能包含控制字符');
  fill(inputs().item(1), '测试昵称');
  await vi.waitFor(() =>
    expect(messages()).not.toContain('2–128 个字符，不能包含控制字符'),
  );
  expect(api.createUserApi).not.toHaveBeenCalled();
});
it('确认密码反复不一致、重新提交或修改新密码时持续显示错误', async () => {
  await mount();
  click(button('新建账号'));
  const inputs = () =>
    document.querySelectorAll<HTMLInputElement>('[role=dialog] input');
  await vi.waitFor(() => expect(inputs()).toHaveLength(5));
  const password = inputs().item(3);
  const confirm = inputs().item(4);
  const errors = () =>
    [
      ...document.querySelectorAll('[role=dialog] [data-slot="form-message"]'),
    ].filter((el) => el.textContent === '两次输入的密码不一致');
  fill(password, 'Test1234');
  await nextTick();
  fill(confirm, 'Test123');
  await vi.waitFor(() => expect(errors()).toHaveLength(1));
  fill(confirm, 'Test1234');
  await vi.waitFor(() => expect(errors()).toHaveLength(0));
  fill(confirm, 'Test12345');
  await vi.waitFor(() => expect(errors()).toHaveLength(1));
  click(dialogButton('保存'));
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain(
      '2–64 个字符，不能包含控制字符',
    ),
  );
  expect(errors()).toHaveLength(1);
  fill(password, 'Test12345');
  await vi.waitFor(() => expect(errors()).toHaveLength(0));
  fill(password, 'Test123456');
  await vi.waitFor(() => expect(errors()).toHaveLength(1));
  expect(api.createUserApi).not.toHaveBeenCalled();
});

it('新密码校验失败时只显示错误，修正后恢复普通说明', async () => {
  await mount();
  click(button('新建账号'));
  const password = () =>
    document.querySelector<HTMLInputElement>(
      '[role=dialog] input[placeholder="新密码"]',
    );
  await vi.waitFor(() => expect(password()).toBeTruthy());
  const input = password();
  assert.isOk(input);
  const hints = () =>
    [
      ...document.querySelectorAll<HTMLElement>(
        '[role=dialog] :is([data-slot="form-description"], [data-slot="form-message"])',
      ),
    ]
      .filter(
        (el) =>
          el.textContent === '6–64 个字符，至少包含一个英文字母和一个数字',
      )
      .map((el) => el.dataset.slot);
  expect(hints()).toEqual(['form-description']);
  fill(input, 'abc');
  click(dialogButton('保存'));
  await vi.waitFor(() => expect(hints()).toEqual(['form-message']));
  fill(input, 'Test1234');
  await vi.waitFor(() => expect(hints()).toEqual(['form-description']));
});

it('新建账号校验确认密码，重名保留输入，保存时不上传确认字段', async () => {
  store.userRoles = ['admin'];
  api.createUserApi
    .mockRejectedValueOnce({
      response: { data: { code: 40_902, message: '用户名已存在' } },
    })
    .mockResolvedValue(account);
  await mount();
  await vi.waitFor(() => expect(button('新建账号')).toBeDefined());
  click(button('新建账号'));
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
  click(dialogButton('保存'));
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('两次输入的密码不一致'),
  );
  expect(api.createUserApi).not.toHaveBeenCalled();
  fill(inputs.item(4), ' Ab1234 ');
  await nextTick();
  click(dialogButton('保存'));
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
  click(dialogButton('保存'));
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
  await vi.waitFor(() => expect(button('重置密码')).toBeDefined());
  click(button('重置密码'));
  await vi.waitFor(() =>
    expect(document.querySelectorAll('[role=dialog] input')).toHaveLength(2),
  );
  const inputs = document.querySelectorAll<HTMLInputElement>(
    '[role=dialog] input',
  );
  fill(inputs.item(0), ' Ab1234 ');
  fill(inputs.item(1), ' Ab1234 ');
  await nextTick();
  click(dialogButton('重置密码'));
  click(dialogButton('重置密码'));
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
  await vi.waitFor(() => expect(dialogButton('启用')).toBeDefined());
  const summary = document.querySelector('[role=dialog]')?.textContent ?? '';
  expect(summary).toContain('启用账号？');
  expect(summary).toContain('该用户将恢复登录权限');
  expect(summary.indexOf('该用户将恢复登录权限')).toBeLessThan(
    summary.indexOf(account.username),
  );
  expect(summary).not.toContain('已停用');
  expect(accountSwitch()?.getAttribute('aria-checked')).toBe('false');
  expect(api.setUserStatusApi).not.toHaveBeenCalled();
  click(dialogButton('启用'));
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
  expect(button('重置密码')).toBeUndefined();
  expect(
    document.querySelector('.vxe-table--main-wrapper tbody')?.textContent,
  ).toContain('本人');
  expect(button('停用')).toBeUndefined();
  click(accountSwitch());
  await vi.waitFor(() => expect(dialogButton('停用')).toBeDefined());
  const summary = document.querySelector('[role=dialog]')?.textContent ?? '';
  expect(summary).toContain('停用账号？');
  expect(summary).toContain('该用户将立即无法登录系统');
  expect(summary.indexOf('该用户将立即无法登录系统')).toBeLessThan(
    summary.indexOf(account.username),
  );
  expect(summary).not.toContain('已启用');
  expect(document.querySelector('[role=dialog]')?.textContent).toContain(
    '测试用户',
  );
  click(dialogButton('停用'));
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
  click(button('修改密码'));
  await vi.waitFor(() =>
    expect(api.setUserPasswordApi).toHaveBeenCalledWith(
      'self',
      ' Ab1234 ',
      ' x ',
    ),
  );
  expect(logout).not.toHaveBeenCalled();
  expect(inputs.item(1).value).toBe(' Ab1234 ');
  click(button('修改密码'));
  await vi.waitFor(() => expect(logout).toHaveBeenCalledWith(false));
});
