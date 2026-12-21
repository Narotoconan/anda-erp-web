import type { Component } from 'vue';

import type { Supplier } from '#/api';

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

import Suppliers from './index.vue';
import {
  contactError,
  detectPlatformFromUrl,
  formatShopHost,
  supplierChanges,
  validShop,
} from './model';

const api = vi.hoisted(() => ({
  getSuppliersApi: vi.fn(),
  getSupplierRatingApi: vi.fn(),
  getSupplierReviewsApi: vi.fn(),
  getPurchaseOrderApi: vi.fn(),
  getSupplierApi: vi.fn(),
  createSupplierApi: vi.fn(),
  updateSupplierApi: vi.fn(),
  setSupplierStatusApi: vi.fn(),
  deleteSupplierApi: vi.fn(),
}));
const store = vi.hoisted(() => ({
  userRoles: ['super_admin'],
  userInfo: { userId: 'self' },
}));
vi.mock('#/api', () => api);
// 避免在 Node 测试中加载未使用的日期选择器及其浏览器专用依赖。
vi.mock('antdv-next', async () => {
  const { default: Tabs } = await import('antdv-next/dist/tabs/index');
  const { default: Select } = await import('antdv-next/dist/select/index');
  const { default: Checkbox } = await import('antdv-next/dist/checkbox/index');
  const { default: Pagination } =
    await import('antdv-next/dist/pagination/index');
  const { default: Input } = await import('antdv-next/dist/input/index');
  const { default: Alert } = await import('antdv-next/dist/alert/index');
  const { default: Button } = await import('antdv-next/dist/button/index');
  const { default: ConfigProvider } =
    await import('antdv-next/dist/config-provider/index');
  const { default: Dropdown } = await import('antdv-next/dist/dropdown/index');
  const { default: Popover } = await import('antdv-next/dist/popover/index');
  const { default: Switch } = await import('antdv-next/dist/switch/index');
  const { default: Modal } = await import('antdv-next/dist/modal/index');
  const { default: Tooltip } = await import('antdv-next/dist/tooltip/index');
  const { default: Tag } = await import('antdv-next/dist/tag/index');
  const { default: theme } = await import('antdv-next/dist/theme/index');
  const { default: Descriptions, ...descriptions } =
    await import('antdv-next/dist/descriptions/index');
  return {
    ...descriptions,
    Tabs,
    Select,
    Checkbox,
    Pagination,
    Input,
    Alert,
    Button,
    ConfigProvider,
    Descriptions,
    Dropdown,
    Modal,
    Popover,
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

const supplier = {
  id: 'target',
  created_at: '2026-01-01 00:00:00',
  updated_at: '2026-01-01 00:00:00',
  name: '供应商甲',
  code: 'S00001',
  source: 'online_shop',
  purchase_platform: '1688',
  shop_url: 'https://example.org',
  status: 'enabled',
  contacts: [{ name: '小王', contact_info: '001-23' }],
} satisfies Supplier;
const page = { items: [supplier], total: 1, total_pages: 1 };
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
  api.getSuppliersApi.mockResolvedValue(page);
  api.getSupplierApi.mockResolvedValue({
    ...supplier,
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

async function mount(component: Component = Suppliers) {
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

it('修改店铺和切换来源仅提交需要变化的字段', () => {
  expect(
    supplierChanges(supplier, {
      ...supplier,
      shop_url: ' https://example.org/shop ',
    }),
  ).toEqual({ shop_url: 'https://example.org/shop' });
  expect(supplierChanges(supplier, { ...supplier, source: 'other' })).toEqual({
    source: 'other',
  });
  expect(supplierChanges({ ...supplier, source: 'other' }, supplier)).toEqual({
    source: 'online_shop',
    purchase_platform: '1688',
    shop_url: 'https://example.org',
  });
  expect(supplierChanges(supplier, { ...supplier, contacts: [] })).toEqual({
    contacts: [],
  });
  expect(
    supplierChanges(supplier, {
      ...supplier,
      contacts: [{ name: ' 王 ', contact_info: ' 001 ' }],
    }),
  ).toEqual({ contacts: [{ name: '王', contact_info: '001' }] });
});

it('校验平台链接、域名识别和联系人长度', () => {
  for (const url of [
    'https://',
    'javascript:alert(1)',
    'ftp://site',
    'https:///bad',
    `https://example.org/${'a'.repeat(2048)}`,
  ])
    expect(validShop(url)).toBe(false);
  expect(validShop(' https://example.org/a ')).toBe(true);
  expect(detectPlatformFromUrl('https://detail.1688.com/offer/1.html')).toBe(
    '1688',
  );
  expect(detectPlatformFromUrl('https://mall.jd.com/index-1.html')).toBe(
    '京东',
  );
  expect(detectPlatformFromUrl('https://shop.taobao.com/a')).toBe('淘宝');
  expect(detectPlatformFromUrl('https://brand.tmall.com/a')).toBe('天猫');
  expect(detectPlatformFromUrl('https://mobile.yangkeduo.com/a')).toBe(
    '拼多多',
  );
  expect(detectPlatformFromUrl('https://example.org')).toBeUndefined();
  expect(formatShopHost('https://shop.1688.com/')).toBe('shop.1688.com');
  expect(formatShopHost('https://shop.1688.com/page/list')).toBe(
    'shop.1688.com/page/list',
  );
  expect(contactError({ name: '王', contact_info: '1'.repeat(100) })).toEqual({
    name: '',
    contact_info: '',
  });
  expect(
    contactError({ name: ' ', contact_info: '1'.repeat(101) }).contact_info,
  ).toBeTruthy();
  expect(
    contactError({ name: '张'.repeat(11), contact_info: ' ' }).name,
  ).toBeTruthy();
});

it('普通用户只读，打开详情才加载评分，点击评分卡按需查询评价明细', async () => {
  store.userRoles = ['user'];
  api.getSupplierRatingApi.mockResolvedValue({
    rating: 4.5,
    rating_count: 2,
    five_star_count: 1,
    four_star_count: 1,
    three_star_count: 0,
    two_star_count: 0,
    one_star_count: 0,
  });
  api.getSupplierReviewsApi.mockResolvedValue({ items: [], total: 0 });
  await mount();
  await vi.waitFor(() => expect(button('查看详情')).toBeDefined());
  expect(button('编辑')).toBeUndefined();
  expect(button('新建供应商')).toBeUndefined();
  expect(document.querySelector('[role=switch]')).toBeNull();
  expect(api.getSupplierRatingApi).not.toHaveBeenCalled();

  // 列表不展示独立采购平台列，线上店铺本身为可跳转链接
  const headers = [...document.querySelectorAll('.vxe-header--column')].map(
    (el) => el.textContent?.trim(),
  );
  expect(headers).not.toContain('采购平台');
  const shopLink = document.querySelector<HTMLAnchorElement>(
    'a[href="https://example.org"]',
  );
  expect(shopLink?.textContent?.trim()).toBe('线上店铺');

  click(button('查看详情'));
  const ratingCard = () =>
    document.querySelector<HTMLButtonElement>(
      '[role=dialog] button[aria-label*="总体评分"]',
    );
  await vi.waitFor(() => expect(ratingCard()).toBeTruthy());
  expect(ratingCard()?.textContent).toContain('4.5');
  expect(ratingCard()?.textContent).toContain('2 条采购评价');
  expect(api.getSupplierReviewsApi).not.toHaveBeenCalled();

  // 仅保留「基本资料」和「评价明细」两个页签
  const tabLabels = [
    ...document.querySelectorAll<HTMLElement>('[role=dialog] .ant-tabs-tab'),
  ].map((el) => el.textContent?.trim());
  expect(tabLabels).toEqual(['基本资料', '评价明细（2）']);

  click(ratingCard());
  await vi.waitFor(() =>
    expect(api.getSupplierReviewsApi).toHaveBeenCalledWith(
      'target',
      { page: 1, page_size: 5 },
      expect.any(AbortSignal),
    ),
  );
  expect(api.getSupplierRatingApi).toHaveBeenCalledTimes(1);
});

it('列表超过 3 位联系人时通过就地弹层查看全部，不触发详情请求', async () => {
  const fiveContacts = [
    { name: '张经理', contact_info: '13800138001' },
    { name: '李会计', contact_info: '13800138002' },
    { name: '王厂长', contact_info: '13800138003' },
    { name: '赵物流', contact_info: '13800138004' },
    { name: '陈售后', contact_info: '13800138005' },
  ];
  api.getSuppliersApi.mockResolvedValueOnce({
    ...page,
    items: [{ ...supplier, contacts: fiveContacts }],
  });
  await mount();
  const moreButton = () =>
    document.querySelector<HTMLButtonElement>(
      'button[aria-label="查看全部 5 位联系人"]',
    );
  await vi.waitFor(() => expect(moreButton()).toBeTruthy());
  click(moreButton());
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('13800138005'),
  );
  expect(api.getSupplierApi).not.toHaveBeenCalled();
});

async function editSupplier() {
  await mount();
  await vi.waitFor(() => expect(button('编辑')).toBeDefined());
  click(button('编辑'));
  await vi.waitFor(() => expect(dialogButton('移除')).toBeDefined());
}

it('联系人不完整阻止保存，五人封顶', async () => {
  await editSupplier();
  for (let i = 0; i < 4; i++) {
    click(dialogButton('添加联系人'));
    await nextTick();
  }
  expect(dialogButton('添加联系人')?.disabled).toBe(true);
  click(dialogButton('保存供应商'));
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('请输入 1–100 个字符'),
  );
  expect(api.updateSupplierApi).not.toHaveBeenCalled();
});

it('保留重名时的输入，删除最后一位隐藏列头并提交空数组', async () => {
  api.updateSupplierApi.mockRejectedValueOnce({
    response: { data: { code: 40_902, message: '供应商名称已存在' } },
  });
  await editSupplier();
  click(dialogButton('移除'));
  await nextTick();
  expect(document.body.textContent).toContain(
    '暂未添加联系人，点击添加第 1 位',
  );
  expect(document.querySelectorAll('[role=dialog] fieldset')).toHaveLength(0);

  const name = document.querySelector<HTMLInputElement>('input.supplier-name');
  fill(name, '供应商乙');
  click(dialogButton('保存供应商'));
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('供应商名称已存在'),
  );
  expect(name?.value).toBe('供应商乙');
  expect(api.updateSupplierApi).toHaveBeenCalledWith('target', {
    name: '供应商乙',
    contacts: [],
  });
});

it('编辑线上店铺切离来源时显示容错提示，点击切回可恢复', async () => {
  await editSupplier();
  const directRadio = document.querySelector<HTMLButtonElement>(
    '[role=dialog] [role=radio]:first-child',
  );
  click(directRadio);
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain(
      '保存后将清空原采购平台和店铺链接，保存前切回可恢复。',
    ),
  );
  click(dialogButton('切回线上店铺'));
  await vi.waitFor(() =>
    expect(document.body.textContent).not.toContain(
      '保存后将清空原采购平台和店铺链接，保存前切回可恢复。',
    ),
  );
});

it('新建默认选中区域代理，切线上店铺可快捷选平台或根据链接自动识别', async () => {
  await mount();
  await vi.waitFor(() => expect(button('新建供应商')).toBeDefined());
  click(button('新建供应商'));
  await vi.waitFor(() =>
    expect(
      document.querySelector('[role=dialog] [role=radiogroup]'),
    ).toBeTruthy(),
  );
  const radios = [
    ...document.querySelectorAll<HTMLButtonElement>(
      '[role=dialog] [role=radio]',
    ),
  ];
  const regional = radios.find((el) => el.textContent?.includes('区域代理'));
  expect(regional?.getAttribute('aria-checked')).toBe('true');
  click(radios.find((el) => el.textContent?.includes('线上店铺')));
  await vi.waitFor(() =>
    expect(
      document.querySelector<HTMLInputElement>('input[placeholder="https://"]'),
    ).toBeTruthy(),
  );
  fill(
    document.querySelector<HTMLInputElement>('input[placeholder="https://"]'),
    'https://mall.jd.com/index-1000.html',
  );
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('已根据链接自动填入「京东」'),
  );
  click(dialogButton('1688'));
  await vi.waitFor(() =>
    expect(
      document.querySelector<HTMLInputElement>('input[placeholder="如 1688"]')
        ?.value,
    ).toBe('1688'),
  );
});

it('删除时已重新启用，刷新列表并查看最新详情', async () => {
  api.getSuppliersApi.mockResolvedValueOnce({
    ...page,
    items: [{ ...supplier, status: 'disabled' }],
  });
  api.deleteSupplierApi.mockRejectedValueOnce({
    response: { data: { code: 40_903 } },
  });
  await mount();
  await vi.waitFor(() => expect(button('删除')).toBeDefined());
  click(button('删除'));
  await vi.waitFor(() => expect(dialogButton('删除')).toBeDefined());
  const deleteDialog =
    document.querySelector('[role=dialog]')?.textContent ?? '';
  expect(deleteDialog).toContain('删除供应商？');
  expect(deleteDialog).toContain('删除后无法恢复');
  expect(deleteDialog.indexOf('删除后无法恢复')).toBeLessThan(
    deleteDialog.indexOf(supplier.code),
  );
  expect(deleteDialog).not.toContain('已停用');
  click(dialogButton('删除'));
  await vi.waitFor(() => expect(dialogButton('关闭')).toBeDefined());
  expect(api.getSuppliersApi).toHaveBeenCalledTimes(2);
  expect(api.getSupplierApi).toHaveBeenCalledWith(
    supplier.id,
    expect.any(AbortSignal),
  );
});

it('列表为空时显示空状态', async () => {
  api.getSuppliersApi.mockResolvedValueOnce({
    items: [],
    total: 0,
    total_pages: 0,
  });
  await mount();
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('暂无供应商'),
  );
});

