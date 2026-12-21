<script setup lang="ts">
import type {
  CategoryAction,
  CategoryNodeMeta,
  CategoryTableRow,
} from './model';

import type {
  GoodsCategory,
  GoodsCategoryFilters,
  GoodsCategoryTreeNode,
} from '#/api';

import {
  computed,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  shallowRef,
  watch,
} from 'vue';

import { Page } from '@vben/common-ui';
import { Plus } from '@vben/icons';
import { useAccessStore, useUserStore } from '@vben/stores';

import { Button, Tooltip } from 'antdv-next';

import { useVbenForm } from '#/adapter/form';
import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { getGoodsCategoriesApi, getGoodsCategoryApi } from '#/api';
import { ApiErrorCode, getApiErrorCode } from '#/api/error-codes';
import TableEmptyState from '#/components/table/table-empty-state.vue';
import TableStatusCell from '#/components/table/table-status-cell.vue';
import {
  responsiveRightFixed,
  searchFormBaseOptions,
} from '#/composables/use-entity-list';
import { cleanFilters } from '#/utils/filters';
import { isAdminRole } from '#/utils/roles';

import CategoryDialog from './category-dialog.vue';
import {
  collectExpandableIds,
  flattenVisibleCategoryRows,
  indexCategoryTree,
} from './model';
import NodeTypeBadge from './node-type-badge.vue';
import { searchFields } from './schema';

defineOptions({ name: 'GoodsCategories' });

interface ActiveDialog {
  action: CategoryAction;
  hasChildren?: boolean;
  meta?: CategoryNodeMeta;
  parentLabel?: string;
  parentNode?: GoodsCategory;
  target?: GoodsCategory;
}

const access = useAccessStore();
const userStore = useUserStore();

const forbidden = shallowRef(false);
const allowed = computed(
  () => isAdminRole(userStore.userRoles) && !forbidden.value,
);

const treeNodes = shallowRef<GoodsCategoryTreeNode[]>([]);
const loading = shallowRef(true);
const failed = shallowRef(false);
const opening = shallowRef(false);
const filters = shallowRef<Partial<GoodsCategoryFilters>>({});
const hasFilters = computed(() => Object.keys(filters.value).length > 0);

const expandedIds = shallowRef<Set<string>>(new Set());
const focusedId = shallowRef<string>();
const hiddenTarget = shallowRef<{ id: string; name: string }>();
const codeColumnVisible = shallowRef(false);

const dialog = shallowRef<ActiveDialog>();
const dialogKey = computed(() =>
  dialog.value
    ? `${dialog.value.action}:${dialog.value.target?.id ?? dialog.value.parentNode?.id ?? 'new'}`
    : '',
);

const nodeIndex = computed(() => indexCategoryTree(treeNodes.value));
const expandableIds = computed(() => collectExpandableIds(treeNodes.value));
const allExpanded = computed(
  () =>
    expandableIds.value.length > 0 &&
    expandableIds.value.every((id) => expandedIds.value.has(id)),
);
const visibleRows = computed(() =>
  flattenVisibleCategoryRows(
    treeNodes.value,
    expandedIds.value,
    nodeIndex.value,
    filters.value,
    hasFilters.value,
  ),
);

const hiddenTargetNotice = computed(() =>
  hiddenTarget.value
    ? `已保存「${hiddenTarget.value.name}」，但当前筛选条件未包含该类目。`
    : undefined,
);

let treeController: AbortController | undefined;
let detailController: AbortController | undefined;
let hasInitializedTree = false;

const [Search, searchApi] = useVbenForm({
  ...searchFormBaseOptions,
  wrapperClass: 'grid-cols-1 md:grid-cols-[2fr_1fr_auto]',
  schema: searchFields(),
  handleSubmit: (values) => submitFilters(values),
  async handleReset() {
    await resetFilters();
  },
});

