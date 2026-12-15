import type { Component } from 'vue';

import type { Customer } from '#/api';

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

import Customers from './index.vue';
import { cleanContacts, contactError, customerChanges } from './model';

const api = vi.hoisted(() => ({
  getCustomersApi: vi.fn(),
  getCustomerApi: vi.fn(),
  createCustomerApi: vi.fn(),
  updateCustomerApi: vi.fn(),
  setCustomerStatusApi: vi.fn(),
  deleteCustomerApi: vi.fn(),
}));
const store = vi.hoisted(() => ({
  userRoles: ['super_admin'],
  userInfo: { userId: 'self' },
}));
vi.mock('#/api', () => api);
// 避免在 Node 测试中加载未使用的日期选择器及其浏览器专用依赖。
vi.mock('antdv-next', async () => {
  const { default: Input } = await import('antdv-next/dist/input/index');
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
    Input,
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

const customer: Customer = {
  id: 'target',
  name: '客户甲',
  code: 'CU0001',
  customer_type: 'individual',
  status: 'enabled',
  contacts: [{ name: '小王', contact_info: '001-23', description: '采购' }],
};
const page = { items: [customer], total: 1, total_pages: 1 };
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
  api.getCustomersApi.mockResolvedValue(page);
  api.getCustomerApi.mockResolvedValue({
    ...customer,
    created_at: '2026-01-01 00:00:00',
    updated_at: '2026-01-01 00:00:00',
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  app?.unmount();
  app = undefined;
  document.body.replaceChildren();
});

async function mount(component: Component = Customers) {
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

function dialogButton(text: string) {
  return [
    ...document.querySelectorAll<HTMLButtonElement>('[role=dialog] button'),
  ].find((el) => el.textContent?.trim() === text);
}

function fill(input: HTMLInputElement | null | undefined, value: string) {
  assert.isOk(input, '未找到输入框');
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

it('联系人整体替换、清空、空行和省略', () => {
  expect(customerChanges(customer, { ...customer, name: ' 客户乙 ' })).toEqual({
    name: '客户乙',
  });
  expect(customerChanges(customer, { ...customer, contacts: [] })).toEqual({
    contacts: [],
  });
  const rows = [
    ...customer.contacts,
    { description: ' 仓管 ' },
    { contact_info: ' 001-12 ' },
    { name: ' ' },
  ];
  expect(customerChanges(customer, { ...customer, contacts: rows })).toEqual({
    contacts: [
      ...customer.contacts,
      { description: '仓管', name: null, contact_info: null },
      { name: null, description: null, contact_info: '001-12' },
    ],
  });
  expect(cleanContacts([{}])).toEqual([]);
  expect(contactError({ name: '张' })).toBe('contactNameHint');
  expect(contactError({ description: 'a'.repeat(11) })).toBe('descriptionHint');
  expect(contactError({ contact_info: '0'.repeat(16) })).toBe('infoHint');
});
it('普通用户查看完整联系人，无写入入口', async () => {
  store.userRoles = ['user'];
  await mount();
  await vi.waitFor(() => expect(button('customers.view')).toBeDefined());
  expect(button('customers.edit')).toBeUndefined();
  expect(button('customers.create')).toBeUndefined();
  expect(document.querySelector('[role=switch]')).toBeNull();
  click(button('customers.view'));
  await vi.waitFor(() =>
    expect(document.querySelector('[role=dialog]')?.textContent).toContain(
      '001-23',
    ),
  );
});
async function editCustomer() {
  await mount();
  await vi.waitFor(() => expect(button('customers.edit')).toBeDefined());
  click(button('customers.edit'));
  await vi.waitFor(() =>
    expect(dialogButton('customers.remove')).toBeDefined(),
  );
}
it('删除最后一位联系人提交空数组', async () => {
  await editCustomer();
  click(dialogButton('customers.remove'));
  click(dialogButton('customers.save'));
  await vi.waitFor(() =>
    expect(api.updateCustomerApi).toHaveBeenCalledWith(customer.id, {
      contacts: [],
    }),
  );
});
it('姓名需要联系方式，最多三行，单位重名保留输入', async () => {
  store.userRoles = ['admin'];
  api.updateCustomerApi.mockRejectedValueOnce({
    response: { data: { code: 40_902, message: '单位已存在' } },
  });
  await editCustomer();
  const inputs = () =>
    document.querySelectorAll<HTMLInputElement>('fieldset input');
  fill(inputs()[2], ' ');
  click(dialogButton('customers.save'));
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('customers.infoRequired'),
  );
  expect(api.updateCustomerApi).not.toHaveBeenCalled();
  fill(inputs()[2], ' 001-55 ');
  selectType('organization');
  click(dialogButton('customers.addContact'));
  await nextTick();
  click(dialogButton('customers.addContact'));
  await nextTick();
  expect(dialogButton('customers.addContact')?.disabled).toBe(true);
  click(dialogButton('customers.save'));
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('单位已存在'),
  );
  expect(api.updateCustomerApi).toHaveBeenCalledWith(customer.id, {
    customer_type: 'organization',
    contacts: [{ ...customer.contacts[0], contact_info: '001-55' }],
  });
  expect(inputs()[2]?.value.trim()).toBe('001-55');
});
it('删除时已重新启用，刷新列表并查看最新详情', async () => {
  api.getCustomersApi.mockResolvedValueOnce({
    ...page,
    items: [{ ...customer, status: 'disabled' }],
  });
  api.deleteCustomerApi.mockRejectedValueOnce({
    response: { data: { code: 40_903 } },
  });
  await mount();
  await vi.waitFor(() => expect(button('customers.delete')).toBeDefined());
  click(button('customers.delete'));
  await vi.waitFor(() =>
    expect(dialogButton('customers.delete')).toBeDefined(),
  );
  click(dialogButton('customers.delete'));
  await vi.waitFor(() => expect(dialogButton('customers.close')).toBeDefined());
  expect(api.getCustomersApi).toHaveBeenCalledTimes(2);
  expect(api.getCustomerApi).toHaveBeenCalledWith(
    customer.id,
    expect.any(AbortSignal),
  );
});
it('列表为空时显示空状态', async () => {
  api.getCustomersApi.mockResolvedValueOnce({
    items: [],
    total: 0,
    total_pages: 0,
  });
  await mount();
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('customers.empty'),
  );
});

it('列表加载失败后可以重试', async () => {
  api.getCustomersApi.mockRejectedValueOnce(new Error('offline'));
  await mount();
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('customers.failed'),
  );
  click(button('customers.retry'));
  await vi.waitFor(() => expect(button('customers.view')).toBeDefined());
});

