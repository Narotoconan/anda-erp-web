import type { Component } from 'vue';

import type { Brand } from '#/api';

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

import Brands from './index.vue';
import { brandChanges } from './model';

const api = vi.hoisted(() => ({
  getBrandsApi: vi.fn(),
  getBrandApi: vi.fn(),
  createBrandApi: vi.fn(),
  updateBrandApi: vi.fn(),
  setBrandStatusApi: vi.fn(),
  deleteBrandApi: vi.fn(),
}));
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
vi.mock('@vben/stores', async (original) => ({
  ...(await original<typeof import('@vben/stores')>()),
  useAccessStore: () => ({ accessToken: 'test' }),
  useUserStore: () => store,
}));

vi.mock('@vben/locales', async (original) => ({
  ...(await original<typeof import('@vben/locales')>()),
  $t: (key: string) => key,
}));

const brand: Brand = {
  id: 'target',
  name: '淮海',
  code: 'B00001',
  company_name: '原企业',
  remark: '保留',
  status: 'enabled',

  created_at: '2026-01-01 10:00:00',
  updated_at: '2026-01-01 10:00:00',
};
const page = { items: [brand], total: 1, total_pages: 1 };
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
  api.getBrandsApi.mockResolvedValue(page);
  api.getBrandApi.mockResolvedValue(brand);
});

afterEach(() => {
  vi.restoreAllMocks();
  app?.unmount();
  app = undefined;
  document.body.replaceChildren();
});

async function mount(component: Component = Brands) {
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

it('清空选填项只提交变更字段', () => {
  expect(brandChanges(brand, { ...brand, company_name: '  ' })).toEqual({
    company_name: null,
  });
  expect(brandChanges(brand, { ...brand, name: ' 淮海 ', remark: '' })).toEqual(
    { remark: null },
  );
});
it('新建品牌重复保存时保留必填提示，修正后清除', async () => {
  await mount();
  click(button('新建品牌'));
  await vi.waitFor(() => expect(dialogButton('保存品牌')).toBeDefined());
  const message = () =>
    document.querySelector('[role=dialog] [data-slot="form-message"]');
  for (let i = 0; i < 2; i++) {
    click(dialogButton('保存品牌'));
    await nextTick();
    await vi.waitFor(() =>
      expect(message()?.textContent).toContain('请输入 2–50 个字符'),
    );
  }
  fill(document.querySelector<HTMLInputElement>('[role=dialog] input'), '淮海');
  await vi.waitFor(() => expect(message()).toBeNull());
  expect(api.createBrandApi).not.toHaveBeenCalled();
});
it('普通用户只能查看详情', async () => {
  store.userRoles = ['user'];
  await mount();
  await vi.waitFor(() => expect(button('查看详情')).toBeDefined());
  expect(button('新建品牌')).toBeUndefined();
  expect(button('编辑')).toBeUndefined();
  expect(document.querySelector('[role=switch]')).toBeNull();
  click(button('查看详情'));
  await vi.waitFor(() =>
    expect(document.querySelector('[role=dialog]')?.textContent).toContain(
      '保留',
    ),
  );
});
it.each(['品牌名称已存在', '品牌企业名称已存在'])(
  '重名时表单展示原提示并保留两个名称 %s',
  async (message) => {
    store.userRoles = ['admin'];
    api.updateBrandApi.mockRejectedValueOnce({
      response: { data: { code: 40_902, message, data: null } },
    });
    await mount();
    await vi.waitFor(() => expect(button('编辑')).toBeDefined());
    expect(button('删除')).toBeUndefined();
    click(button('编辑'));
    const inputs = () =>
      document.querySelectorAll<HTMLInputElement>('[role=dialog] input');
    await vi.waitFor(() => expect(inputs()[1]?.value).toBe('原企业'));
    fill(inputs()[0], ' 新品牌 ');
    fill(inputs()[1], '新企业');
    click(dialogButton('保存品牌'));
    await vi.waitFor(() =>
      expect(
        document.querySelector('[role=dialog] .ant-alert')?.textContent,
      ).toContain(message),
    );
    expect(api.updateBrandApi).toHaveBeenCalledWith(brand.id, {
      name: '新品牌',
      company_name: '新企业',
    });
    expect(inputs()[0]?.value).toBe(' 新品牌 ');
    expect(inputs()[1]?.value).toBe('新企业');
  },
);
it('删除时已重新启用，刷新列表并查看最新详情', async () => {
  api.getBrandsApi.mockResolvedValueOnce({
    ...page,
    items: [{ ...brand, status: 'disabled' }],
  });
  api.deleteBrandApi.mockRejectedValueOnce({
    response: { data: { code: 40_903 } },
  });
  await mount();
  await vi.waitFor(() => expect(button('删除')).toBeDefined());
  click(button('删除'));
  await vi.waitFor(() => expect(dialogButton('删除')).toBeDefined());
  const deleteDialog =
    document.querySelector('[role=dialog]')?.textContent ?? '';
  expect(deleteDialog).toContain('删除品牌？');
  expect(deleteDialog).toContain('删除后无法恢复');
  expect(deleteDialog.indexOf('删除后无法恢复')).toBeLessThan(
    deleteDialog.indexOf(brand.code),
  );
  expect(deleteDialog).not.toContain('已停用');
  click(dialogButton('删除'));
  await vi.waitFor(() => expect(dialogButton('关闭')).toBeDefined());
  expect(api.getBrandsApi).toHaveBeenCalledTimes(2);
  expect(api.getBrandApi).toHaveBeenCalledWith(
    brand.id,
    expect.any(AbortSignal),
  );
});
it('列表为空时显示空状态', async () => {
  api.getBrandsApi.mockResolvedValueOnce({
    items: [],
    total: 0,
    total_pages: 0,
  });
  await mount();
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('暂无品牌'),
  );
});

