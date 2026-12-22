import type { VNode } from 'vue';

import type {
  CreateGoodsInput,
  EntityStatus,
  GoodsCategoryOptionNode,
  GoodsCategoryTreeNode,
  GoodsListItem,
  GoodsSearchFilters,
  GoodsSkuItem,
} from '#/api';

import { h } from 'vue';

export type GoodsDialogAction = 'create' | 'disable' | 'enable';

export interface GoodsDialogState {
  action: GoodsDialogAction;
  target?: GoodsListItem;
}

export interface BrandSelectOption {
  label: string;
  value: string;
}

export interface CategorySelectTreeNode {
  checkable: boolean;
  children?: CategorySelectTreeNode[];
  disableCheckbox: boolean;
  icon: () => VNode;
  key: string;
  nodeType: 'category' | 'goods';
  selectable: boolean;
  title: string;
  value: string;
}

export interface GoodsSearchFormValues {
  brand_ids?: string[];
  goods_category_ids?: string[];
  keyword?: string;
  status?: EntityStatus;
}

export interface CreateGoodsFormValues {
  brand_id?: string;
  goods_category_id?: string;
  remark?: string;
}

export interface GoodsSkuPanelState {
  failed: boolean;
  items: GoodsSkuItem[];
  loaded: boolean;
  loading: boolean;
}

export function createInitialSkuPanelState(): GoodsSkuPanelState {
  return {
    items: [],
    loading: false,
    loaded: false,
    failed: false,
  };
}

/** 渲染类目下拉树的节点图标，与货物类目管理保持一致（分类文件夹琥珀色 / 货物节点青绿色）。 */
function renderCategoryNodeIcon(nodeType: 'category' | 'goods'): VNode {
  const isCategory = nodeType === 'category';
  return h(
    'span',
    {
      'aria-hidden': 'true',
      'data-node-type': nodeType,
      class: [
        'inline-flex size-5 items-center justify-center rounded-md align-middle',
        isCategory
          ? 'bg-amber-500/12 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300'
          : 'bg-teal-500/12 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300',
      ],
    },
    [
      h(
        'svg',
        {
          class: 'size-3.5 shrink-0',
          viewBox: '0 0 20 20',
          fill: 'none',
          stroke: 'currentColor',
          'stroke-width': '1.6',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        },
        isCategory
          ? [
              h('path', {
                d: 'M2.5 5.75A1.75 1.75 0 0 1 4.25 4h3.2c.46 0 .9.22 1.18.6l.87 1.15c.28.38.72.6 1.18.6h5.07A1.75 1.75 0 0 1 17.5 8.1v6.15A1.75 1.75 0 0 1 15.75 16H4.25a1.75 1.75 0 0 1-1.75-1.75v-8.5Z',
              }),
            ]
          : [
              h('path', {
                d: 'M10 2.75 16.5 6.2v7.6L10 17.25 3.5 13.8V6.2L10 2.75Z',
              }),
              h('path', { d: 'M10 10v7.25M16.5 6.2 10 10 3.5 6.2' }),
            ],
      ),
    ],
  );
}

/** 构造可供 TreeSelect 使用的选项树：分类节点仅用于展开导航，仅货物节点可选/可勾选。 */
export function buildCategorySelectTree(
  nodes: readonly GoodsCategoryOptionNode[],
): CategorySelectTreeNode[] {
  const result: CategorySelectTreeNode[] = [];
  for (const node of nodes) {
    if (node.node_type === 'goods') {
      result.push({
        key: node.id,
        value: node.id,
        title: node.name,
        nodeType: 'goods',
        icon: () => renderCategoryNodeIcon('goods'),
        selectable: true,
        checkable: true,
        disableCheckbox: false,
      });
      continue;
    }

    const children = buildCategorySelectTree(node.children);
    if (children.length === 0) continue;
    result.push({
      key: node.id,
      value: node.id,
      title: node.name,
      nodeType: 'category',
      icon: () => renderCategoryNodeIcon('category'),
      selectable: false,
      checkable: false,
      disableCheckbox: true,
      children,
    });
  }
  return result;
}

/** 根据类目树建立节点 ID 到上级类目层级路径的索引，如「灭火器材 / 干粉灭火系列」。 */
export function indexCategoryHierarchy(
  nodes: readonly (GoodsCategoryOptionNode | GoodsCategoryTreeNode)[],
): Map<string, string> {
  const map = new Map<string, string>();
  const walk = (
    list: readonly (GoodsCategoryOptionNode | GoodsCategoryTreeNode)[],
    ancestors: string[],
  ) => {
    for (const node of list) {
      if (node.node_type === 'goods') {
        map.set(
          node.id,
          ancestors.length > 0 ? ancestors.join(' / ') : node.name,
        );
      }
      if (node.children.length > 0) {
        walk(node.children, [...ancestors, node.name]);
      }
    }
  };
  walk(nodes, []);
  return map;
}

/** 索引类目选项树中的全部货物节点名称，便于新建弹窗即时预览。 */
export function indexGoodsNodeNames(
  nodes: readonly GoodsCategoryOptionNode[],
): Map<string, string> {
  const map = new Map<string, string>();
  const walk = (list: readonly GoodsCategoryOptionNode[]) => {
    for (const node of list) {
      if (node.node_type === 'goods') {
        map.set(node.id, node.name);
      }
      if (node.children.length > 0) {
        walk(node.children);
      }
    }
  };
  walk(nodes);
  return map;
}

function cleanIdArray(values?: readonly string[]): string[] | undefined {
  if (!Array.isArray(values)) return undefined;
  const unique = [...new Set(values.map((id) => id.trim()).filter(Boolean))];
  return unique.length > 0 ? unique : undefined;
}

/** 清理货物搜索表单，跳过空数组与纯空白，匹配后端可选筛选契约。 */
export function cleanGoodsSearchFilters(
  values: GoodsSearchFormValues,
): GoodsSearchFilters {
  const cleaned: GoodsSearchFilters = {};
  const keyword = values.keyword?.trim();
  if (keyword) cleaned.keyword = keyword;

  const brandIds = cleanIdArray(values.brand_ids);
  if (brandIds) cleaned.brand_ids = brandIds;

  const categoryIds = cleanIdArray(values.goods_category_ids);
  if (categoryIds) cleaned.goods_category_ids = categoryIds;

  if (values.status === 'enabled' || values.status === 'disabled') {
    cleaned.status = values.status;
  }
  return cleaned;
}

export function normalizeCreateGoods(
  values: CreateGoodsFormValues,
): CreateGoodsInput {
  const remark = values.remark?.trim();
  return {
    brand_id: values.brand_id ?? '',
    goods_category_id: values.goods_category_id ?? '',
    remark: remark || null,
  };
}