const [Grid, gridApi] = useVbenVxeGrid<CategoryTableRow>({
  gridClass: 'px-4 pb-5 pt-2 md:px-5',
  tableTitle: '货物类目管理',
  gridOptions: {
    id: 'goods-categories',
    toolbarConfig: { refreshOptions: { queryMethod: () => loadTree() } },
    height: 'auto',
    size: 'medium',
    pagerConfig: { enabled: false },
    rowConfig: { keyField: 'id', isHover: true },
    rowClassName: ({ row }: { row: CategoryTableRow }) =>
      focusedId.value === row.id ? 'category-row-focused' : '',
    cellConfig: { height: 58 },
    headerCellConfig: { height: 48 },
    columns: [
      {
        field: 'name',
        title: '类目名称',
        minWidth: 320,
        align: 'left',
        showOverflow: false,
        className: 'category-name-col',
        slots: { default: 'name' },
      },
      {
        field: 'code',
        title: '类目编码',
        width: 240,
        align: 'left',
        visible: false,
        showOverflow: 'tooltip',
        slots: { default: 'code' },
      },
      {
        field: 'node_type',
        title: '节点类型',
        width: 140,
        align: 'center',
        slots: { default: 'node_type' },
      },
      {
        field: 'status',
        title: '状态',
        width: 126,
        align: 'center',
        slots: { default: 'status' },
      },
      {
        field: 'actions',
        title: '操作',
        fixed: responsiveRightFixed(),
        width: allowed.value ? 276 : 112,
        slots: { default: 'actions' },
      },
    ],
  },
  gridEvents: {
    custom: () => syncCodeColumnVisible(),
  },
});

function syncCodeColumnVisible() {
  codeColumnVisible.value = Boolean(
    gridApi.grid?.getColumnByField?.('code')?.visible,
  );
}

watch(visibleRows, (rows) => {
  gridApi.setGridOptions({ data: rows });
});

function expandAncestorsOf(id: string) {
  const meta = nodeIndex.value.get(id);
  if (!meta) return;
  const next = new Set(expandedIds.value);
  for (const ancestor of meta.ancestors) {
    next.add(ancestor.id);
  }
  expandedIds.value = next;
}

