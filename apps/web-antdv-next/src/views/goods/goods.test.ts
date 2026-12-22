import type { Component } from 'vue';

import type {
  Brand,
  GoodsCategory,
  GoodsCategoryOptionNode,
  GoodsCategoryTreeNode,
  GoodsDetail,
  GoodsListItem,
  GoodsPage,
  GoodsSkuItem,
} from '#/api';

import { createApp, nextTick } from 'vue';
import { createMemoryHistory, createRouter, RouterView } from 'vue-router';

import {
  afterEach,
  assert,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { initComponentAdapter } from '#/adapter/component';
import { initSetupVbenForm } from '#/adapter/form';
import { ApiErrorCode } from '#/api/error-codes';

import Goods from './index.vue';
import {
  buildCategorySelectTree,
  cleanGoodsSearchFilters,
  indexCategoryHierarchy,
  indexGoodsNodeNames,
  normalizeCreateGoods,
} from './model';

const api = vi.hoisted(() => ({
  searchGoodsApi: vi.fn(),
  getGoodsApi: vi.fn(),
  getGoodsSkusApi: vi.fn(),
  getGoodsOptionsApi: vi.fn(),
  createGoodsApi: vi.fn(),
  updateGoodsApi: vi.fn(),
  setGoodsStatusApi: vi.fn(),
  deleteGoodsApi: vi.fn(),
  getBrandOptionsApi: vi.fn(),
  getGoodsCategoryOptionsApi: vi.fn(),
  getGoodsCategoriesApi: vi.fn(),
  getGoodsCategoryApi: vi.fn(),
}));

const antdMessage = vi.hoisted(() => ({
  success: vi.fn(),
  info: vi.fn(),
  error: vi.fn(),
}));

const store = vi.hoisted(() => ({
  userRoles: ['super_admin'],
  userInfo: { userId: 'self' },
}));

vi.mock('#/api', () => api);

vi.mock('antdv-next', async () => {
  const { default: Alert } = await import('antdv-next/dist/alert/index');
  const { default: Button } = await import('antdv-next/dist/button/index');
  const { default: ConfigProvider } =
    await import('antdv-next/dist/config-provider/index');
  const { default: Input } = await import('antdv-next/dist/input/index');
  const { default: Modal } = await import('antdv-next/dist/modal/index');
  const { default: Pagination } =
    await import('antdv-next/dist/pagination/index');
  const { default: Select } = await import('antdv-next/dist/select/index');
  const { default: Switch } = await import('antdv-next/dist/switch/index');
  const { default: Tag } = await import('antdv-next/dist/tag/index');
  const { default: Tooltip } = await import('antdv-next/dist/tooltip/index');
  const { default: TreeSelect } =
    await import('antdv-next/dist/tree-select/index');
  const { default: theme } = await import('antdv-next/dist/theme/index');
  return {
    Alert,
    Button,
    ConfigProvider,
    Input,
    Modal,
    Pagination,
    Select,
    Switch,
    Tag,
    Tooltip,
    TreeSelect,
    theme,
    message: antdMessage,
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

const brandOptionsFixture: Pick<Brand, 'id' | 'name'>[] = [
  { id: 'brand-1', name: '金盾' },
  { id: 'brand-2', name: '海湾' },
];

const categoryOptionsFixture: GoodsCategoryOptionNode[] = [
  {
    id: 'cat-root',
    code: 'C00001',
    name: '灭火器材',
    node_type: 'category',
    children: [
      {
        id: 'cat-series',
        code: 'C00001-00001',
        name: '干粉灭火系列',
        node_type: 'category',
        children: [
          {
            id: 'node-extinguisher',
            code: 'C00001-00002',
            name: '手提式干粉灭火器',
            node_type: 'goods',
            children: [],
          },
        ],
      },
      {
        id: 'cat-empty',
        code: 'C00001-00099',
        name: '空分类',
        node_type: 'category',
        children: [],
      },
    ],
  },
];

const fullCategoryTreeFixture: GoodsCategoryTreeNode[] = [
  {
    id: 'cat-root',
    code: 'C00001',
    name: '灭火器材',
    node_type: 'category',
    status: 'enabled',
    children: [
      {
        id: 'cat-series',
        code: 'C00001-00001',
        name: '干粉灭火系列',
        node_type: 'category',
        status: 'enabled',
        children: [
          {
            id: 'node-extinguisher',
            code: 'C00001-00002',
            name: '手提式干粉灭火器',
            node_type: 'goods',
            status: 'enabled',
            children: [],
          },
        ],
      },
    ],
  },
];

const extinguisherCategoryDetail: GoodsCategory = {
  id: 'node-extinguisher',
  code: 'C00001-00002',
  name: '手提式干粉灭火器',
  node_type: 'goods',
  status: 'enabled',
  parent_id: 'cat-series',
  sort_order: 1,
  stat_unit: '具',
  default_skus: [
    { name: '4kg 手提式', model: 'MFZ/ABC4' },
    { name: '8kg 推车式', model: null },
  ],
  created_at: '2026-12-01 02:15:00',
  updated_at: '2026-12-01 02:15:00',
};

const goodsItem1: GoodsListItem = {
  id: 'goods-1',
  code: 'G00006',
  name: '金盾 · 手提式干粉灭火器',
  brand: { id: 'brand-1', code: 'B00001', name: '金盾', status: 'enabled' },
  goods_category: {
    id: 'node-extinguisher',
    code: 'C00001-00002',
    name: '手提式干粉灭火器',
    status: 'disabled',
  },
  stat_unit: '具',
  status: 'enabled',
};

const goodsItem2: GoodsListItem = {
  id: 'goods-2',
  code: 'G00007',
  name: '海湾 · 感烟探测器',
  brand: { id: 'brand-2', code: 'B00002', name: '海湾', status: 'deleted' },
  goods_category: {
    id: 'node-deleted',
    code: 'C00009-00001',
    name: '感烟探测器',
    status: 'deleted',
  },
  stat_unit: '只',
  status: 'disabled',
};

const goodsSkus1: GoodsSkuItem[] = [
  {
    id: 'sku-1',
    code: 'G00006-00001',
    name: '4kg 手提式',
    model: 'MFZ/ABC4',
    goods: {
      id: 'goods-1',
      code: 'G00006',
      name: '金盾 · 手提式干粉灭火器',
      brand_id: 'brand-1',
      goods_category_id: 'node-extinguisher',
      status: 'enabled',
    },
    status: 'enabled',
    stat_unit: '具',
    available_for_new_reference: true,
  },
  {
    id: 'sku-2',
    code: 'G00006-00002',
    name: '8kg 推车式',
    model: null,
    goods: {
      id: 'goods-1',
      code: 'G00006',
      name: '金盾 · 手提式干粉灭火器',
      brand_id: 'brand-1',
      goods_category_id: 'node-extinguisher',
      status: 'enabled',
    },
    status: 'disabled',
    stat_unit: '具',
    available_for_new_reference: false,
  },
];

const defaultPage: GoodsPage = {
  items: [goodsItem1, goodsItem2],
  page: 1,
  page_size: 10,
  total: 2,
  total_pages: 1,
  has_next: false,
  has_prev: false,
};

let app: ReturnType<typeof createApp> | undefined;

beforeAll(async () => {
  await initComponentAdapter();
  await initSetupVbenForm();
});

beforeEach(() => {
  vi.resetAllMocks();
  store.userInfo.userId = 'self';
  store.userRoles = ['super_admin'];
  api.searchGoodsApi.mockResolvedValue(defaultPage);
  api.getGoodsSkusApi.mockResolvedValue(goodsSkus1);
  api.getBrandOptionsApi.mockResolvedValue(brandOptionsFixture);
  api.getGoodsCategoryOptionsApi.mockResolvedValue(categoryOptionsFixture);
  api.getGoodsCategoriesApi.mockResolvedValue(fullCategoryTreeFixture);
  api.getGoodsCategoryApi.mockResolvedValue(extinguisherCategoryDetail);
  api.setGoodsStatusApi.mockResolvedValue(null);
});

afterEach(() => {
  vi.restoreAllMocks();
  app?.unmount();
  app = undefined;
  document.body.replaceChildren();
});

async function flush(times = 4) {
  for (let i = 0; i < times; i++) {
    await nextTick();
    await Promise.resolve();
  }
}

async function mount(component: Component = Goods) {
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
  await flush();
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

function cardByCode(code: string) {
  return [...document.querySelectorAll<HTMLElement>('.goods-spu-card')].find(
    (card) => card.textContent?.includes(code),
  );
}

function fill(
  input: HTMLInputElement | HTMLTextAreaElement | null | undefined,
  value: string,
) {
  assert.isOk(input, '未找到输入框');
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function apiError(code: number, message: string) {
  return {
    response: {
      data: {
        code,
        message,
        data: null,
      },
    },
  };
}

describe('货物管理数据模型与纯函数', () => {
  it('构造类目选项树时过滤空分类，且仅货物节点可选/可勾选', () => {
    const tree = buildCategorySelectTree(categoryOptionsFixture);
    expect(tree).toHaveLength(1);
    expect(tree[0]?.selectable).toBe(false);
    expect(tree[0]?.checkable).toBe(false);
    expect(tree[0]?.disableCheckbox).toBe(true);
    // 空分类已被剪除，仅保留含货物节点的干粉灭火系列
    expect(tree[0]?.children).toHaveLength(1);
    const leaf = tree[0]?.children?.[0]?.children?.[0];
    expect(leaf).toMatchObject({
      value: 'node-extinguisher',
      title: '手提式干粉灭火器',
      nodeType: 'goods',
      selectable: true,
      checkable: true,
      disableCheckbox: false,
    });
  });

  it('建立多级类目层级路径索引并兼容一级货物节点回退', () => {
    const map = indexCategoryHierarchy([
      ...fullCategoryTreeFixture,
      {
        id: 'root-goods',
        code: 'C00002',
        name: '独立货物节点',
        node_type: 'goods',
        status: 'enabled',
        children: [],
      },
    ]);
    expect(map.get('node-extinguisher')).toBe('灭火器材 / 干粉灭火系列');
    expect(map.get('root-goods')).toBe('独立货物节点');

    const names = indexGoodsNodeNames(categoryOptionsFixture);
    expect(names.get('node-extinguisher')).toBe('手提式干粉灭火器');
    expect(names.has('cat-root')).toBe(false);
  });

  it('清理搜索条件并规范化新建货物参数', () => {
    expect(
      cleanGoodsSearchFilters({
        keyword: '  金盾  ',
        brand_ids: ['brand-1', ' ', 'brand-1', 'brand-2'],
        goods_category_ids: ['  '],
        status: 'enabled',
      }),
    ).toEqual({
      keyword: '金盾',
      brand_ids: ['brand-1', 'brand-2'],
      status: 'enabled',
    });

    expect(
      cleanGoodsSearchFilters({
        keyword: '   ',
        brand_ids: [],
        goods_category_ids: [],
        status: undefined,
      }),
    ).toEqual({});

    expect(
      normalizeCreateGoods({
        brand_id: 'brand-1',
        goods_category_id: 'node-extinguisher',
        remark: '  重点消防物资  ',
      }),
    ).toEqual({
      brand_id: 'brand-1',
      goods_category_id: 'node-extinguisher',
      remark: '重点消防物资',
    });

    expect(
      normalizeCreateGoods({
        brand_id: 'brand-1',
        goods_category_id: 'node-extinguisher',
        remark: '   ',
      }),
    ).toEqual({
      brand_id: 'brand-1',
      goods_category_id: 'node-extinguisher',
      remark: null,
    });
  });
});

describe('货物列表展示、懒加载展开与权限控制', () => {
  it('挂载后加载列表与下拉选项，展示类目层级路径且不展示节点编码和上游关联状态', async () => {
    await mount();

    expect(api.searchGoodsApi).toHaveBeenCalledWith(
      { page: 1, page_size: 10 },
      {},
      expect.any(AbortSignal),
    );
    expect(api.getBrandOptionsApi).toHaveBeenCalledTimes(1);
    expect(api.getGoodsCategoryOptionsApi).toHaveBeenCalledTimes(1);
    expect(api.getGoodsCategoriesApi).toHaveBeenCalledTimes(1);

    const card1 = cardByCode('G00006');
    assert.isOk(card1);
    expect(card1.textContent).toContain('金盾');
    expect(card1.textContent).toContain('手提式干粉灭火器');
    expect(card1.textContent).toContain('灭火器材 / 干粉灭火系列');
    expect(card1.textContent).toContain('G00006');
    expect(card1.textContent).toContain('零售价区间');
    expect(card1.textContent).toContain('可用库存');
    expect(card1.textContent).toContain('具');
    // 不展示节点编码和上游品牌/类目停用/删除标签
    expect(card1.textContent).not.toContain('C00001-00002');
    expect(card1.textContent).not.toContain('节点已停用');
    expect(card1.textContent).not.toContain('品牌已删除');

    // 已软删除节点不在类目树中时回退展示快照节点名称
    const card2 = cardByCode('G00007');
    assert.isOk(card2);
    expect(card2.textContent).toContain('感烟探测器');
  });

  it('点击卡片懒加载规格并缓存，按 7 列展示且不含统计单位、规格启停开关或冗余工具栏', async () => {
    await mount();
    const card1 = cardByCode('G00006');
    assert.isOk(card1);
    const head = card1.querySelector<HTMLElement>('.goods-spu-head');
    assert.isOk(head);

    expect(api.getGoodsSkusApi).not.toHaveBeenCalled();

    // 首次展开
    click(head);
    await flush();
    expect(api.getGoodsSkusApi).toHaveBeenCalledTimes(1);
    expect(api.getGoodsSkusApi).toHaveBeenCalledWith(
      'goods-1',
      expect.any(AbortSignal),
    );

    const headers = [...card1.querySelectorAll('[role="columnheader"]')].map(
      (el) => el.textContent?.trim(),
    );
    expect(headers).toEqual([
      '规格名称',
      '型号',
      '规格编号',
      '零售价',
      '可用库存',
      '库存状态',
      '操作',
    ]);
    expect(card1.textContent).toContain('4kg 手提式');
    expect(card1.textContent).toContain('MFZ/ABC4');
    expect(card1.textContent).toContain('G00006-00001');
    expect(card1.textContent).toContain('8kg 推车式');
    expect(card1.textContent).not.toContain('刷新规格');
    expect(card1.textContent).not.toContain('新增规格型号');
    // 规格区无启停开关（整张卡仅头部有 1 个状态开关）
    expect(card1.querySelectorAll('[role="switch"]')).toHaveLength(1);
    expect(button('收起已展开（1）')).toBeTruthy();

    // 点击规格行查看详情触发占位提示
    const skuDetailButtons = [
      ...card1.querySelectorAll<HTMLButtonElement>('.goods-sku-item button'),
    ];
    expect(skuDetailButtons).toHaveLength(2);
    click(skuDetailButtons[0]);
    expect(antdMessage.info).toHaveBeenCalledWith(
      expect.stringContaining('G00006-00001'),
    );

    // 再次收起时保留 DOM 供收回动画平滑过渡，并以 aria-hidden + inert 隔离焦点；再次展开命中缓存不重复请求
    click(button('收起已展开（1）'));
    await vi.waitFor(() => expect(button('收起已展开（1）')).toBeFalsy());
    const collapseRegion = card1.querySelector<HTMLElement>(
      '.goods-spu-collapse',
    );
    expect(collapseRegion?.getAttribute('aria-hidden')).toBe('true');
    expect(collapseRegion?.hasAttribute('inert')).toBe(true);
    expect(card1.querySelector('.goods-sku-section')).not.toBeNull();

    click(head);
    await flush();
    expect(collapseRegion?.getAttribute('aria-hidden')).toBe('false');
    expect(collapseRegion?.hasAttribute('inert')).toBe(false);
    expect(api.getGoodsSkusApi).toHaveBeenCalledTimes(1);
  });

  it('规格加载失败支持重试，空规格时展示前往详情页维护提示', async () => {
    api.getGoodsSkusApi
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce([]);
    await mount();
    const card1 = cardByCode('G00006');
    assert.isOk(card1);
    click(card1.querySelector<HTMLElement>('.goods-spu-head'));
    await flush();

    expect(card1.textContent).toContain('规格型号加载失败');
    const retryBtn = [...card1.querySelectorAll('button')].find(
      (el) => el.textContent?.trim() === '重试',
    );
    click(retryBtn);
    await flush();

    expect(api.getGoodsSkusApi).toHaveBeenCalledTimes(2);
    expect(card1.textContent).toContain(
      '暂无规格型号，请点击「查看详情」前往详情页录入与维护',
    );
  });

  it('点击卡片查看详情不会触发卡片展开，且普通用户仅可见只读状态标签无新建入口', async () => {
    store.userRoles = ['user'];
    await mount();

    expect(button('新建货物')).toBeFalsy();
    const card1 = cardByCode('G00006');
    assert.isOk(card1);
    expect(card1.querySelector('[role="switch"]')).toBeNull();
    expect(card1.textContent).toContain('启用');

    const detailBtn = [
      ...card1.querySelectorAll<HTMLButtonElement>('.goods-spu-head button'),
    ].find((el) => el.textContent?.trim() === '查看详情');
    click(detailBtn);
    await flush();

    expect(antdMessage.info).toHaveBeenCalledWith(
      expect.stringContaining('G00006'),
    );
    expect(api.getGoodsSkusApi).not.toHaveBeenCalled();
  });

  it('支持筛选、空结果一键清空筛选、刷新保持展开态及越界页码自动回退', async () => {
    await mount();

    // 展开第一张卡片后点刷新，保持展开并重新拉取规格
    const card1 = cardByCode('G00006');
    assert.isOk(card1);
    click(card1.querySelector<HTMLElement>('.goods-spu-head'));
    await flush();
    expect(api.getGoodsSkusApi).toHaveBeenCalledTimes(1);

    const refreshBtn = document.querySelector<HTMLButtonElement>(
      'button[aria-label="刷新列表"]',
    );
    click(refreshBtn);
    await flush();
    expect(api.searchGoodsApi).toHaveBeenCalledTimes(2);
    expect(api.getGoodsSkusApi).toHaveBeenCalledTimes(2);

    // 关键词筛选返回空结果后点击清空筛选
    api.searchGoodsApi.mockResolvedValueOnce({
      items: [],
      page: 1,
      page_size: 10,
      total: 0,
      total_pages: 0,
      has_next: false,
      has_prev: false,
    });
    const keywordInput = document.querySelector<HTMLInputElement>(
      'input[placeholder="品牌名称或货物节点名称"]',
    );
    fill(keywordInput, '不存在的关键词');
    click(button('查询'));
    await vi.waitFor(() => expect(api.searchGoodsApi).toHaveBeenCalledTimes(3));

    expect(api.searchGoodsApi).toHaveBeenLastCalledWith(
      { page: 1, page_size: 10 },
      { keyword: '不存在的关键词' },
      expect.any(AbortSignal),
    );
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain('清空筛选'),
    );

    api.searchGoodsApi.mockResolvedValueOnce(defaultPage);
    click(button('清空筛选'));
    await vi.waitFor(() => expect(api.searchGoodsApi).toHaveBeenCalledTimes(4));
    expect(api.searchGoodsApi).toHaveBeenLastCalledWith(
      { page: 1, page_size: 10 },
      {},
      expect.any(AbortSignal),
    );
  });

  it('翻页越界时自动回退至最后一页有效数据', async () => {
    api.searchGoodsApi
      .mockResolvedValueOnce({
        items: [goodsItem1],
        page: 1,
        page_size: 10,
        total: 40,
        total_pages: 2,
        has_next: true,
        has_prev: false,
      })
      .mockResolvedValueOnce({
        items: [],
        page: 2,
        page_size: 10,
        total: 1,
        total_pages: 1,
        has_next: false,
        has_prev: true,
      })
      .mockResolvedValueOnce({
        items: [goodsItem1],
        page: 1,
        page_size: 10,
        total: 1,
        total_pages: 1,
        has_next: false,
        has_prev: false,
      });

    await mount();
    const page2Item = document.querySelector<HTMLElement>(
      '.ant-pagination-item-2',
    );
    assert.isOk(page2Item);
    click(page2Item);
    await vi.waitFor(() => expect(api.searchGoodsApi).toHaveBeenCalledTimes(3));
    expect(api.searchGoodsApi).toHaveBeenNthCalledWith(
      2,
      { page: 2, page_size: 10 },
      {},
      expect.any(AbortSignal),
    );
    expect(api.searchGoodsApi).toHaveBeenNthCalledWith(
      3,
      { page: 1, page_size: 10 },
      {},
      expect.any(AbortSignal),
    );
  });

  it('无权限错误时展示无权态并隐藏管理员操作', async () => {
    api.searchGoodsApi.mockRejectedValueOnce(
      apiError(ApiErrorCode.Forbidden, '无权查看'),
    );
    await mount();

    expect(button('新建货物')).toBeFalsy();
    expect(document.body.textContent).toContain('没有查看货物的权限');
  });
});

describe('货物状态切换确认弹窗', () => {
  it('点击状态开关弹出确认框且不展开卡片，确认后更新状态，取消保留原状态', async () => {
    await mount();
    const card1 = cardByCode('G00006');
    assert.isOk(card1);
    const switchBtn = card1.querySelector<HTMLButtonElement>('[role="switch"]');
    assert.isOk(switchBtn);

    // 点击开关弹出停用确认框，不触发展开
    click(switchBtn);
    await flush();
    expect(api.getGoodsSkusApi).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('停用货物？');
    expect(document.body.textContent).toContain(
      '停用后，该货物及名下规格型号将暂停用于新单选货',
    );

    // 取消后不提交且状态不变
    click(dialogButton('取消'));
    await flush();
    expect(api.setGoodsStatusApi).not.toHaveBeenCalled();
    expect(switchBtn.getAttribute('aria-checked')).toBe('true');

    // 再次点击并确认停用
    click(switchBtn);
    await flush();
    click(dialogButton('停用'));
    await flush();

    expect(api.setGoodsStatusApi).toHaveBeenCalledWith('goods-1', 'disabled');
    expect(antdMessage.success).toHaveBeenCalledWith('已停用货物');
    const updatedSwitch =
      cardByCode('G00006')?.querySelector<HTMLButtonElement>('[role="switch"]');
    expect(updatedSwitch?.getAttribute('aria-checked')).toBe('false');
  });

  it('目标记录失效（40402）时提示错误并禁用确认按钮', async () => {
    api.setGoodsStatusApi.mockRejectedValueOnce(
      apiError(ApiErrorCode.ResourceNotFound, '货物不存在'),
    );
    await mount();

    const switchBtn =
      cardByCode('G00006')?.querySelector<HTMLButtonElement>('[role="switch"]');
    click(switchBtn);
    await flush();
    click(dialogButton('停用'));
    await flush();

    expect(document.body.textContent).toContain(
      '货物档案已不存在或你无权操作，请返回列表核对。',
    );
    expect(dialogButton('停用')?.disabled).toBe(true);
  });
});

describe('新建货物弹窗与组合冲突处理', () => {
  async function selectBrandAndCategoryInDialog() {
    let comboboxes: NodeListOf<HTMLElement> | undefined;
    await vi.waitFor(() => {
      const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
      assert.isOk(dialog);
      comboboxes = dialog.querySelectorAll<HTMLElement>('.ant-select');
      expect(comboboxes.length).toBeGreaterThanOrEqual(2);
    });

    const [brandSelect, categorySelect] = [...(comboboxes ?? [])];
    assert.isOk(brandSelect);
    assert.isOk(categorySelect);

    // 选择品牌 Select（第一个下拉框）
    brandSelect.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    brandSelect.click();
    let brandOption: HTMLElement | undefined;
    await vi.waitFor(() => {
      brandOption = [
        ...document.querySelectorAll<HTMLElement>('.ant-select-item-option'),
      ].find((el) => el.textContent?.includes('金盾'));
      expect(brandOption).toBeDefined();
    });
    click(brandOption);
    await flush();

    // 选择货物节点 TreeSelect（第二个下拉框），同时验证分类与货物节点图标渲染
    categorySelect.dispatchEvent(
      new MouseEvent('mousedown', { bubbles: true }),
    );
    categorySelect.click();
    let nodeTitle: HTMLElement | undefined;
    await vi.waitFor(() => {
      nodeTitle = [
        ...document.querySelectorAll<HTMLElement>('.ant-select-tree-title'),
      ].find((el) => el.textContent?.trim() === '手提式干粉灭火器');
      expect(nodeTitle).toBeDefined();
    });
    expect(
      document.querySelector(
        '.ant-select-tree-iconEle [data-node-type="category"] svg',
      ),
    ).not.toBeNull();
    expect(
      document.querySelector(
        '.ant-select-tree-iconEle [data-node-type="goods"] svg',
      ),
    ).not.toBeNull();
    click(nodeTitle);
    await flush();
  }

  it('选择品牌与货物节点后实时预览名称与默认规格，保存成功自动展开新建档案并读取实际规格', async () => {
    const created: GoodsDetail = {
      ...goodsItem1,
      id: 'goods-new',
      code: 'G00008',
      remark: '首批入库',
      created_at: '2026-12-22 10:00:00',
      updated_at: '2026-12-22 10:00:00',
    };
    api.createGoodsApi.mockResolvedValueOnce(created);

    await mount();
    click(button('新建货物'));
    await flush();

    await selectBrandAndCategoryInDialog();

    expect(api.getGoodsCategoryApi).toHaveBeenCalledWith(
      'node-extinguisher',
      expect.any(AbortSignal),
    );
    const dialogText =
      document.querySelector('[role="dialog"]')?.textContent ?? '';
    expect(dialogText).toContain('金盾 · 手提式干粉灭火器');
    expect(dialogText).toContain('统计单位：具');
    expect(dialogText).toContain('4kg 手提式');
    expect(dialogText).toContain('MFZ/ABC4');
    expect(dialogText).toContain('8kg 推车式');

    const remarkInput = document.querySelector<HTMLTextAreaElement>(
      '[role="dialog"] textarea',
    );
    fill(remarkInput, '首批入库');

    api.searchGoodsApi.mockResolvedValueOnce({
      items: [created, goodsItem1],
      page: 1,
      page_size: 10,
      total: 2,
      total_pages: 1,
      has_next: false,
      has_prev: false,
    });

    click(dialogButton('保存并建档'));
    await vi.waitFor(() =>
      expect(api.createGoodsApi).toHaveBeenCalledWith({
        brand_id: 'brand-1',
        goods_category_id: 'node-extinguisher',
        remark: '首批入库',
      }),
    );
    await vi.waitFor(() =>
      expect(antdMessage.success).toHaveBeenCalledWith('已建档 G00008'),
    );
    await vi.waitFor(() =>
      expect(api.getGoodsSkusApi).toHaveBeenCalledWith(
        'goods-new',
        expect.any(AbortSignal),
      ),
    );
  });

  it('遇到 40901 组合冲突时保留输入，点击「定位已有档案」筛选并展开对应档案', async () => {
    api.createGoodsApi.mockRejectedValueOnce(
      apiError(
        ApiErrorCode.CombinationExists,
        '该品牌与货物节点的档案组合已存在',
      ),
    );

    await mount();
    click(button('新建货物'));
    await flush();

    await selectBrandAndCategoryInDialog();
    click(dialogButton('保存并建档'));
    await vi.waitFor(() =>
      expect(document.querySelector('[role="dialog"]')?.textContent).toContain(
        '该品牌与货物节点的档案组合已存在',
      ),
    );
    const locateBtn = dialogButton('定位已有档案›');
    assert.isOk(locateBtn);

    api.searchGoodsApi.mockResolvedValueOnce({
      items: [goodsItem1],
      page: 1,
      page_size: 10,
      total: 1,
      total_pages: 1,
      has_next: false,
      has_prev: false,
    });
    click(locateBtn);
    await vi.waitFor(() =>
      expect(api.searchGoodsApi).toHaveBeenLastCalledWith(
        { page: 1, page_size: 10 },
        {
          brand_ids: ['brand-1'],
          goods_category_ids: ['node-extinguisher'],
        },
        expect.any(AbortSignal),
      ),
    );
    await vi.waitFor(() =>
      expect(api.getGoodsSkusApi).toHaveBeenCalledWith(
        'goods-1',
        expect.any(AbortSignal),
      ),
    );
  });

  it('遇到 40905 上游状态变化时在表单内提示并刷新下拉选项', async () => {
    api.createGoodsApi.mockRejectedValueOnce(
      apiError(ApiErrorCode.RelatedResourceDisabled, '所选品牌已停用'),
    );

    await mount();
    click(button('新建货物'));
    await flush();

    await selectBrandAndCategoryInDialog();
    click(dialogButton('保存并建档'));
    await vi.waitFor(() =>
      expect(document.querySelector('[role="dialog"]')?.textContent).toContain(
        '所选品牌已停用',
      ),
    );
    expect(api.getBrandOptionsApi).toHaveBeenCalledTimes(2);
    expect(api.getGoodsCategoryOptionsApi).toHaveBeenCalledTimes(2);
  });

  it('修改表单后点击取消触发未保存离开确认，支持继续编辑与放弃修改', async () => {
    await mount();
    click(button('新建货物'));
    await vi.waitFor(() =>
      expect(document.querySelector('[role="dialog"] textarea')).not.toBeNull(),
    );

    const remarkInput = document.querySelector<HTMLTextAreaElement>(
      '[role="dialog"] textarea',
    );
    fill(remarkInput, '未保存备注');
    await flush();

    click(dialogButton('取消'));
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain('放弃未保存的修改？'),
    );

    click(button('继续编辑'));
    await vi.waitFor(() =>
      expect(document.body.textContent).not.toContain('放弃未保存的修改？'),
    );
    expect(document.querySelector('[role="dialog"]')).toBeTruthy();

    click(dialogButton('取消'));
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain('放弃未保存的修改？'),
    );
    click(button('放弃修改'));
    await vi.waitFor(() =>
      expect(document.querySelector('[role="dialog"]')).toBeNull(),
    );
  });

  it('空表单提交显示字段必填提示，连续快速点击保存仅发送一次建档请求', async () => {
    await mount();
    click(button('新建货物'));
    await vi.waitFor(() =>
      expect(document.querySelector('[role="dialog"] textarea')).not.toBeNull(),
    );

    // 初始打开时品牌和货物节点均应显示占位提示且无多余清除图标
    await vi.waitFor(() => {
      const text = document.querySelector('[role="dialog"]')?.textContent ?? '';
      expect(text).toContain('请选择启用的品牌');
      expect(text).toContain('沿目录选择货物节点');
    });
    expect(
      document.querySelector('[role="dialog"] .ant-select-clear'),
    ).toBeNull();

    // 空表单直接提交提示必填项
    click(dialogButton('保存并建档'));
    await vi.waitFor(() => {
      const text = document.querySelector('[role="dialog"]')?.textContent ?? '';
      expect(text).toContain('请选择品牌');
      expect(text).toContain('请选择货物节点');
    });
    expect(api.createGoodsApi).not.toHaveBeenCalled();

    // 备注超过 255 个 Unicode 字符时校验拦截
    const remarkInput = document.querySelector<HTMLTextAreaElement>(
      '[role="dialog"] textarea',
    );
    fill(remarkInput, '火'.repeat(256));
    await selectBrandAndCategoryInDialog();
    click(dialogButton('保存并建档'));
    await vi.waitFor(() =>
      expect(document.querySelector('[role="dialog"]')?.textContent).toContain(
        '备注最多 255 个字符',
      ),
    );
    expect(api.createGoodsApi).not.toHaveBeenCalled();

    // 修正备注并连续点击两次保存，只发出一次请求
    fill(remarkInput, '合格备注');
    let resolveCreate!: (value: GoodsDetail) => void;
    api.createGoodsApi.mockImplementationOnce(
      () =>
        new Promise<GoodsDetail>((resolve) => {
          resolveCreate = resolve;
        }),
    );

    const saveBtn = dialogButton('保存并建档');
    click(saveBtn);
    click(saveBtn);
    await vi.waitFor(() => expect(api.createGoodsApi).toHaveBeenCalledTimes(1));

    resolveCreate({
      ...goodsItem1,
      id: 'goods-once',
      code: 'G00009',
      remark: '合格备注',
      created_at: '2026-12-22 10:10:00',
      updated_at: '2026-12-22 10:10:00',
    });
    await vi.waitFor(() =>
      expect(antdMessage.success).toHaveBeenCalledWith('已建档 G00009'),
    );
  });
});
