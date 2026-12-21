import type {
  CreateGoodsCategoryInput,
  GoodsCategory,
  GoodsCategoryFilters,
  GoodsCategoryNodeType,
  GoodsCategoryTreeNode,
  SkuSpecification,
  UpdateGoodsCategoryInput,
} from '#/api';

import { unicodeLength } from '#/forms/validation';
import { toSelectOptions } from '#/utils/filters';

export const MAX_CATEGORY_DEPTH = 6;
export const MAX_SORT_ORDER = 2_147_483_647;

export type CategoryAction =
  | 'createChild'
  | 'createRoot'
  | 'delete'
  | 'disable'
  | 'edit'
  | 'enable'
  | 'view';

export const nodeTypeLabels: Record<GoodsCategoryNodeType, string> = {
  category: '分类节点',
  goods: '货物节点',
};

export const nodeTypeOrder: readonly GoodsCategoryNodeType[] = [
  'category',
  'goods',
];

export const nodeTypeOptions = toSelectOptions(nodeTypeLabels, nodeTypeOrder);

export const nodeTypeBadgeClasses: Record<GoodsCategoryNodeType, string> = {
  category:
    'bg-amber-500/12 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300',
  goods: 'bg-teal-500/12 text-teal-800 dark:bg-teal-400/15 dark:text-teal-300',
};

export interface CategoryNodeMeta {
  ancestors: GoodsCategoryTreeNode[];
  depth: number;
  descendantCount: number;
  hasChildren: boolean;
  hasDisabledAncestor: boolean;
  node: GoodsCategoryTreeNode;
  parentId: null | string;
}

export interface CategoryTableRow {
  ancestorHasNext: boolean[];
  ancestors: GoodsCategoryTreeNode[];
  canAddChild: boolean;
  code: string;
  codeMatched: boolean;
  depth: number;
  descendantCount: number;
  expanded: boolean;
  hasChildren: boolean;
  hasDisabledAncestor: boolean;
  id: string;
  isLast: boolean;
  matched: boolean;
  name: string;
  node: GoodsCategoryTreeNode;
  node_type: GoodsCategoryNodeType;
  parentId: null | string;
  status: GoodsCategoryTreeNode['status'];
}

export interface DefaultSkuRow {
  key: string;
  model: string;
  name: string;
}

export interface DefaultSkuRowError {
  model: string;
  name: string;
}

export interface CategoryFormValues {
  name: string;
  node_type: GoodsCategoryNodeType;
  sort_order?: null | number | string;
  stat_unit?: null | string;
}

let skuRowSeq = 0;

export function createDefaultSkuRow(
  spec?: Partial<SkuSpecification>,
): DefaultSkuRow {
  skuRowSeq += 1;
  return {
    key: `sku-${skuRowSeq}`,
    name: spec?.name ?? '',
    model: spec?.model ?? '',
  };
}

export function indexCategoryTree(
  nodes: GoodsCategoryTreeNode[],
): Map<string, CategoryNodeMeta> {
  const map = new Map<string, CategoryNodeMeta>();

  function visit(
    list: GoodsCategoryTreeNode[],
    parentId: null | string,
    ancestors: GoodsCategoryTreeNode[],
    hasDisabledAncestor: boolean,
  ): number {
    let total = 0;
    for (const node of list) {
      const nextAncestors = [...ancestors, node];
      const nextDisabledAncestor =
        hasDisabledAncestor || node.status === 'disabled';
      const descendantCount = visit(
        node.children,
        node.id,
        nextAncestors,
        nextDisabledAncestor,
      );
      map.set(node.id, {
        node,
        parentId,
        depth: ancestors.length + 1,
        ancestors,
        hasDisabledAncestor,
        hasChildren: node.children.length > 0,
        descendantCount,
      });
      total += 1 + descendantCount;
    }
    return total;
  }

  visit(nodes, null, [], false);
  return map;
}

