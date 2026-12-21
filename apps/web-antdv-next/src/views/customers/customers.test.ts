import type { Component } from 'vue';

import type { Customer } from '#/api';

import { createApp, nextTick } from 'vue';
import { createMemoryHistory, createRouter, RouterView } from 'vue-router';

import { setupI18n } from '@vben/locales';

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
  const { default: Tooltip } = await import('antdv-next/dist/tooltip/index');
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
    Tooltip,
    theme,
    message: { success: vi.fn(), info: vi.fn() },
  };
});
vi.mock('@vben/stores', async (original) => ({
  ...(await original<typeof import('@vben/stores')>()),
  useAccessStore: () => ({ accessToken: 'test' }),
  useUserStore: () => store,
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
  await setupI18n(createApp({}), {
    initialLocale: 'zh-CN',
    defaultLocale: 'zh-CN',
  });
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
    (el) => el.textContent?.replaceAll(/\s/g, '') === text,
  );
}

function dialogButton(text: string) {
  return [
    ...document.querySelectorAll<HTMLButtonElement>('[role=dialog] button'),
  ].find((el) => el.textContent?.replaceAll(/\s/g, '') === text);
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
  expect(contactError({ name: '张' })?.message).toBe(
    '联系人姓名须为 2–10 个字符',
  );
  expect(contactError({ description: 'a'.repeat(11) })?.message).toBe(
    '描述最多 10 个字符',
  );
  expect(contactError({ contact_info: '0'.repeat(16) })?.message).toBe(
    '联系方式最多 15 个字符',
  );
});
it('普通用户查看完整联系人，无写入入口', async () => {
  store.userRoles = ['user'];
  await mount();
  await vi.waitFor(() => expect(button('查看详情')).toBeDefined());
  expect(button('编辑')).toBeUndefined();
  expect(button('新建客户')).toBeUndefined();
  expect(
    document.querySelector('.vxe-table--main-wrapper tbody')?.textContent,
  ).toContain('个人');
  expect(document.querySelector('[role=switch]')).toBeNull();
  click(button('查看详情'));
  await vi.waitFor(() =>
    expect(document.querySelector('[role=dialog]')?.textContent).toContain(
      '001-23',
    ),
  );
});
async function editCustomer() {
  await mount();
  await vi.waitFor(() => expect(button('编辑')).toBeDefined());
  click(button('编辑'));
  await vi.waitFor(() => expect(dialogButton('移除')).toBeDefined());
}
it('撤销移除恢复原顺序和未保存的联系方式', async () => {
  await editCustomer();
  const inputs = () =>
    document.querySelectorAll<HTMLInputElement>('fieldset input');
  fill(inputs()[2], '000-555');
  click(dialogButton('添加联系人'));
  await nextTick();
  fill(inputs()[5], '000-666');
  click(dialogButton('移除'));
  await nextTick();
  expect(inputs()[2]?.value).toBe('000-666');
  click(dialogButton('撤销移除'));
  await nextTick();
  expect(inputs()[2]?.value).toBe('000-555');
  expect(inputs()[5]?.value).toBe('000-666');
  expect(dialogButton('撤销移除')).toBeUndefined();
});
it('重复提交同时提示客户名称和联系人错误，修正联系方式不清除名称错误', async () => {
  await mount();
  click(button('新建客户'));
  await vi.waitFor(() => expect(dialogButton('添加联系人')).toBeDefined());
  click(dialogButton('添加联系人'));
  await nextTick();
  const fields = document.querySelectorAll<HTMLInputElement>('fieldset input');
  fill(fields[0], '小王');
  for (let i = 0; i < 2; i++) {
    click(dialogButton('保存客户'));
    await nextTick();
    await vi.waitFor(() => {
      expect(fields[2]?.getAttribute('aria-invalid')).toBe('true');
      expect(
        document.querySelector('[data-slot="form-message"]')?.textContent,
      ).toContain('请输入 2–50 个字符');
    });
  }
  fill(fields[2], '001-25');
  await vi.waitFor(() => {
    expect(fields[2]?.getAttribute('aria-invalid')).toBe('false');
    expect(document.body.textContent).not.toContain('请补充联系方式');
    expect(
      document.querySelector('[data-slot="form-message"]')?.textContent,
    ).toContain('请输入 2–50 个字符');
  });
  expect(api.createCustomerApi).not.toHaveBeenCalled();
});

it('删除最后一位联系人提交空数组', async () => {
  await editCustomer();
  click(dialogButton('移除'));
  click(dialogButton('保存客户'));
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
  click(dialogButton('保存客户'));
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('请补充联系方式'),
  );
  expect(api.updateCustomerApi).not.toHaveBeenCalled();
  fill(inputs()[2], ' 001-55 ');
  selectType('organization');
  await vi.waitFor(() =>
    expect(
      document.querySelector(
        '.customer-type-picker .ant-radio-button-wrapper-checked',
      )?.textContent,
    ).toContain('单位'),
  );
  click(dialogButton('添加联系人'));
  await nextTick();
  click(dialogButton('添加联系人'));
  await nextTick();
  expect(dialogButton('添加联系人')?.disabled).toBe(true);
  click(dialogButton('保存客户'));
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
  await vi.waitFor(() => expect(button('删除')).toBeDefined());
  click(button('删除'));
  await vi.waitFor(() => expect(dialogButton('删除')).toBeDefined());
  const deleteDialog =
    document.querySelector('[role=dialog]')?.textContent ?? '';
  expect(deleteDialog).toContain('删除客户？');
  expect(deleteDialog).toContain('删除后无法恢复');
  expect(deleteDialog.indexOf('删除后无法恢复')).toBeLessThan(
    deleteDialog.indexOf(customer.code),
  );
  expect(deleteDialog).not.toContain('已停用');
  click(dialogButton('删除'));
  await vi.waitFor(() => expect(dialogButton('关闭')).toBeDefined());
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
    expect(document.body.textContent).toContain('暂无客户'),
  );
});