it.each(['enabled', 'disabled'] as const)(
  '确认后才切换状态 %s',
  async (status) => {
    api.getCustomersApi.mockResolvedValueOnce({
      ...page,
      items: [{ ...customer, status }],
    });
    await mount();
    const toggle = () =>
      document.querySelector<HTMLButtonElement>('[role=switch]');
    await vi.waitFor(() => expect(toggle()).toBeTruthy());
    click(toggle());
    const action =
      status === 'enabled' ? 'customers.disable' : 'customers.enable';
    await vi.waitFor(() => expect(dialogButton(action)).toBeDefined());
    expect(api.setCustomerStatusApi).not.toHaveBeenCalled();
    click(dialogButton(action));
    await vi.waitFor(() =>
      expect(api.setCustomerStatusApi).toHaveBeenCalledWith(
        customer.id,
        status === 'enabled' ? 'disabled' : 'enabled',
      ),
    );
  },
);

function selectType(type: string) {
  const label = [
    ...document.querySelectorAll<HTMLElement>('[role=dialog] label'),
  ].find((el) => el.textContent?.trim() === `customers.${type}`);
  click(label?.querySelector<HTMLInputElement>('input'));
}
it('新建个人客户允许同名，类型必选，省略空联系人行', async () => {
  await mount();
  await vi.waitFor(() => expect(button('customers.create')).toBeDefined());
  click(button('customers.create'));
  const input = () =>
    document.querySelector<HTMLInputElement>(
      '[role=dialog] input[placeholder="customers.nameHint"]',
    );
  await vi.waitFor(() => expect(input()).toBeTruthy());
  fill(input(), ' 客户甲 ');
  click(dialogButton('customers.save'));
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('ui.formRules.selectRequired'),
  );
  expect(api.createCustomerApi).not.toHaveBeenCalled();
  selectType('individual');
  click(dialogButton('customers.addContact'));
  await nextTick();
  click(dialogButton('customers.save'));
  await vi.waitFor(() =>
    expect(api.createCustomerApi).toHaveBeenCalledWith({
      name: '客户甲',
      customer_type: 'individual',
      contacts: [],
    }),
  );
});
it('编辑时目标被删除，停止提交并刷新', async () => {
  api.updateCustomerApi.mockRejectedValueOnce({
    response: { data: { code: 40_402 } },
  });
  await editCustomer();
  click(dialogButton('customers.remove'));
  click(dialogButton('customers.save'));
  await vi.waitFor(() =>
    expect(dialogButton('customers.save')?.disabled).toBe(true),
  );
  expect(api.getCustomersApi).toHaveBeenCalledTimes(2);
});
it('按客户编码查询并刷新保留条件', async () => {
  await mount();
  await vi.waitFor(() => expect(button('customers.search')).toBeDefined());
  fill(
    document.querySelector<HTMLInputElement>(
      'input[placeholder="customers.placeholder"]',
    ),
    ' CU0001 ',
  );
  click(button('customers.search'));
  await vi.waitFor(() => expect(api.getCustomersApi).toHaveBeenCalledTimes(2));
  click(document.querySelector<HTMLElement>('.vxe-table-icon-repeat'));
  await vi.waitFor(() => expect(api.getCustomersApi).toHaveBeenCalledTimes(3));
  expect(api.getCustomersApi).toHaveBeenLastCalledWith(
    { keyword: 'CU0001', page: 1, page_size: 20 },
    expect.any(AbortSignal),
  );
});