function toggleExpand(id: string) {
  const next = new Set(expandedIds.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  expandedIds.value = next;
}

function toggleExpandAll() {
  expandedIds.value = allExpanded.value
    ? new Set()
    : new Set(expandableIds.value);
}

async function fetchDetailById(id: string): Promise<GoodsCategory | undefined> {
  detailController?.abort();
  const controller = new AbortController();
  detailController = controller;
  const token = access.accessToken;
  opening.value = true;
  try {
    const detail = await getGoodsCategoryApi(id, controller.signal);
    if (controller.signal.aborted || token !== access.accessToken)
      return undefined;
    return detail;
  } catch (error) {
    if (controller.signal.aborted || token !== access.accessToken)
      return undefined;
    const code = getApiErrorCode(error);
    if (
      code === ApiErrorCode.ResourceNotFound ||
      code === ApiErrorCode.Forbidden
    ) {
      await loadTree();
    }
    return undefined;
  } finally {
    if (!controller.signal.aborted) {
      opening.value = false;
    }
  }
}

async function loadTree(options?: { focusId?: string; focusName?: string }) {
  if (forbidden.value) return;
  detailController?.abort();
  opening.value = false;
  treeController?.abort();
  const controller = new AbortController();
  treeController = controller;
  const token = access.accessToken;
  loading.value = true;
  failed.value = false;
  gridApi.setGridOptions({ loading: true, data: [] });

  try {
    const data = await getGoodsCategoriesApi(
      hasFilters.value ? filters.value : undefined,
      controller.signal,
    );
    if (controller.signal.aborted || token !== access.accessToken) return;

    treeNodes.value = data;
    const nextIndex = indexCategoryTree(data);
    const expandable = collectExpandableIds(data);

    if (hasFilters.value) {
      expandedIds.value = new Set(expandable);
    } else if (hasInitializedTree) {
      const retained = new Set<string>();
      for (const id of expandedIds.value) {
        if (nextIndex.has(id)) retained.add(id);
      }
      expandedIds.value = retained;
    } else {
      hasInitializedTree = true;
      expandedIds.value = new Set(data.map((item) => item.id));
    }

    const focusId = options?.focusId;
    if (focusId) {
      if (nextIndex.has(focusId)) {
        hiddenTarget.value = undefined;
        focusedId.value = focusId;
        expandAncestorsOf(focusId);
      } else if (options?.focusName && hasFilters.value) {
        hiddenTarget.value = { id: focusId, name: options.focusName };
      }
    } else {
      hiddenTarget.value = undefined;
      if (focusedId.value && !nextIndex.has(focusedId.value)) {
        focusedId.value = undefined;
      }
    }

    gridApi.setGridOptions({ data: visibleRows.value });
    syncCodeColumnVisible();
  } catch (error) {
    if (controller.signal.aborted || token !== access.accessToken) return;
    failed.value = true;
    forbidden.value = getApiErrorCode(error) === ApiErrorCode.Forbidden;
    treeNodes.value = [];
    gridApi.setGridOptions({ data: [] });
  } finally {
    if (!controller.signal.aborted) {
      loading.value = false;
      gridApi.setLoading(false);
    }
  }
}

function submitFilters(values: Record<string, any>) {
  hiddenTarget.value = undefined;
  filters.value = cleanFilters(values) as Partial<GoodsCategoryFilters>;
  return loadTree();
}

async function resetFilters(focusAfterReset?: string) {
  await searchApi.reset();
  filters.value = {};
  hiddenTarget.value = undefined;
  await loadTree({ focusId: focusAfterReset });
}

function clearHiddenTargetFilter() {
  const id = hiddenTarget.value?.id;
  void resetFilters(id);
}

async function openView(id: string, allowReplace = false) {
  if (dialog.value && !allowReplace) return;
  const detail = await fetchDetailById(id);
  if (detail) {
    focusedId.value = detail.id;
    dialog.value = {
      action: 'view',
      target: detail,
      meta: nodeIndex.value.get(detail.id),
    };
  }
}

function openCreateRoot() {
  if (!allowed.value || dialog.value) return;
  dialog.value = { action: 'createRoot' };
}

async function openCreateChildFromRow(row: CategoryTableRow) {
  if (!allowed.value || dialog.value || !row.canAddChild) return;
  const detail = await fetchDetailById(row.id);
  if (!detail) return;
  if (detail.node_type !== 'category' || detail.status !== 'enabled') {
    await loadTree();
    return;
  }
  dialog.value = { action: 'createChild', parentNode: detail };
}

function openCreateChildFromDetail(parent: GoodsCategory) {
  if (!allowed.value) return;
  dialog.value = { action: 'createChild', parentNode: parent };
}

function buildParentLabel(id: string) {
  const meta = nodeIndex.value.get(id);
  const parent =
    meta && meta.ancestors.length > 0
      ? meta.ancestors[meta.ancestors.length - 1]
      : undefined;
  return parent ? `${parent.name}（${parent.code}）` : undefined;
}

async function openEditFromRow(row: CategoryTableRow) {
  if (!allowed.value || dialog.value) return;
  const detail = await fetchDetailById(row.id);
  if (!detail) return;
  dialog.value = {
    action: 'edit',
    target: detail,
    parentLabel: buildParentLabel(detail.id),
  };
}

function openEditFromDetail(detail: GoodsCategory) {
  if (!allowed.value) return;
  dialog.value = {
    action: 'edit',
    target: detail,
    parentLabel: buildParentLabel(detail.id),
  };
}

function toCategoryStub(row: CategoryTableRow): GoodsCategory {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    node_type: row.node_type,
    status: row.status,
    parent_id: row.parentId,
    sort_order: null,
    stat_unit: null,
    default_skus: [],
    created_at: '',
    updated_at: '',
  };
}

function openStatus(row: CategoryTableRow, next: 'disabled' | 'enabled') {
  if (!allowed.value || dialog.value) return;
  if (next === 'enabled' && row.hasDisabledAncestor) return;
  dialog.value = {
    action: next === 'enabled' ? 'enable' : 'disable',
    target: toCategoryStub(row),
  };
}