export function countTreeNodes(nodes: GoodsCategoryTreeNode[]): number {
  let count = 0;
  for (const node of nodes) {
    count += 1 + countTreeNodes(node.children);
  }
  return count;
}

export function collectExpandableIds(nodes: GoodsCategoryTreeNode[]): string[] {
  const ids: string[] = [];
  function walk(list: GoodsCategoryTreeNode[]) {
    for (const node of list) {
      if (node.children.length > 0) {
        ids.push(node.id);
        walk(node.children);
      }
    }
  }
  walk(nodes);
  return ids;
}

export function canAddChildNode(meta?: CategoryNodeMeta): boolean {
  if (!meta) return false;
  return (
    meta.node.node_type === 'category' &&
    meta.node.status === 'enabled' &&
    meta.depth < MAX_CATEGORY_DEPTH
  );
}

/** 按当前展开状态将管理树展平为表格可见行，保留层级深度与元信息。 */
export function flattenVisibleCategoryRows(
  nodes: GoodsCategoryTreeNode[],
  expandedIds: ReadonlySet<string>,
  metaMap: Map<string, CategoryNodeMeta>,
  filters: Partial<GoodsCategoryFilters>,
  hasFilters: boolean,
): CategoryTableRow[] {
  const rows: CategoryTableRow[] = [];
  const keyword = filters.keyword?.trim().toLowerCase() ?? '';

  function walk(list: GoodsCategoryTreeNode[], ancestorHasNext: boolean[]) {
    list.forEach((node, index) => {
      const meta = metaMap.get(node.id);
      if (!meta) return;
      const isLast = index === list.length - 1;
      const expanded = meta.hasChildren && expandedIds.has(node.id);
      const matched = hasFilters && isDirectMatch(node, filters);
      rows.push({
        id: node.id,
        name: node.name,
        code: node.code,
        codeMatched:
          matched &&
          keyword.length > 0 &&
          node.code.toLowerCase().includes(keyword),
        node_type: node.node_type,
        status: node.status,
        node,
        depth: meta.depth,
        isLast,
        ancestorHasNext,
        parentId: meta.parentId,
        ancestors: meta.ancestors,
        hasChildren: meta.hasChildren,
        hasDisabledAncestor: meta.hasDisabledAncestor,
        descendantCount: meta.descendantCount,
        expanded,
        matched,
        canAddChild: canAddChildNode(meta),
      });
      if (expanded) {
        // 一级节点无前置引导槽，从第 2 层起将「同级后方是否仍有兄弟」传递给后代绘制贯穿竖线。
        const nextAncestors =
          meta.depth === 1 ? ancestorHasNext : [...ancestorHasNext, !isLast];
        walk(node.children, nextAncestors);
      }
    });
  }

  walk(nodes, []);
  return rows;
}

/** 判断节点是否直接命中当前筛选条件（用于搜索结果中区分命中节点与补齐祖先）。 */
export function isDirectMatch(
  node: GoodsCategoryTreeNode,
  filters: Partial<GoodsCategoryFilters>,
): boolean {
  const keyword = filters.keyword?.trim().toLowerCase();
  const nodeType = filters.node_type;
  if (!keyword && !nodeType) return false;
  const keywordOk =
    !keyword ||
    node.name.toLowerCase().includes(keyword) ||
    node.code.toLowerCase().includes(keyword);
  const typeOk = !nodeType || node.node_type === nodeType;
  return keywordOk && typeOk;
}

/** 去除首尾空白并仅对 ASCII 英文字母做小写归一化，与后端查重规则保持一致。 */
export function normalizeAsciiKey(value: string): string {
  return value.trim().replaceAll(/[A-Z]/g, (ch) => ch.toLowerCase());
}