it('列表加载失败后可以重试', async () => {
  api.getBrandsApi.mockRejectedValueOnce(new Error('offline'));
  await mount();
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('品牌列表加载失败'),
  );
  click(button('重试'));
  await vi.waitFor(() => expect(button('查看详情')).toBeDefined());
});

it('创建品牌时校验去空白后的名称长度并刷新列表', async () => {
  await mount();
  await vi.waitFor(() => expect(button('新建品牌')).toBeDefined());
  click(button('新建品牌'));
  const input = () =>
    document.querySelector<HTMLInputElement>('[role=dialog] input');
  await vi.waitFor(() => expect(input()).toBeTruthy());
  expect(
    document.querySelector('[role=dialog] .form-group-title')?.textContent,
  ).toContain('品牌资料');
  fill(input(), ' 单 ');
  click(dialogButton('保存品牌'));
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('请输入 2–50 个字符'),
  );
  expect(api.createBrandApi).not.toHaveBeenCalled();
  fill(input(), ' 品牌甲 ');
  click(dialogButton('保存品牌'));
  await vi.waitFor(() =>
    expect(api.createBrandApi).toHaveBeenCalledWith({
      name: '品牌甲',
      company_name: null,
      remark: null,
    }),
  );
  expect(api.getBrandsApi).toHaveBeenCalledTimes(2);
});
it.each(['enabled', 'disabled'] as const)(
  '确认后才切换状态 %s',
  async (status) => {
    api.getBrandsApi.mockResolvedValueOnce({
      ...page,
      items: [{ ...brand, status }],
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
        ? '新增或改选货物品牌时将无法选择该品牌'
        : '货物档案将可重新选择该品牌';
    expect(summary).toContain(`${action}品牌？`);
    expect(summary).toContain(brand.name);
    expect(summary).toContain(brand.code);
    expect(summary).toContain(expectedHeadline);
    expect(summary.indexOf(expectedHeadline)).toBeLessThan(
      summary.indexOf(brand.code),
    );
    expect(summary).not.toContain('已启用');
    expect(summary).not.toContain('已停用');
    expect(api.setBrandStatusApi).not.toHaveBeenCalled();
    click(dialogButton(action));
    await vi.waitFor(() =>
      expect(api.setBrandStatusApi).toHaveBeenCalledWith(
        brand.id,
        status === 'enabled' ? 'disabled' : 'enabled',
      ),
    );
  },
);
it('按企业名称查询，移除首尾空白', async () => {
  await mount();
  await vi.waitFor(() =>
    expect(
      document.querySelector('input[placeholder="品牌名、企业名、编码或备注"]'),
    ).toBeTruthy(),
  );
  fill(
    document.querySelector<HTMLInputElement>(
      'input[placeholder="品牌名、企业名、编码或备注"]',
    ),
    ' 原企业 ',
  );
  click(button('查询'));

  await vi.waitFor(() =>
    expect(api.getBrandsApi).toHaveBeenLastCalledWith(
      { page: 1, page_size: 20, keyword: '原企业' },
      expect.any(AbortSignal),
    ),
  );
});

it('分列展示编码、名称和创建时间，分页不请求额外统计', async () => {
  api.getBrandsApi.mockResolvedValueOnce({
    ...page,
    total: 25,
    total_pages: 2,
  });
  await mount();
  await vi.waitFor(() => expect(button('查看详情')).toBeDefined());
  const headers = [
    ...document.querySelectorAll(
      '.vxe-table--main-wrapper .vxe-header--column',
    ),
  ].map((cell) => cell.textContent?.trim());
  expect(headers).toEqual([
    '品牌编码',
    '品牌名称',
    '品牌企业名称',
    '状态',
    '创建时间',
    '操作',
  ]);
  expect(api.getBrandsApi).toHaveBeenCalledTimes(1);
});

it('工具栏默认隐藏全屏，刷新保留已提交的筛选条件', async () => {
  await mount();
  await vi.waitFor(() => expect(button('查看详情')).toBeDefined());
  fill(
    document.querySelector<HTMLInputElement>(
      'input[placeholder="品牌名、企业名、编码或备注"]',
    ),
    '淮海',
  );
  click(button('查询'));
  await vi.waitFor(() => expect(api.getBrandsApi).toHaveBeenCalledTimes(2));
  const toolbar = document.querySelector('.vxe-toolbar');
  assert.isOk(toolbar, '未找到表格工具栏');
  expect(toolbar.querySelector('.vxe-table-icon-fullscreen')).toBeNull();
  click(toolbar.querySelector<HTMLElement>('.vxe-table-icon-repeat'));
  await vi.waitFor(() => expect(api.getBrandsApi).toHaveBeenCalledTimes(3));
  expect(api.getBrandsApi).toHaveBeenLastCalledWith(
    { keyword: '淮海', page: 1, page_size: 20 },
    expect.any(AbortSignal),
  );
});