function openDelete(row: CategoryTableRow) {
  if (!allowed.value || dialog.value || row.status !== 'disabled') return;
  dialog.value = {
    action: 'delete',
    target: toCategoryStub(row),
    hasChildren: row.hasChildren,
  };
}

function closeDialog() {
  dialog.value = undefined;
}

function handleSaved(category: GoodsCategory) {
  void loadTree({ focusId: category.id, focusName: category.name });
}

function handleDeleted(_deletedId: string, parentId: null | string) {
  void loadTree({ focusId: parentId ?? undefined });
}

function handleDialogRefresh(focusId?: string) {
  void loadTree({ focusId });
}

function handleReview(id: string) {
  void openView(id, true);
}

onMounted(() => void loadTree());

onDeactivated(() => {
  detailController?.abort();
  opening.value = false;
  closeDialog();
});

onBeforeUnmount(() => {
  treeController?.abort();
  detailController?.abort();
});
</script>

<template>
  <Page auto-content-height>
    <div class="flex h-full flex-col gap-4 pb-2">
      <div class="erp-search-card shrink-0 px-4 pt-5 pb-1 md:px-5">
        <Search />
      </div>

      <div
        v-if="hiddenTargetNotice"
        class="erp-body flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300/60 bg-amber-50 px-4 py-2.5 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-200"
        role="status"
      >
        <span>{{ hiddenTargetNotice }}</span>
        <Button
          type="link"
          size="small"
          class="shrink-0 px-1"
          @click="clearHiddenTargetFilter"
        >
          清除筛选
        </Button>
      </div>

      <div class="erp-list-card min-h-80 flex-1 overflow-hidden">
        <Grid class="h-full">
          <template #toolbar-tools>
            <span
              v-if="opening"
              class="erp-body text-muted-foreground mr-3"
              role="status"
            >
              正在加载类目资料…
            </span>
            <Button
              v-if="expandableIds.length > 0"
              class="mr-2"
              @click="toggleExpandAll"
            >
              {{ allExpanded ? '全部收起' : '全部展开' }}
            </Button>
            <Button v-if="allowed" type="primary" @click="openCreateRoot">
              <template #icon><Plus class="size-4" /></template>
              新建一级分类
            </Button>
          </template>

          <template #name="{ row }">
            <div class="category-tree-cell flex min-w-0 flex-1 items-center">
              <span
                v-if="row.depth > 1"
                aria-hidden="true"
                class="tree-guides flex shrink-0 self-stretch"
              >
                <span
                  v-for="(hasNext, level) in row.ancestorHasNext"
                  :key="level"
                  class="tree-guide-slot"
                >
                  <svg
                    v-if="hasNext"
                    class="tree-guide-svg"
                    viewBox="0 0 22 58"
                    preserveAspectRatio="none"
                  >
                    <path class="tree-line-trunk" d="M 11 -0.5 V 58.5" />
                  </svg>
                </span>
                <span class="tree-guide-slot">
                  <svg
                    class="tree-guide-svg"
                    viewBox="0 0 22 58"
                    preserveAspectRatio="none"
                  >
                    <path
                      v-if="!row.isLast"
                      class="tree-line-trunk"
                      d="M 11 -0.5 V 58.5"
                    />
                    <path
                      class="tree-line-branch"
                      :d="
                        row.isLast
                          ? `M 11 -0.5 V 22 Q 11 29 18 29 H ${row.hasChildren ? 21 : 24}`
                          : `M 11 22 Q 11 29 18 29 H ${row.hasChildren ? 21 : 24}`
                      "
                    />
                  </svg>
                </span>
              </span>

              <span
                class="tree-parent-stem inline-flex shrink-0 items-center justify-center self-stretch"
                :class="{
                  'has-stem-width': row.hasChildren || row.depth === 1,
                }"
              >
                <svg
                  v-if="row.expanded"
                  aria-hidden="true"
                  class="tree-guide-svg"
                  viewBox="0 0 22 58"
                  preserveAspectRatio="none"
                >
                  <path class="tree-line-trunk" d="M 11 39 V 58.5" />
                </svg>
                <button
                  v-if="row.hasChildren"
                  type="button"
                  class="tree-toggle-btn text-muted-foreground hover:bg-foreground/[0.08] hover:text-foreground relative z-10 inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent transition-transform focus-visible:outline-2 focus-visible:outline-primary"
                  :aria-expanded="row.expanded"
                  :aria-label="
                    row.expanded ? `收起 ${row.name}` : `展开 ${row.name}`
                  "
                  @click.stop="toggleExpand(row.id)"
                >
                  <svg
                    aria-hidden="true"
                    class="size-3.5 transition-transform duration-150"
                    :class="{ 'rotate-90': row.expanded }"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <path d="m6 3.5 4.5 4.5L6 12.5" />
                  </svg>
                </button>
                <span
                  v-else-if="row.depth === 1"
                  aria-hidden="true"
                  class="inline-block size-5 shrink-0"
                ></span>
              </span>

              <span
                aria-hidden="true"
                class="mr-2 ml-1.5 inline-flex size-7 shrink-0 items-center justify-center rounded-lg"
                :class="
                  row.node_type === 'category'
                    ? 'bg-amber-500/12 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300'
                    : 'bg-teal-500/12 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300'
                "
              >
                <svg
                  class="size-4"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path
                    v-if="row.node_type === 'category'"
                    d="M2.5 5.75A1.75 1.75 0 0 1 4.25 4h3.2c.46 0 .9.22 1.18.6l.87 1.15c.28.38.72.6 1.18.6h5.07A1.75 1.75 0 0 1 17.5 8.1v6.15A1.75 1.75 0 0 1 15.75 16H4.25a1.75 1.75 0 0 1-1.75-1.75v-8.5Z"
                  />
                  <g v-else>
                    <path
                      d="M10 2.75 16.5 6.2v7.6L10 17.25 3.5 13.8V6.2L10 2.75Z"
                    />
                    <path d="M10 10v7.25M16.5 6.2 10 10 3.5 6.2" />
                  </g>
                </svg>
              </span>

              <button
                type="button"
                class="erp-body hover:text-primary min-w-0 truncate border-0 bg-transparent p-0 text-left transition-colors focus-visible:outline-2 focus-visible:outline-primary"
                :class="[
                  row.matched ? 'font-semibold' : 'font-medium',
                  row.status === 'disabled'
                    ? 'text-muted-foreground'
                    : 'text-foreground',
                ]"
                :title="row.name"
                @click="openView(row.id)"
              >
                {{ row.name }}
              </button>

              <span
                v-if="row.codeMatched && !codeColumnVisible"
                class="erp-caption bg-foreground/[0.06] text-muted-foreground ml-2 shrink-0 rounded-md px-2 py-0.5 tabular-nums"
              >
                {{ row.code }}
              </span>
            </div>
          </template>

          <template #code="{ row }">
            <span
              class="tabular-nums"
              :class="row.status === 'disabled' ? 'text-muted-foreground' : ''"
            >
              {{ row.code }}
            </span>
          </template>

          <template #node_type="{ row }">
            <NodeTypeBadge :node-type="row.node_type" compact />
          </template>

          <template #status="{ row }">
            <Tooltip
              v-if="
                allowed && row.status === 'disabled' && row.hasDisabledAncestor
              "
              title="上级类目已停用，请先启用上级类目"
            >
              <span class="inline-flex">
                <TableStatusCell
                  :status="row.status"
                  :editable="allowed"
                  disabled
                  :label="`${row.name} · 状态`"
                />
              </span>
            </Tooltip>
            <TableStatusCell
              v-else
              :status="row.status"
              :editable="allowed"
              :disabled="!!dialog"
              :label="`${row.name} · 状态`"
              @toggle="openStatus(row, $event)"
            />
          </template>

          <template #actions="{ row }">
            <div
              class="grid items-center justify-items-center gap-1"
              :class="{
                'grid-cols-[64px_44px_64px_44px]': allowed,
              }"
            >
              <Button type="link" size="small" @click="openView(row.id)">
                查看详情
              </Button>
              <template v-if="allowed">
                <Button type="link" size="small" @click="openEditFromRow(row)">
                  编辑
                </Button>
                <Button
                  v-if="row.canAddChild"
                  type="link"
                  size="small"
                  @click="openCreateChildFromRow(row)"
                >
                  新增下级
                </Button>
                <span v-else aria-hidden="true"></span>
                <Button
                  v-if="row.status === 'disabled'"
                  type="link"
                  size="small"
                  danger
                  @click="openDelete(row)"
                >
                  删除
                </Button>
              </template>
            </div>
          </template>

          <template #empty>
            <div class="flex flex-col items-center gap-2">
              <TableEmptyState
                entity-name="货物类目"
                :loading="loading"
                :forbidden="forbidden"
                :failed="failed"
                :filtered="hasFilters"
                @retry="loadTree()"
              />
              <Button
                v-if="!loading && !failed && !forbidden && hasFilters"
                type="link"
                size="small"
                @click="resetFilters()"
              >
                清空筛选
              </Button>
            </div>
          </template>
        </Grid>
      </div>
    </div>

    <CategoryDialog
      v-if="dialog"
      :key="dialogKey"
      v-bind="dialog"
      :allowed="allowed"
      :is-filtered="hasFilters"
      @close="closeDialog"
      @saved="handleSaved"
      @deleted="handleDeleted"
      @refresh="handleDialogRefresh"
      @review="handleReview"
      @edit="openEditFromDetail"
      @create-child="openCreateChildFromDetail"
      @select-node="openView($event.id, true)"
    />
  </Page>