it('列表加载失败后可以重试', async () => {
  api.getSuppliersApi.mockRejectedValueOnce(new Error('offline'));
  await mount();
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('供应商列表加载失败'),
  );
  click(button('重试'));
  await vi.waitFor(() => expect(button('查看详情')).toBeDefined());
});

it.each(['enabled', 'disabled'] as const)(
  '确认后才切换状态 %s',
  async (status) => {
    api.getSuppliersApi.mockResolvedValueOnce({
      ...page,
      items: [{ ...supplier, status }],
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
        ? '新增业务将无法选择此供应商'
        : '新增业务将可再次选择此供应商';
    expect(summary).toContain(`${action}供应商？`);
    expect(summary).toContain(supplier.name);
    expect(summary).toContain(supplier.code);
    expect(summary).toContain(expectedHeadline);
    expect(summary.indexOf(expectedHeadline)).toBeLessThan(
      summary.indexOf(supplier.code),
    );
    expect(summary).not.toContain('已启用');
    expect(summary).not.toContain('已停用');
    expect(api.setSupplierStatusApi).not.toHaveBeenCalled();
    click(dialogButton(action));
    await vi.waitFor(() =>
      expect(api.setSupplierStatusApi).toHaveBeenCalledWith(
        supplier.id,
        status === 'enabled' ? 'disabled' : 'enabled',
      ),
    );
  },
);

it('五位联系人移除一位后可以撤销', async () => {
  await editSupplier();
  for (let i = 0; i < 4; i++) {
    click(dialogButton('添加联系人'));
    await nextTick();
  }
  click(dialogButton('移除'));
  await nextTick();
  expect(document.body.textContent).toContain('已移除「小王」');
  click(dialogButton('撤销移除'));
  await nextTick();
  expect(document.querySelectorAll('fieldset')).toHaveLength(5);
  expect(
    document.querySelector<HTMLInputElement>('fieldset input')?.value,
  ).toBe('小王');
});

it('无评价供应商详情展示暂无评分且只含基本资料与评价明细页签', async () => {
  store.userRoles = ['user'];
  api.getSupplierRatingApi.mockResolvedValue({ rating_count: 0 });
  await mount();
  await vi.waitFor(() => expect(button('查看详情')).toBeDefined());
  click(button('查看详情'));
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('暂无评分'),
  );
  const tabLabels = [
    ...document.querySelectorAll<HTMLElement>('[role=dialog] .ant-tabs-tab'),
  ].map((el) => el.textContent?.trim());
  expect(tabLabels).toEqual(['基本资料', '评价明细']);
  expect(document.body.textContent).toContain('打开店铺');
});

it('名称和联系人共用关键词，刷新保留已提交的筛选', async () => {
  await mount();
  await vi.waitFor(() => expect(api.getSuppliersApi).toHaveBeenCalledTimes(1));
  fill(
    document.querySelector<HTMLInputElement>('.erp-search-card input'),
    ' 001-23 ',
  );
  click(button('查询'));
  await vi.waitFor(() => expect(api.getSuppliersApi).toHaveBeenCalledTimes(2));
  click(document.querySelector<HTMLElement>('.vxe-table-icon-repeat'));
  await vi.waitFor(() => expect(api.getSuppliersApi).toHaveBeenCalledTimes(3));
  expect(api.getSuppliersApi).toHaveBeenLastCalledWith(
    { keyword: '001-23', page: 1, page_size: 20 },
    expect.any(AbortSignal),
  );
});

it('保留线上店铺时校验链接，只提交变更字段', async () => {
  await editSupplier();
  const url = document.querySelector<HTMLInputElement>(
    'input[placeholder="https://"]',
  );
  fill(url, 'file:///tmp');
  click(dialogButton('保存供应商'));
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain(
      '请输入完整的 HTTP 或 HTTPS 链接',
    ),
  );
  expect(api.updateSupplierApi).not.toHaveBeenCalled();
  fill(url, ' https://example.org/shop ');
  await nextTick();
  click(dialogButton('保存供应商'));
  click(dialogButton('保存供应商'));
  await vi.waitFor(() =>
    expect(api.updateSupplierApi).toHaveBeenCalledWith('target', {
      shop_url: 'https://example.org/shop',
    }),
  );
  expect(api.updateSupplierApi).toHaveBeenCalledTimes(1);
});