export function validateDefaultSkus(
  rows: DefaultSkuRow[],
): DefaultSkuRowError[] {
  const errors: DefaultSkuRowError[] = rows.map(() => ({
    name: '',
    model: '',
  }));
  const duplicateBuckets = new Map<string, number[]>();

  rows.forEach((row, index) => {
    const entry = errors[index];
    if (!entry) return;
    const nameLen = unicodeLength(row.name);
    if (nameLen === 0) {
      entry.name = '请输入规格名称';
    } else if (nameLen > 50) {
      entry.name = '最多 50 个字符';
    } else {
      const key = normalizeAsciiKey(row.name);
      const list = duplicateBuckets.get(key) ?? [];
      list.push(index);
      duplicateBuckets.set(key, list);
    }

    const modelLen = unicodeLength(row.model);
    if (modelLen > 50) {
      entry.model = '最多 50 个字符';
    }
  });

  for (const indexes of duplicateBuckets.values()) {
    const [first, second] = indexes;
    if (first === undefined || second === undefined) continue;
    for (const idx of indexes) {
      const entry = errors[idx];
      if (!entry) continue;
      const peer = idx === first ? second : first;
      entry.name = `与第 ${peer + 1} 行规格名称重复`;
    }
  }

  return errors;
}

export function hasDefaultSkuErrors(errors: DefaultSkuRowError[]): boolean {
  return errors.some((item) => Boolean(item.name || item.model));
}

export function normalizeDefaultSkus(
  rows: DefaultSkuRow[],
): SkuSpecification[] {
  return rows.map((row) => {
    const name = row.name.trim();
    const model = row.model.trim();
    return model ? { name, model } : { name };
  });
}

export function sameDefaultSkus(
  left: SkuSpecification[],
  right: SkuSpecification[],
): boolean {
  if (left.length !== right.length) return false;
  return left.every((item, index) => {
    const other = right[index];
    if (!other) return false;
    return (
      item.name.trim() === other.name.trim() &&
      (item.model?.trim() || '') === (other.model?.trim() || '')
    );
  });
}

export function normalizeSortOrder(
  value: null | number | string | undefined,
): null | number {
  if (value === undefined || value === null || value === '') return null;
  const num = typeof value === 'number' ? value : Number(value.trim());
  if (!Number.isInteger(num) || num < 0 || num > MAX_SORT_ORDER) return null;
  return num;
}

export function normalizeCreateCategory(
  values: CategoryFormValues,
  parentId: null | string,
  skus: DefaultSkuRow[],
): CreateGoodsCategoryInput {
  const isRoot = parentId === null;
  const nodeType: GoodsCategoryNodeType = isRoot
    ? 'category'
    : values.node_type;
  const payload: CreateGoodsCategoryInput = {
    name: values.name.trim(),
    node_type: nodeType,
    parent_id: parentId,
    sort_order: normalizeSortOrder(values.sort_order),
    stat_unit: nodeType === 'goods' ? values.stat_unit?.trim() || null : null,
  };
  if (nodeType === 'goods' && skus.length > 0) {
    payload.default_skus = normalizeDefaultSkus(skus);
  }
  return payload;
}

export function categoryChanges(
  target: GoodsCategory,
  values: CategoryFormValues,
  skus: DefaultSkuRow[],
): UpdateGoodsCategoryInput {
  const changes: UpdateGoodsCategoryInput = {};

  const nextName = values.name.trim();
  if (nextName !== target.name) {
    changes.name = nextName;
  }

  const nextSort = normalizeSortOrder(values.sort_order);
  if (nextSort !== (target.sort_order ?? null)) {
    changes.sort_order = nextSort;
  }

  const nextUnit = values.stat_unit?.trim() || null;
  if (nextUnit !== (target.stat_unit ?? null)) {
    changes.stat_unit = nextUnit;
  }

  if (target.node_type === 'goods') {
    const nextSkus = normalizeDefaultSkus(skus);
    if (!sameDefaultSkus(target.default_skus, nextSkus)) {
      changes.default_skus = nextSkus;
    }
  }

  return changes;
}