</template>

<style scoped>
.tree-toggle-btn:active {
  transform: scale(0.92);
}

:deep(.category-row-focused) {
  background-color: hsl(var(--primary) / 7%);
}

/* 穿透 VXE 单元格上下内边距与内部 wrapper，保证树形竖线跨行无缝贯通。 */
:deep(.vxe-body--column.category-name-col) {
  padding-top: 0;
  padding-bottom: 0;
}

:deep(.vxe-body--column.category-name-col.is--pg-top > .vxe-cell),
:deep(.vxe-body--column.category-name-col.is--pg-bottom > .vxe-cell),
:deep(.vxe-body--column.category-name-col > .vxe-cell) {
  display: flex;
  align-items: stretch;
  height: 100%;
  min-height: 58px;
  padding-top: 0;
  padding-bottom: 0;
  overflow: visible;
}

:deep(.vxe-body--column.category-name-col > .vxe-cell > .vxe-cell--wrapper) {
  display: flex;
  flex: 1;
  align-items: stretch;
  min-width: 0;
  height: 100%;
}

.category-tree-cell {
  --category-tree-line: color-mix(
    in srgb,
    hsl(var(--foreground)) 32%,
    hsl(var(--card))
  );
  --category-tree-line-active: color-mix(
    in srgb,
    hsl(var(--primary)) 75%,
    hsl(var(--card))
  );

  height: 100%;
  min-height: 58px;
}

.tree-guide-slot {
  position: relative;
  flex-shrink: 0;
  align-self: stretch;
  width: 22px;
}

.tree-guide-svg {
  position: absolute;
  inset: 0;
  width: 22px;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}

.tree-line-trunk,
.tree-line-branch {
  fill: none;
  stroke: var(--category-tree-line);
  stroke-width: 1.5;
  vector-effect: non-scaling-stroke;
}

.tree-line-branch {
  stroke-linecap: round;
  transition: stroke 140ms ease;
}

:deep(.vxe-body--row:hover) .tree-line-branch,
:deep(.vxe-body--row.row--hover) .tree-line-branch {
  stroke: var(--category-tree-line-active);
}

.tree-parent-stem {
  position: relative;
}

.tree-parent-stem.has-stem-width {
  width: 22px;
}

@media (prefers-reduced-motion: reduce) {
  .tree-toggle-btn:active {
    transform: none;
  }
}
</style>