it('列表加载失败后可以重试', async () => {
  api.getCustomersApi.mockRejectedValueOnce(new Error('offline'));
  await mount();
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('客户列表加载失败'),
  );
  click(button('重试'));
  await vi.waitFor(() => expect(button('查看详情')).toBeDefined());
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
    const action = status === 'enabled' ? '停用' : '启用';
    await vi.waitFor(() => expect(dialogButton(action)).toBeDefined());
    const summary = document.querySelector('[role=dialog]')?.textContent ?? '';
    const expectedHeadline =
      status === 'enabled'
        ? '新增业务将无法选择此客户'
        : '新增业务将可再次选择此客户';
    expect(summary).toContain(`${action}客户？`);
    expect(summary).toContain(customer.name);
    expect(summary).toContain(customer.code);
    expect(summary).toContain(expectedHeadline);
    expect(summary.indexOf(expectedHeadline)).toBeLessThan(
      summary.indexOf(customer.code),
    );
    expect(summary).not.toContain('已启用');
    expect(summary).not.toContain('已停用');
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
  ].find(
    (el) =>
      el.textContent?.trim() === (type === 'organization' ? '单位' : '个人'),
  );
  click(label?.querySelector<HTMLInputElement>('input'));
}
it('新建客户默认选中单位，填写名称后可直接保存', async () => {
  await mount();
  click(button('新建客户'));
  await vi.waitFor(() =>
    expect(
      document
        .querySelector('[role=dialog] input[type="radio"]:checked')
        ?.closest('label')
        ?.textContent?.trim(),
    ).toBe('单位'),
  );
  fill(
    document.querySelector<HTMLInputElement>(
      '[role=dialog] input[placeholder="请输入 2–50 个字符"]',
    ),
    '单位甲',
  );
  click(dialogButton('保存客户'));
  await vi.waitFor(() =>
    expect(api.createCustomerApi).toHaveBeenCalledWith({
      name: '单位甲',
      customer_type: 'organization',
      contacts: [],
    }),
  );
});

it('新建时可切换到个人，允许同名并省略空联系人行', async () => {
  await mount();
  await vi.waitFor(() => expect(button('新建客户')).toBeDefined());
  click(button('新建客户'));
  const input = () =>
    document.querySelector<HTMLInputElement>(
      '[role=dialog] input[placeholder="请输入 2–50 个字符"]',
    );
  await vi.waitFor(() => expect(input()).toBeTruthy());
  fill(input(), ' 客户甲 ');
  selectType('individual');
  click(dialogButton('添加联系人'));
  await nextTick();
  click(dialogButton('保存客户'));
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
  click(dialogButton('移除'));
  click(dialogButton('保存客户'));
  await vi.waitFor(() => expect(dialogButton('保存客户')?.disabled).toBe(true));
  expect(api.getCustomersApi).toHaveBeenCalledTimes(2);
});
it('按客户编码查询并刷新保留条件', async () => {
  await mount();
  await vi.waitFor(() => expect(button('查询')).toBeDefined());
  fill(
    document.querySelector<HTMLInputElement>(
      'input[placeholder="搜索客户名称或编码"]',
    ),
    ' CU0001 ',
  );
  click(button('查询'));
  await vi.waitFor(() => expect(api.getCustomersApi).toHaveBeenCalledTimes(2));
  click(document.querySelector<HTMLElement>('.vxe-table-icon-repeat'));
  await vi.waitFor(() => expect(api.getCustomersApi).toHaveBeenCalledTimes(3));
  expect(api.getCustomersApi).toHaveBeenLastCalledWith(
    { keyword: 'CU0001', page: 1, page_size: 20 },
    expect.any(AbortSignal),
  );
});

it('单位客户横排展示三位联系人，保留原文并处理缺失字段', async () => {
  api.getCustomersApi.mockResolvedValueOnce({
    ...page,
    items: [
      {
        ...customer,
        customer_type: 'organization',
        contacts: [
          ...customer.contacts,
          { description: '收货' },
          { contact_info: '001 02-3' },
        ],
      },
    ],
  });
  await mount();
  const entries = () =>
    document.querySelectorAll(
      '.vxe-table--main-wrapper [aria-label="联系人"] > li',
    );
  await vi.waitFor(() => expect(entries()).toHaveLength(3));
  expect(
    document.querySelector('.vxe-table--main-wrapper tbody')?.textContent,
  ).toContain('单位');
  const [first, second, third] = entries();
  expect(first?.textContent).toContain('小王');
  expect(first?.textContent).toContain('采购');
  expect(first?.textContent).toContain('001-23');
  expect(second?.textContent).toContain('收货');
  expect(second?.textContent).toContain('—');
  expect(third?.textContent).not.toContain('未填姓名');
  expect(third?.textContent).toContain('—');
  expect(third?.textContent).toContain('001 02-3');
  expect(third?.querySelector('[tabindex="0"]')).toBeTruthy();
});
it('没有联系人时显示占位符', async () => {
  api.getCustomersApi.mockResolvedValueOnce({
    ...page,
    items: [{ ...customer, contacts: [] }],
  });
  await mount();
  await vi.waitFor(() =>
    expect(
      document.querySelector('.vxe-table--main-wrapper tbody')?.textContent,
    ).toContain('—'),
  );
});
