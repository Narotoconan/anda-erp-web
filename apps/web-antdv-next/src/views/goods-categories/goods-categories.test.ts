import type { Component } from 'vue';

import type { GoodsCategory, GoodsCategoryTreeNode } from '#/api';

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

import GoodsCategories from './index.vue';
import {
  categoryChanges,
  createDefaultSkuRow,
  flattenVisibleCategoryRows,
  indexCategoryTree,
  normalizeCreateCategory,
  validateDefaultSkus,
} from './model';

const api = vi.hoisted(() => ({
  getGoodsCategoriesApi: vi.fn(),
  getGoodsCategoryOptionsApi: vi.fn(),
  getGoodsCategoryApi: vi.fn(),
  createGoodsCategoryApi: vi.fn(),
  updateGoodsCategoryApi: vi.fn(),
  setGoodsCategoryStatusApi: vi.fn(),
  deleteGoodsCategoryApi: vi.fn(),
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
  const { default: InputNumber } =
    await import('antdv-next/dist/input-number/index');
  const { default: Modal } = await import('antdv-next/dist/modal/index');
  const { default: Select } = await import('antdv-next/dist/select/index');
  const { default: Switch } = await import('antdv-next/dist/switch/index');
  const { default: Tag } = await import('antdv-next/dist/tag/index');
  const { default: Tooltip } = await import('antdv-next/dist/tooltip/index');
  const { default: theme } = await import('antdv-next/dist/theme/index');
  return {
    Alert,
    Button,
    ConfigProvider,
    Input,
    InputNumber,
    Modal,
    Select,
    Switch,
    Tag,
    Tooltip,
    theme,
    message: { success: vi.fn(), info: vi.fn(), error: vi.fn() },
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

const rootTree: GoodsCategoryTreeNode = {
  id: 'cat-root',
  name: '消防器材',
  code: 'C00001',
  node_type: 'category',
  status: 'enabled',
  children: [
    {
      id: 'cat-goods',
      name: '手提式干粉灭火器',
      code: 'C00001-00002',
      node_type: 'goods',
      status: 'enabled',
      children: [],
    },
    {
      id: 'cat-disabled',
      name: '老款水带',
      code: 'C00001-00003',
      node_type: 'goods',
      status: 'disabled',
      children: [],
    },
  ],
};

const rootDetail: GoodsCategory = {
  id: 'cat-root',
  name: '消防器材',
  code: 'C00001',
  node_type: 'category',
  status: 'enabled',
  parent_id: null,
  sort_order: 10,
  stat_unit: null,
  default_skus: [],
  created_at: '2026-12-01 02:15:00',
  updated_at: '2026-12-01 02:15:00',
};

const goodsDetail: GoodsCategory = {
  id: 'cat-goods',
  name: '手提式干粉灭火器',
  code: 'C00001-00002',
  node_type: 'goods',
  status: 'enabled',
  parent_id: 'cat-root',
  sort_order: 1,
  stat_unit: '具',
  default_skus: [
    { name: '4kg', model: 'MFZ/ABC4' },
    { name: '8kg', model: null },
  ],
  created_at: '2026-12-01 02:20:00',
  updated_at: '2026-12-01 02:20:00',
};

const disabledDetail: GoodsCategory = {
  id: 'cat-disabled',
  name: '老款水带',
  code: 'C00001-00003',
  node_type: 'goods',
  status: 'disabled',
  parent_id: 'cat-root',
  sort_order: null,
  stat_unit: '条',
  default_skus: [],
  created_at: '2026-12-01 02:25:00',
  updated_at: '2026-12-01 02:25:00',
};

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
  api.getGoodsCategoriesApi.mockResolvedValue([rootTree]);
  api.getGoodsCategoryApi.mockImplementation(async (id: string) => {
    if (id === 'cat-root') return rootDetail;
    if (id === 'cat-goods') return goodsDetail;
    if (id === 'cat-disabled') return disabledDetail;
    throw new Error('not found');
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  app?.unmount();
  app = undefined;
  document.body.replaceChildren();
});

async function mount(component: Component = GoodsCategories) {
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

function rowByName(name: string) {
  return [
    ...document.querySelectorAll<HTMLTableRowElement>(
      '.vxe-table--main-wrapper .vxe-body--row',
    ),
  ].find((tr) => tr.textContent?.includes(name));
}

function rowButton(name: string, text: string) {
  const row = rowByName(name);
  assert.isOk(row, `未找到包含「${name}」的行`);
  return [...row.querySelectorAll('button')].find(
    (el) => el.textContent?.replaceAll(/\s/g, '') === text,
  );
}

function fill(input: HTMLInputElement | null | undefined, value: string) {
  assert.isOk(input, '未找到输入框');
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('类目数据模型与纯函数', () => {
  it('正确计算树深度、祖先路径、后代数量和展平可见行', () => {
    const disabledTree: GoodsCategoryTreeNode[] = [
      { ...rootTree, status: 'disabled' },
    ];
    const index = indexCategoryTree(disabledTree);
    expect(index.get('cat-root')?.depth).toBe(1);
    expect(index.get('cat-root')?.descendantCount).toBe(2);
    expect(index.get('cat-goods')?.depth).toBe(2);
    expect(index.get('cat-goods')?.ancestors.map((a) => a.id)).toEqual([
      'cat-root',
    ]);
    expect(index.get('cat-goods')?.hasDisabledAncestor).toBe(true);

    const collapsed = flattenVisibleCategoryRows(
      [rootTree],
      new Set(),
      indexCategoryTree([rootTree]),
      {},
      false,
    );
    expect(collapsed.map((r) => r.id)).toEqual(['cat-root']);

    const expanded = flattenVisibleCategoryRows(
      [rootTree],
      new Set(['cat-root']),
      indexCategoryTree([rootTree]),
      {},
      false,
    );
    expect(expanded.map((r) => r.id)).toEqual([
      'cat-root',
      'cat-goods',
      'cat-disabled',
    ]);
    expect(expanded.map((r) => r.isLast)).toEqual([true, false, true]);
    expect(expanded.map((r) => r.ancestorHasNext)).toEqual([[], [], []]);

    // 三层嵌套验证祖先贯穿线标记（中间分支传 true，末分支传 false）
    const nestedTree: GoodsCategoryTreeNode[] = [
      {
        ...rootTree,
        children: [
          {
            id: 'mid',
            name: '灭火器材',
            code: 'C00001-00002',
            node_type: 'category',
            status: 'enabled',
            children: [
              {
                id: 'leaf-1',
                name: '干粉灭火器',
                code: 'C00001-00002-00003',
                node_type: 'goods',
                status: 'enabled',
                children: [],
              },
            ],
          },
          {
            id: 'tail',
            name: '水带',
            code: 'C00001-00004',
            node_type: 'category',
            status: 'enabled',
            children: [
              {
                id: 'leaf-2',
                name: '有衬里水带',
                code: 'C00001-00004-00005',
                node_type: 'goods',
                status: 'enabled',
                children: [],
              },
            ],
          },
        ],
      },
    ];
    const nestedRows = flattenVisibleCategoryRows(
      nestedTree,
      new Set(['cat-root', 'mid', 'tail']),
      indexCategoryTree(nestedTree),
      {},
      false,
    );
    expect(nestedRows.find((r) => r.id === 'leaf-1')?.ancestorHasNext).toEqual([
      true,
    ]);
    expect(nestedRows.find((r) => r.id === 'leaf-2')?.ancestorHasNext).toEqual([
      false,
    ]);
  });

  it('默认规格忽略 ASCII 大小写查重并定位重复行', () => {
    const rows = [
      createDefaultSkuRow({ name: '4KG', model: 'M1' }),
      createDefaultSkuRow({ name: ' 4kg ', model: '' }),
      createDefaultSkuRow({ name: '8kg', model: '' }),
    ];
    const errors = validateDefaultSkus(rows);
    expect(errors[0]?.name).toContain('第 2 行');
    expect(errors[1]?.name).toContain('第 1 行');
    expect(errors[2]?.name).toBe('');
  });

  it('局部编辑正确处理省略、清空默认规格和清空可选字段', () => {
    const unchangedSkus = goodsDetail.default_skus.map((s) =>
      createDefaultSkuRow(s),
    );
    expect(
      categoryChanges(
        goodsDetail,
        {
          name: '手提式干粉灭火器',
          node_type: 'goods',
          stat_unit: '箱',
          sort_order: 1,
        },
        unchangedSkus,
      ),
    ).toEqual({ stat_unit: '箱' });

    expect(
      categoryChanges(
        goodsDetail,
        {
          name: '手提式干粉灭火器',
          node_type: 'goods',
          stat_unit: '具',
          sort_order: null,
        },
        [],
      ),
    ).toEqual({ sort_order: null, default_skus: [] });

    expect(
      categoryChanges(
        { ...rootDetail, stat_unit: '批' },
        {
          name: '消防器材',
          node_type: 'category',
          stat_unit: '  ',
          sort_order: '',
        },
        [createDefaultSkuRow({ name: 'ignored' })],
      ),
    ).toEqual({ sort_order: null, stat_unit: null });
  });

  it('新建一级分类显式提交 parent_id 为 null 且固定分类类型', () => {
    const payload = normalizeCreateCategory(
      { name: ' 消防器材 ', node_type: 'goods', stat_unit: '', sort_order: 5 },
      null,
      [],
    );
    expect(payload).toEqual({
      name: '消防器材',
      node_type: 'category',
      parent_id: null,
      sort_order: 5,
      stat_unit: null,
    });
  });
});

describe('货物类目管理 4 列默认树形表格与居中详情弹窗', () => {
  it('默认展示 4 列精简表头（隐藏类目编码列）且无分页，支持列设置开启编码列与展开收起', async () => {
    const headers = () =>
      [
        ...document.querySelectorAll(
          '.vxe-table--main-wrapper .vxe-header--column',
        ),
      ].map((cell) => cell.textContent?.trim());

    await mount();
    await vi.waitFor(() => expect(rowByName('手提式干粉灭火器')).toBeDefined());

    expect(headers()).toEqual(['类目名称', '节点类型', '状态', '操作']);
    expect(document.querySelector('.vxe-pager')).toBeNull();

    // 在列设置中勾选开启「类目编码」列
    click(document.querySelector<HTMLElement>('.vxe-toolbar-custom-target'));
    const codeOption = () =>
      [
        ...document.querySelectorAll<HTMLElement>(
          '.vxe-table-custom--option[colid]',
        ),
      ].find((el) => el.textContent?.trim() === '类目编码');
    await vi.waitFor(() => expect(codeOption()).toBeDefined());
    click(
      codeOption()?.querySelector<HTMLElement>(
        '.vxe-table-custom--checkbox-option',
      ),
    );
    await vi.waitFor(() =>
      expect(headers()).toEqual([
        '类目名称',
        '类目编码',
        '节点类型',
        '状态',
        '操作',
      ]),
    );

    // 收起全部后只保留一级分类
    click(button('全部收起'));
    await vi.waitFor(() =>
      expect(rowByName('手提式干粉灭火器')).toBeUndefined(),
    );
    expect(rowByName('消防器材')).toBeDefined();

    // 再次展开
    click(button('全部展开'));
    await vi.waitFor(() => expect(rowByName('手提式干粉灭火器')).toBeDefined());
  });

  it('按关键词搜索不展示多余的「命中」标签，按编码搜索时轻量展示匹配编码', async () => {
    await mount();
    await vi.waitFor(() => expect(rowByName('手提式干粉灭火器')).toBeDefined());

    fill(
      document.querySelector<HTMLInputElement>(
        'input[placeholder="类目名称或编码"]',
      ),
      '00002',
    );
    click(button('查询'));
    await vi.waitFor(() =>
      expect(api.getGoodsCategoriesApi).toHaveBeenCalledTimes(2),
    );
    await nextTick();

    const goodsRow = rowByName('手提式干粉灭火器');
    expect(goodsRow?.textContent).toContain('C00001-00002');
    expect(goodsRow?.textContent).not.toContain('命中');
  });

  it('普通用户可查看树表与居中详情弹窗，但无任何写入入口', async () => {
    store.userRoles = ['user'];
    await mount();
    await vi.waitFor(() => expect(rowByName('手提式干粉灭火器')).toBeDefined());

    expect(button('新建一级分类')).toBeUndefined();
    expect(rowButton('消防器材', '编辑')).toBeUndefined();
    expect(rowButton('消防器材', '新增下级')).toBeUndefined();
    expect(document.querySelector('[role=switch]')).toBeNull();

    click(rowButton('手提式干粉灭火器', '查看详情'));
    await vi.waitFor(() =>
      expect(document.querySelector('[role=dialog]')?.textContent).toContain(
        'MFZ/ABC4',
      ),
    );
    expect(dialogButton('编辑类目')).toBeUndefined();
  });

  it('管理员新建一级分类只展示名称和排序编码（隐藏节点类型与统计单位）并显式传 parent_id: null', async () => {
    const created: GoodsCategory = {
      id: 'cat-new',
      name: '劳保用品',
      code: 'C00002',
      node_type: 'category',
      status: 'enabled',
      parent_id: null,
      sort_order: null,
      stat_unit: null,
      default_skus: [],
      created_at: '2026-12-02 01:00:00',
      updated_at: '2026-12-02 01:00:00',
    };
    api.createGoodsCategoryApi.mockResolvedValueOnce(created);
    api.getGoodsCategoriesApi
      .mockResolvedValueOnce([rootTree])
      .mockResolvedValueOnce([
        rootTree,
        {
          id: 'cat-new',
          name: '劳保用品',
          code: 'C00002',
          node_type: 'category',
          status: 'enabled',
          children: [],
        },
      ]);

    await mount();
    await vi.waitFor(() => expect(button('新建一级分类')).toBeDefined());
    click(button('新建一级分类'));
    await vi.waitFor(() => expect(dialogButton('保存类目')).toBeDefined());

    // 新建一级分类不再展示无效的节点类型开关和统计单位输入框
    expect(
      document.querySelector('[role=dialog] [role=radiogroup]'),
    ).toBeNull();
    expect(
      document.querySelector(
        '[role=dialog] input[placeholder="如：具、箱、台（1–10 个字符）"]',
      ),
    ).toBeNull();

    const nameInput = document.querySelector<HTMLInputElement>(
      '[role=dialog] input[placeholder="请输入 2–50 个字符"]',
    );
    fill(nameInput, ' 劳保用品 ');
    click(dialogButton('保存类目'));

    await vi.waitFor(() =>
      expect(api.createGoodsCategoryApi).toHaveBeenCalledWith({
        name: '劳保用品',
        node_type: 'category',
        parent_id: null,
        sort_order: null,
        stat_unit: null,
      }),
    );
    await vi.waitFor(() => expect(rowByName('劳保用品')).toBeDefined());
  });

  it('重名冲突 40902 在表单展示服务端提示并保留输入', async () => {
    api.createGoodsCategoryApi.mockRejectedValueOnce({
      response: {
        data: { code: 40_902, message: '类目名称已存在', data: null },
      },
    });
    await mount();
    await vi.waitFor(() => expect(button('新建一级分类')).toBeDefined());
    click(button('新建一级分类'));
    await vi.waitFor(() => expect(dialogButton('保存类目')).toBeDefined());

    const nameInput = document.querySelector<HTMLInputElement>(
      '[role=dialog] input[placeholder="请输入 2–50 个字符"]',
    );
    fill(nameInput, ' 消防器材 ');
    click(dialogButton('保存类目'));

    await vi.waitFor(() =>
      expect(
        document.querySelector('[role=dialog] .ant-alert')?.textContent,
      ).toContain('类目名称已存在'),
    );
    expect(nameInput?.value).toBe(' 消防器材 ');
  });

  it('货物节点与第六层分类隐藏新增下级，并在详情弹窗说明最大层级', async () => {
    const deepTree: GoodsCategoryTreeNode = {
      id: 'd1',
      name: '一级',
      code: 'C1',
      node_type: 'category',
      status: 'enabled',
      children: [
        {
          id: 'd2',
          name: '二级',
          code: 'C1-2',
          node_type: 'category',
          status: 'enabled',
          children: [
            {
              id: 'd3',
              name: '三级',
              code: 'C1-3',
              node_type: 'category',
              status: 'enabled',
              children: [
                {
                  id: 'd4',
                  name: '四级',
                  code: 'C1-4',
                  node_type: 'category',
                  status: 'enabled',
                  children: [
                    {
                      id: 'd5',
                      name: '五级',
                      code: 'C1-5',
                      node_type: 'category',
                      status: 'enabled',
                      children: [
                        {
                          id: 'd6',
                          name: '六级分类',
                          code: 'C1-6',
                          node_type: 'category',
                          status: 'enabled',
                          children: [],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };
    api.getGoodsCategoriesApi.mockResolvedValueOnce([deepTree]);
    api.getGoodsCategoryApi.mockResolvedValueOnce({
      ...rootDetail,
      id: 'd6',
      name: '六级分类',
      code: 'C1-6',
      parent_id: 'd5',
    });

    await mount();
    await vi.waitFor(() => expect(button('全部展开')).toBeDefined());
    click(button('全部展开'));
    await vi.waitFor(() => expect(rowByName('六级分类')).toBeDefined());

    expect(rowButton('六级分类', '新增下级')).toBeUndefined();
    click(rowButton('六级分类', '查看详情'));
    await vi.waitFor(() =>
      expect(document.querySelector('[role=dialog]')?.textContent).toContain(
        '已达最大层级（第 6 层）',
      ),
    );
    expect(dialogButton('新增下级')).toBeUndefined();
  });

  it('编辑前先拉取最新详情，详情加载失败时不打开编辑弹窗', async () => {
    api.getGoodsCategoryApi.mockRejectedValueOnce(new Error('network error'));
    await mount();
    await vi.waitFor(() => expect(rowByName('手提式干粉灭火器')).toBeDefined());

    click(rowButton('手提式干粉灭火器', '编辑'));
    await vi.waitFor(() =>
      expect(api.getGoodsCategoryApi).toHaveBeenCalledWith(
        'cat-goods',
        expect.any(AbortSignal),
      ),
    );
    await nextTick();
    expect(document.querySelector('[role=dialog]')).toBeNull();
  });

  it('行内开关触发分类停用级联确认，确认后刷新整棵树', async () => {
    api.setGoodsCategoryStatusApi.mockResolvedValueOnce({
      ...rootDetail,
      status: 'disabled',
    });
    await mount();
    await vi.waitFor(() => expect(rowByName('消防器材')).toBeDefined());

    const rootSwitch =
      rowByName('消防器材')?.querySelector<HTMLElement>('[role=switch]');
    click(rootSwitch);
    await vi.waitFor(() => expect(dialogButton('停用')).toBeDefined());
    const dialogText =
      document.querySelector('[role=dialog]')?.textContent ?? '';
    expect(dialogText).toContain('该分类及名下所有在册后代将同时停用');
    expect(dialogText).toContain('C00001');
    expect(
      dialogText.indexOf('该分类及名下所有在册后代将同时停用'),
    ).toBeLessThan(dialogText.indexOf('C00001'));
    expect(dialogText).not.toContain('已启用');
    click(dialogButton('停用'));

    await vi.waitFor(() => {
      expect(api.setGoodsCategoryStatusApi).toHaveBeenCalledWith(
        'cat-root',
        'disabled',
      );
      expect(api.getGoodsCategoriesApi).toHaveBeenCalledTimes(2);
    });
  });

  it('启用子节点遇 40905（上级停用）时在弹窗提示并刷新树', async () => {
    api.setGoodsCategoryStatusApi.mockRejectedValueOnce({
      response: {
        data: { code: 40_905, message: '请先启用上级类目', data: null },
      },
    });
    await mount();
    await vi.waitFor(() => expect(rowByName('老款水带')).toBeDefined());

    const childSwitch =
      rowByName('老款水带')?.querySelector<HTMLElement>('[role=switch]');
    click(childSwitch);
    await vi.waitFor(() => expect(dialogButton('启用')).toBeDefined());
    click(dialogButton('启用'));

    await vi.waitFor(() =>
      expect(
        document.querySelector('[role=dialog] .ant-alert')?.textContent,
      ).toContain('请先启用上级类目'),
    );
    expect(api.getGoodsCategoriesApi).toHaveBeenCalledTimes(2);
  });

  it('停用且仍有在册子节点的分类阻止直接删除并引导从下层处理', async () => {
    api.getGoodsCategoriesApi.mockResolvedValueOnce([
      { ...rootTree, status: 'disabled' },
    ]);
    await mount();
    await vi.waitFor(() => expect(rowByName('消防器材')).toBeDefined());

    click(rowButton('消防器材', '删除'));
    await vi.waitFor(() =>
      expect(document.querySelector('[role=dialog]')?.textContent).toContain(
        '请先从最下层逐个删除子节点',
      ),
    );
    expect(dialogButton('删除')?.disabled).toBe(true);
    expect(api.deleteGoodsCategoryApi).not.toHaveBeenCalled();
  });

  it('搜索无结果展示清空筛选入口，点击后恢复全量目录', async () => {
    api.getGoodsCategoriesApi
      .mockResolvedValueOnce([rootTree])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([rootTree]);

    await mount();
    await vi.waitFor(() =>
      expect(
        document.querySelector('input[placeholder="类目名称或编码"]'),
      ).toBeTruthy(),
    );
    fill(
      document.querySelector<HTMLInputElement>(
        'input[placeholder="类目名称或编码"]',
      ),
      '不存在的类目',
    );
    click(button('查询'));

    await vi.waitFor(() =>
      expect(document.body.textContent).toContain('没有符合筛选条件的货物类目'),
    );
    click(button('清空筛选'));
    await vi.waitFor(() => expect(rowByName('消防器材')).toBeDefined());
    expect(api.getGoodsCategoriesApi).toHaveBeenCalledTimes(3);
  });

  it('保存成功后若当前筛选隐藏该节点，提示并提供清除筛选定位', async () => {
    const created: GoodsCategory = {
      id: 'cat-other',
      name: '劳保手套',
      code: 'C00009',
      node_type: 'category',
      status: 'enabled',
      parent_id: null,
      sort_order: null,
      stat_unit: null,
      default_skus: [],
      created_at: '2026-12-03 01:00:00',
      updated_at: '2026-12-03 01:00:00',
    };
    const otherNode: GoodsCategoryTreeNode = {
      id: 'cat-other',
      name: '劳保手套',
      code: 'C00009',
      node_type: 'category',
      status: 'enabled',
      children: [],
    };
    api.createGoodsCategoryApi.mockResolvedValueOnce(created);
    api.getGoodsCategoriesApi
      .mockResolvedValueOnce([rootTree])
      .mockResolvedValueOnce([rootTree])
      .mockResolvedValueOnce([rootTree])
      .mockResolvedValueOnce([rootTree, otherNode]);

    await mount();
    await vi.waitFor(() =>
      expect(
        document.querySelector('input[placeholder="类目名称或编码"]'),
      ).toBeTruthy(),
    );
    fill(
      document.querySelector<HTMLInputElement>(
        'input[placeholder="类目名称或编码"]',
      ),
      '消防',
    );
    click(button('查询'));
    await vi.waitFor(() =>
      expect(api.getGoodsCategoriesApi).toHaveBeenCalledTimes(2),
    );

    click(button('新建一级分类'));
    await vi.waitFor(() => expect(dialogButton('保存类目')).toBeDefined());
    const nameInput = document.querySelector<HTMLInputElement>(
      '[role=dialog] input[placeholder="请输入 2–50 个字符"]',
    );
    fill(nameInput, '劳保手套');
    click(dialogButton('保存类目'));

    await vi.waitFor(() =>
      expect(document.body.textContent).toContain(
        '已保存「劳保手套」，但当前筛选条件未包含该类目。',
      ),
    );
    click(button('清除筛选'));
    await vi.waitFor(() => expect(rowByName('劳保手套')).toBeDefined());
  });

  it('在货物节点编辑中配置默认规格并校验重名、保存只发变更字段', async () => {
    api.updateGoodsCategoryApi.mockResolvedValueOnce({
      ...goodsDetail,
      default_skus: [
        { name: '4kg', model: 'MFZ/ABC4' },
        { name: '8kg', model: null },
        { name: '12kg', model: 'MFZ/ABC12' },
      ],
    });

    await mount();
    await vi.waitFor(() => expect(rowByName('手提式干粉灭火器')).toBeDefined());
    click(rowButton('手提式干粉灭火器', '编辑'));
    await vi.waitFor(() => expect(dialogButton('保存类目')).toBeDefined());

    expect(document.querySelector('[role=dialog]')?.textContent).toContain(
      '只影响之后新建的货物档案',
    );

    click(dialogButton('添加默认规格'));
    await nextTick();
    const skuNameInputs = () =>
      document.querySelectorAll<HTMLInputElement>(
        '[role=dialog] fieldset input[placeholder="如：4kg、8kg"]',
      );
    const skuModelInputs = () =>
      document.querySelectorAll<HTMLInputElement>(
        '[role=dialog] fieldset input[placeholder="选填，最多 50 个字符"]',
      );
    expect(skuNameInputs().length).toBe(3);
    fill(skuNameInputs()[2], ' 4KG ');
    await vi.waitFor(() =>
      expect(document.querySelector('[role=dialog]')?.textContent).toContain(
        '与第 1 行规格名称重复',
      ),
    );
    click(dialogButton('保存类目'));
    await nextTick();
    expect(api.updateGoodsCategoryApi).not.toHaveBeenCalled();

    fill(skuNameInputs()[2], ' 12kg ');
    fill(skuModelInputs()[2], ' MFZ/ABC12 ');
    click(dialogButton('保存类目'));

    await vi.waitFor(() =>
      expect(api.updateGoodsCategoryApi).toHaveBeenCalledWith('cat-goods', {
        default_skus: [
          { name: '4kg', model: 'MFZ/ABC4' },
          { name: '8kg' },
          { name: '12kg', model: 'MFZ/ABC12' },
        ],
      }),
    );
  });

  it('行内新增下级只读展示上级信息不可修改，切换货物节点时统计单位必填并可配置默认规格', async () => {
    const created: GoodsCategory = {
      id: 'cat-child-goods',
      name: '二氧化碳灭火器',
      code: 'C00001-00004',
      node_type: 'goods',
      status: 'enabled',
      parent_id: 'cat-root',
      sort_order: null,
      stat_unit: '具',
      default_skus: [{ name: '3kg', model: 'MT3' }],
      created_at: '2026-12-03 02:00:00',
      updated_at: '2026-12-03 02:00:00',
    };
    api.createGoodsCategoryApi.mockResolvedValueOnce(created);

    await mount();
    await vi.waitFor(() => expect(rowByName('消防器材')).toBeDefined());
    click(rowButton('消防器材', '新增下级'));
    await vi.waitFor(() => expect(dialogButton('保存类目')).toBeDefined());
    expect(api.getGoodsCategoryOptionsApi).not.toHaveBeenCalled();
    expect(document.querySelector('[role=dialog] .ant-select')).toBeNull();
    expect(
      document
        .querySelector('[role=dialog]')
        ?.textContent?.replaceAll(/\s+/g, ''),
    ).toContain('上级类目：消防器材（C00001）');

    expect(document.querySelector('[role=dialog]')?.textContent).not.toContain(
      '默认规格',
    );
    // 默认选分类节点时隐藏统计单位；单列收缩只作用于顶层表单栅格，不波及节点类型双列分段控件
    expect(
      document.querySelector(
        '[role=dialog] input[placeholder="如：具、箱、台（1–10 个字符）"]',
      ),
    ).toBeNull();
    expect(
      document.querySelector(
        '[role=dialog] .category-form-single .category-form-grid',
      ),
    ).not.toBeNull();
    const nodeTypeGroup = document.querySelector<HTMLElement>(
      '[role=dialog] [role=radiogroup]',
    );
    expect(nodeTypeGroup?.classList.contains('grid-cols-2')).toBe(true);
    expect(nodeTypeGroup?.classList.contains('category-form-grid')).toBe(false);

    const goodsRadio = [
      ...document.querySelectorAll<HTMLButtonElement>(
        '[role=dialog] [role=radio]',
      ),
    ].find((el) => el.textContent?.includes('货物节点'));
    click(goodsRadio);
    await vi.waitFor(() =>
      expect(document.querySelector('[role=dialog]')?.textContent).toContain(
        '默认规格',
      ),
    );
    expect(
      document.querySelector('[role=dialog] .category-form-single'),
    ).toBeNull();

    fill(
      document.querySelector<HTMLInputElement>(
        '[role=dialog] input[placeholder="请输入 2–50 个字符"]',
      ),
      '二氧化碳灭火器',
    );
    click(dialogButton('保存类目'));
    await vi.waitFor(() =>
      expect(document.querySelector('[role=dialog]')?.textContent).toContain(
        '货物节点须填写统计单位',
      ),
    );
    expect(api.createGoodsCategoryApi).not.toHaveBeenCalled();

    fill(
      document.querySelector<HTMLInputElement>(
        '[role=dialog] input[placeholder="如：具、箱、台（1–10 个字符）"]',
      ),
      '具',
    );
    click(dialogButton('添加默认规格'));
    await nextTick();
    fill(
      document.querySelector<HTMLInputElement>(
        '[role=dialog] fieldset input[placeholder="如：4kg、8kg"]',
      ),
      '3kg',
    );
    fill(
      document.querySelector<HTMLInputElement>(
        '[role=dialog] fieldset input[placeholder="选填，最多 50 个字符"]',
      ),
      'MT3',
    );
    click(dialogButton('保存类目'));

    await vi.waitFor(() =>
      expect(api.createGoodsCategoryApi).toHaveBeenCalledWith({
        name: '二氧化碳灭火器',
        node_type: 'goods',
        parent_id: 'cat-root',
        sort_order: null,
        stat_unit: '具',
        default_skus: [{ name: '3kg', model: 'MT3' }],
      }),
    );
  });

  it('删除遇 40903（已重新启用）时关闭弹窗、刷新树并打开最新详情弹窗', async () => {
    api.deleteGoodsCategoryApi.mockRejectedValueOnce({
      response: {
        data: { code: 40_903, message: '请先停用再删除', data: null },
      },
    });
    await mount();
    await vi.waitFor(() => expect(rowByName('老款水带')).toBeDefined());
    click(rowButton('老款水带', '删除'));
    await vi.waitFor(() => expect(dialogButton('删除')).toBeDefined());
    click(dialogButton('删除'));

    await vi.waitFor(() => {
      expect(api.getGoodsCategoriesApi).toHaveBeenCalledTimes(2);
      expect(api.getGoodsCategoryApi).toHaveBeenCalledWith(
        'cat-disabled',
        expect.any(AbortSignal),
      );
      expect(dialogButton('关闭')).toBeDefined();
    });
  });

  it('工具栏默认隐藏全屏，刷新保留已提交的筛选条件', async () => {
    await mount();
    await vi.waitFor(() => expect(rowByName('消防器材')).toBeDefined());
    fill(
      document.querySelector<HTMLInputElement>(
        'input[placeholder="类目名称或编码"]',
      ),
      '消防',
    );
    click(button('查询'));
    await vi.waitFor(() =>
      expect(api.getGoodsCategoriesApi).toHaveBeenCalledTimes(2),
    );
    const toolbar = document.querySelector('.vxe-toolbar');
    assert.isOk(toolbar, '未找到表格工具栏');
    expect(toolbar.querySelector('.vxe-table-icon-fullscreen')).toBeNull();
    click(toolbar.querySelector<HTMLElement>('.vxe-table-icon-repeat'));
    await vi.waitFor(() =>
      expect(api.getGoodsCategoriesApi).toHaveBeenCalledTimes(3),
    );
    expect(api.getGoodsCategoriesApi).toHaveBeenLastCalledWith(
      { keyword: '消防' },
      expect.any(AbortSignal),
    );
  });

  it('在居中详情弹窗中可点击面包屑切换上级详情，并可一键进入编辑', async () => {
    await mount();
    await vi.waitFor(() => expect(rowByName('手提式干粉灭火器')).toBeDefined());

    click(rowButton('手提式干粉灭火器', '查看详情'));
    await vi.waitFor(() =>
      expect(document.querySelector('[role=dialog]')?.textContent).toContain(
        'MFZ/ABC4',
      ),
    );

    // 点击面包屑中的上级「消防器材」切换到上级详情
    const breadcrumbBtn = [
      ...document.querySelectorAll<HTMLButtonElement>(
        '[role=dialog] nav button',
      ),
    ].find((el) => el.textContent?.trim() === '消防器材');
    click(breadcrumbBtn);
    await vi.waitFor(() =>
      expect(document.querySelector('[role=dialog]')?.textContent).toContain(
        '2 个直接下级',
      ),
    );

    // 从详情弹窗直接点击「编辑类目」进入编辑弹窗（分类节点不重复展示节点类型也不展示空白统计单位）
    click(dialogButton('编辑类目'));
    await vi.waitFor(() => expect(dialogButton('保存类目')).toBeDefined());
    expect(document.querySelector('[role=dialog]')?.textContent).not.toContain(
      '类目类型创建后固定不可修改',
    );
    expect(
      document.querySelector(
        '[role=dialog] input[placeholder="如：具、箱、台（1–10 个字符）"]',
      ),
    ).toBeNull();
    const nameInput = document.querySelector<HTMLInputElement>(
      '[role=dialog] input[placeholder="请输入 2–50 个字符"]',
    );
    expect(nameInput?.value).toBe('消防器材');
  });

  it('上级已停用时，子节点行内状态开关禁用，避免先弹确认再报错', async () => {
    api.getGoodsCategoriesApi.mockResolvedValueOnce([
      {
        ...rootTree,
        status: 'disabled',
      },
    ]);
    await mount();
    await vi.waitFor(() => expect(rowByName('老款水带')).toBeDefined());
    const childSwitch =
      rowByName('老款水带')?.querySelector<HTMLButtonElement>('[role=switch]');
    expect(childSwitch?.disabled).toBe(true);
    click(childSwitch);
    await nextTick();
    expect(document.querySelector('[role=dialog]')).toBeNull();
  });

  it('筛选状态下查看分类详情不展示可能失真的下级统计', async () => {
    await mount();
    await vi.waitFor(() => expect(rowByName('消防器材')).toBeDefined());
    fill(
      document.querySelector<HTMLInputElement>(
        'input[placeholder="类目名称或编码"]',
      ),
      '干粉',
    );
    click(button('查询'));
    await vi.waitFor(() =>
      expect(api.getGoodsCategoriesApi).toHaveBeenCalledTimes(2),
    );
    click(rowButton('消防器材', '查看详情'));
    await vi.waitFor(() =>
      expect(document.querySelector('[role=dialog]')?.textContent).toContain(
        '消防器材',
      ),
    );
    const content = document.querySelector('[role=dialog]')?.textContent ?? '';
    expect(content).not.toContain('下级统计');
    expect(content).not.toContain('统计单位');
    expect(content).not.toContain('第 1 / 6 层');
  });

  it('新增下级提交时上级已停用返回 40905，保留输入并刷新目录', async () => {
    api.createGoodsCategoryApi.mockRejectedValueOnce({
      response: {
        data: { code: 40_905, message: '上级类目已停用', data: null },
      },
    });
    await mount();
    await vi.waitFor(() => expect(rowByName('消防器材')).toBeDefined());
    click(rowButton('消防器材', '新增下级'));
    await vi.waitFor(() => expect(dialogButton('保存类目')).toBeDefined());

    const nameInput = document.querySelector<HTMLInputElement>(
      '[role=dialog] input[placeholder="请输入 2–50 个字符"]',
    );
    fill(nameInput, '应急照明');
    click(dialogButton('保存类目'));

    await vi.waitFor(() => {
      expect(
        document.querySelector('[role=dialog] .ant-alert')?.textContent,
      ).toContain('上级类目已停用');
      expect(api.getGoodsCategoriesApi).toHaveBeenCalledTimes(2);
    });
    expect(nameInput?.value).toBe('应急照明');
  });
});
