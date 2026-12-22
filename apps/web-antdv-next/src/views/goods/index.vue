<script setup lang="ts">
import type {
  BrandSelectOption,
  GoodsDialogState,
  GoodsSearchFormValues,
  GoodsSkuPanelState,
} from './model';

import type {
  EntityStatus,
  GoodsCategoryOptionNode,
  GoodsCategoryTreeNode,
  GoodsDetail,
  GoodsListItem,
  GoodsSearchFilters,
  GoodsSkuItem,
} from '#/api';

import {
  computed,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  shallowRef,
} from 'vue';

import { Page } from '@vben/common-ui';
import { Plus } from '@vben/icons';
import { useAccessStore, useUserStore } from '@vben/stores';

import { Button, message, Pagination } from 'antdv-next';

import { useVbenForm } from '#/adapter/form';
import {
  getBrandOptionsApi,
  getGoodsCategoriesApi,
  getGoodsCategoryOptionsApi,
  getGoodsSkusApi,
  searchGoodsApi,
} from '#/api';
import { ApiErrorCode, getApiErrorCode } from '#/api/error-codes';
import TableEmptyState from '#/components/table/table-empty-state.vue';
import {
  defaultListPageSizes,
  searchFormBaseOptions,
} from '#/composables/use-entity-list';
import { isAdminRole } from '#/utils/roles';

import GoodsCard from './goods-card.vue';
import GoodsDialog from './goods-dialog.vue';
import {
  buildCategorySelectTree,
  cleanGoodsSearchFilters,
  createInitialSkuPanelState,
  indexCategoryHierarchy,
  indexGoodsNodeNames,
} from './model';
import { searchFields } from './schema';

import '#/adapter/vxe-table.css';

defineOptions({ name: 'Goods' });

const access = useAccessStore();
const userStore = useUserStore();

const forbidden = shallowRef(false);
const allowed = computed(
  () => isAdminRole(userStore.userRoles) && !forbidden.value,
);

const items = shallowRef<GoodsListItem[]>([]);
const total = shallowRef(0);
const page = shallowRef(1);
const pageSize = shallowRef(10);
const loading = shallowRef(true);
const failed = shallowRef(false);

const filters = shallowRef<GoodsSearchFilters>({});
const hasFilters = computed(() => Object.keys(filters.value).length > 0);

const expandedIds = shallowRef<Set<string>>(new Set());
const focusedId = shallowRef<string>();
const skuPanels = shallowRef<Map<string, GoodsSkuPanelState>>(new Map());
const dialog = shallowRef<GoodsDialogState>();
const dialogKey = computed(() =>
  dialog.value
    ? `${dialog.value.action}:${dialog.value.target?.id ?? 'new'}`
    : '',
);

const brandOptions = shallowRef<BrandSelectOption[]>([]);
const brandLoading = shallowRef(false);
const categoryOptions = shallowRef<GoodsCategoryOptionNode[]>([]);
const categoryOptionsLoading = shallowRef(false);
const fullCategoryTree = shallowRef<GoodsCategoryTreeNode[]>([]);

const categorySelectTree = computed(() =>
  buildCategorySelectTree(categoryOptions.value),
);
const goodsNodeNames = computed(() =>
  indexGoodsNodeNames(categoryOptions.value),
);
const categoryHierarchy = computed(() => {
  const source =
    fullCategoryTree.value.length > 0
      ? fullCategoryTree.value
      : categoryOptions.value;
  return indexCategoryHierarchy(source);
});

const openVisibleCount = computed(
  () => items.value.filter((item) => expandedIds.value.has(item.id)).length,
);

const paginationPageSizeOptions = defaultListPageSizes.map(String);

let listController: AbortController | undefined;
let optionsController: AbortController | undefined;
const skuControllers = new Map<string, AbortController>();

const [Search, searchApi] = useVbenForm({
  ...searchFormBaseOptions,
  wrapperClass:
    'grid-cols-1 md:grid-cols-2 xl:grid-cols-[1.5fr_1.15fr_1.3fr_0.85fr_auto]',
  schema: searchFields({
    brandLoading: computed(() => brandLoading.value),
    brandOptions: computed(() => brandOptions.value),
    categoryLoading: computed(() => categoryOptionsLoading.value),
    categoryTree: categorySelectTree,
  }),
  handleSubmit: (values) => submitFilters(values as GoodsSearchFormValues),
  async handleReset() {
    await resetFilters();
  },
});

function abortAllSkuRequests() {
  for (const controller of skuControllers.values()) {
    controller.abort();
  }
  skuControllers.clear();
}

function setSkuPanelState(id: string, next: GoodsSkuPanelState) {
  const updated = new Map(skuPanels.value);
  updated.set(id, next);
  skuPanels.value = updated;
}

async function fetchSkusForGoods(id: string, force = false) {
  const existing = skuPanels.value.get(id);
  if (!force && (existing?.loaded || existing?.loading)) return;

  skuControllers.get(id)?.abort();
  const controller = new AbortController();
  skuControllers.set(id, controller);
  const token = access.accessToken;

  setSkuPanelState(id, {
    items: existing?.items ?? [],
    loading: true,
    loaded: false,
    failed: false,
  });

  try {
    const skus = await getGoodsSkusApi(id, controller.signal);
    if (controller.signal.aborted || token !== access.accessToken) return;
    setSkuPanelState(id, {
      items: skus,
      loading: false,
      loaded: true,
      failed: false,
    });
  } catch {
    if (controller.signal.aborted || token !== access.accessToken) return;
    setSkuPanelState(id, {
      items: [],
      loading: false,
      loaded: false,
      failed: true,
    });
  } finally {
    if (skuControllers.get(id) === controller) {
      skuControllers.delete(id);
    }
  }
}

function toggleExpand(id: string) {
  const next = new Set(expandedIds.value);
  if (next.has(id)) {
    next.delete(id);
    expandedIds.value = next;
    return;
  }
  next.add(id);
  expandedIds.value = next;
  if (focusedId.value && focusedId.value !== id) {
    focusedId.value = undefined;
  }
  void fetchSkusForGoods(id);
}

function collapseAllExpanded() {
  expandedIds.value = new Set();
}

async function loadOptions() {
  optionsController?.abort();
  const controller = new AbortController();
  optionsController = controller;
  const token = access.accessToken;
  brandLoading.value = true;
  categoryOptionsLoading.value = true;

  try {
    const [brandsResult, optionsResult, fullTreeResult] =
      await Promise.allSettled([
        getBrandOptionsApi(controller.signal),
        getGoodsCategoryOptionsApi(controller.signal),
        getGoodsCategoriesApi(undefined, controller.signal),
      ]);
    if (controller.signal.aborted || token !== access.accessToken) return;

    if (brandsResult.status === 'fulfilled') {
      brandOptions.value = brandsResult.value.map((brand) => ({
        value: brand.id,
        label: brand.name,
      }));
    }
    if (optionsResult.status === 'fulfilled') {
      categoryOptions.value = optionsResult.value;
    }
    if (fullTreeResult.status === 'fulfilled') {
      fullCategoryTree.value = fullTreeResult.value;
    }
  } finally {
    if (!controller.signal.aborted) {
      brandLoading.value = false;
      categoryOptionsLoading.value = false;
    }
  }
}

async function loadGoods(
  targetPage = page.value,
  options?: {
    expandId?: string;
    preserveExpanded?: boolean;
  },
) {
  if (forbidden.value) return;
  listController?.abort();
  abortAllSkuRequests();
  const controller = new AbortController();
  listController = controller;
  const token = access.accessToken;

  page.value = targetPage;
  loading.value = true;
  failed.value = false;

  try {
    const data = await searchGoodsApi(
      { page: page.value, page_size: pageSize.value },
      filters.value,
      controller.signal,
    );
    if (controller.signal.aborted || token !== access.accessToken) return;

    const lastPage = Math.max(1, data.total_pages);
    if (page.value > lastPage) {
      await loadGoods(lastPage, options);
      return;
    }

    items.value = data.items;
    total.value = data.total;
    skuPanels.value = new Map();

    const visibleIds = new Set(data.items.map((item) => item.id));
    if (options?.expandId && visibleIds.has(options.expandId)) {
      expandedIds.value = new Set([options.expandId]);
      focusedId.value = options.expandId;
      void fetchSkusForGoods(options.expandId, true);
    } else if (options?.preserveExpanded) {
      const retained = new Set(
        [...expandedIds.value].filter((id) => visibleIds.has(id)),
      );
      expandedIds.value = retained;
      for (const id of retained) {
        void fetchSkusForGoods(id, true);
      }
    } else {
      expandedIds.value = new Set();
      focusedId.value = undefined;
    }
  } catch (error) {
    if (controller.signal.aborted || token !== access.accessToken) return;
    failed.value = true;
    forbidden.value = getApiErrorCode(error) === ApiErrorCode.Forbidden;
    items.value = [];
    total.value = 0;
    expandedIds.value = new Set();
    skuPanels.value = new Map();
  } finally {
    if (!controller.signal.aborted) {
      loading.value = false;
    }
  }
}

function submitFilters(values: GoodsSearchFormValues) {
  filters.value = cleanGoodsSearchFilters(values);
  return loadGoods(1);
}

async function resetFilters() {
  await searchApi.reset();
  filters.value = {};
  await loadGoods(1);
}

function handlePageChange(nextPage: number, nextSize: number) {
  const resolvedPage = nextSize === pageSize.value ? nextPage : 1;
  pageSize.value = nextSize;
  void loadGoods(resolvedPage);
}

function handleRefresh() {
  void loadGoods(page.value, { preserveExpanded: true });
}

function openCreate() {
  if (!allowed.value || dialog.value) return;
  if (brandOptions.value.length === 0 || categoryOptions.value.length === 0) {
    void loadOptions();
  }
  dialog.value = { action: 'create' };
}

function openStatusConfirm(item: GoodsListItem, nextStatus: EntityStatus) {
  if (!allowed.value || dialog.value) return;
  dialog.value = {
    action: nextStatus === 'enabled' ? 'enable' : 'disable',
    target: item,
  };
}

function closeDialog() {
  dialog.value = undefined;
}

function handleCreated(goods: GoodsDetail) {
  void loadGoods(1, { expandId: goods.id });
}

async function handleLocateExisting(brandId: string, categoryId: string) {
  await searchApi.reset();
  await searchApi.setValues({
    brand_ids: [brandId],
    goods_category_ids: [categoryId],
  });
  filters.value = {
    brand_ids: [brandId],
    goods_category_ids: [categoryId],
  };
  await loadGoods(1);
  const matched = items.value.find(
    (item) =>
      item.brand.id === brandId && item.goods_category.id === categoryId,
  );
  if (matched) {
    focusedId.value = matched.id;
    expandedIds.value = new Set([matched.id]);
    void fetchSkusForGoods(matched.id, true);
  }
}

function handleStatusUpdated(id: string, status: EntityStatus) {
  items.value = items.value.map((item) =>
    item.id === id ? { ...item, status } : item,
  );
  if (filters.value.status && filters.value.status !== status) {
    void loadGoods(page.value, { preserveExpanded: true });
  }
}

function resolveHierarchyPath(item: GoodsListItem) {
  return (
    categoryHierarchy.value.get(item.goods_category.id) ??
    item.goods_category.name
  );
}

function handleViewDetail(item: GoodsListItem) {
  message.info(`货物详情页将在下阶段设计实现（目标档案：${item.code}）`);
}

function handleViewSkuDetail(item: GoodsListItem, sku: GoodsSkuItem) {
  message.info(
    `货物详情页将在下阶段设计实现（目标档案：${item.code} · 规格：${sku.code}）`,
  );
}

onMounted(() => {
  void loadGoods(1);
  void loadOptions();
});

onDeactivated(() => {
  abortAllSkuRequests();
  closeDialog();
});

onBeforeUnmount(() => {
  listController?.abort();
  optionsController?.abort();
  abortAllSkuRequests();
});
</script>

<template>
  <Page auto-content-height>
    <div class="flex h-full flex-col gap-4 pb-2">
      <!-- 搜索卡片 -->
      <div class="erp-search-card shrink-0 px-4 pt-5 pb-1 md:px-5">
        <Search />
      </div>

      <!-- 列表卡片 -->
      <div
        class="erp-list-card flex min-h-80 flex-1 flex-col overflow-hidden px-4 pt-4 pb-5 md:px-5"
      >
        <!-- 工具栏 -->
        <div class="flex flex-wrap items-center justify-between gap-3 pb-4">
          <h1 class="erp-section-title text-foreground m-0">货物管理</h1>

          <div class="flex items-center gap-2">
            <Transition name="goods-chip">
              <Button
                v-if="openVisibleCount > 0"
                class="goods-toolbar-btn"
                @click="collapseAllExpanded"
              >
                收起已展开（{{ openVisibleCount }}）
              </Button>
            </Transition>

            <Button
              v-if="allowed"
              type="primary"
              class="goods-toolbar-btn"
              @click="openCreate"
            >
              <template #icon><Plus class="size-4" /></template>
              新建货物
            </Button>

            <Button
              class="goods-toolbar-icon-btn"
              aria-label="刷新列表"
              title="刷新列表"
              :loading="loading"
              @click="handleRefresh"
            >
              <template #icon>
                <svg
                  class="size-4"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="M16.5 10a6.5 6.5 0 1 1-1.7-4.4" />
                  <path d="M16.5 4v3.5H13" />
                </svg>
              </template>
            </Button>
          </div>
        </div>

        <!-- 主体列表区 -->
        <div class="min-h-0 flex-1 overflow-y-auto">
          <!-- 加载态骨架 -->
          <div
            v-if="loading && items.length === 0"
            class="space-y-2.5"
            role="status"
            aria-label="正在加载货物列表"
          >
            <div
              v-for="idx in 4"
              :key="idx"
              class="goods-list-skeleton h-20 rounded-2xl"
            ></div>
          </div>

          <!-- 异常与空态 -->
          <div
            v-else-if="items.length === 0"
            class="border-border/80 flex min-h-60 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-12 text-center"
          >
            <TableEmptyState
              entity-name="货物"
              :loading="loading"
              :forbidden="forbidden"
              :failed="failed"
              :filtered="hasFilters"
              @retry="loadGoods(page)"
            />
            <Button
              v-if="!loading && !failed && !forbidden && hasFilters"
              type="link"
              size="small"
              @click="resetFilters"
            >
              清空筛选
            </Button>
          </div>

          <!-- 可展开货物卡片列表 -->
          <div v-else class="space-y-2.5 pb-1" aria-label="货物列表">
            <GoodsCard
              v-for="item in items"
              :key="item.id"
              :item="item"
              :hierarchy-path="resolveHierarchyPath(item)"
              :expanded="expandedIds.has(item.id)"
              :sku-state="
                skuPanels.get(item.id) ?? createInitialSkuPanelState()
              "
              :allowed="allowed"
              :status-disabled="!!dialog"
              :focused="focusedId === item.id"
              @toggle-expand="toggleExpand"
              @toggle-status="openStatusConfirm"
              @retry-skus="fetchSkusForGoods($event, true)"
              @view-detail="handleViewDetail"
              @view-sku-detail="handleViewSkuDetail"
            />
          </div>
        </div>

        <!-- 底部分页条 -->
        <div
          v-if="!forbidden"
          class="border-border/70 mt-3 flex flex-wrap items-center justify-between gap-3 border-t pt-3.5"
        >
          <span class="erp-body text-muted-foreground tabular-nums">
            共 {{ total }} 条记录
          </span>
          <Pagination
            :current="page"
            :page-size="pageSize"
            :total="total"
            :page-size-options="paginationPageSizeOptions"
            show-size-changer
            @change="handlePageChange"
          />
        </div>
      </div>
    </div>

    <GoodsDialog
      v-if="dialog"
      :key="dialogKey"
      v-bind="dialog"
      :brand-options="brandOptions"
      :brand-loading="brandLoading"
      :category-tree="categorySelectTree"
      :category-loading="categoryOptionsLoading"
      :category-hierarchy="categoryHierarchy"
      :goods-node-names="goodsNodeNames"
      @close="closeDialog"
      @created="handleCreated"
      @locate-existing="handleLocateExisting"
      @refresh="loadGoods(page, { preserveExpanded: true })"
      @refresh-options="loadOptions"
      @status-updated="handleStatusUpdated"
    />
  </Page>
</template>

<style scoped>
.goods-toolbar-btn {
  height: 36px;
  padding-inline: 16px;
  border-radius: 11px;
  box-shadow: none;
  transition: transform 100ms ease-out;
}

.goods-toolbar-btn:active:not(:disabled) {
  transform: scale(0.97);
}

.goods-toolbar-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border-radius: 11px;
  box-shadow: none;
  transition: transform 100ms ease-out;
}

.goods-toolbar-icon-btn:active:not(:disabled) {
  transform: scale(0.94);
}

.goods-chip-enter-active,
.goods-chip-leave-active {
  transition:
    opacity 180ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
}

.goods-chip-enter-from,
.goods-chip-leave-to {
  opacity: 0;
  transform: translateX(6px) scale(0.95);
}

.goods-list-skeleton {
  background-color: hsl(var(--foreground) / 5%);
  animation: goods-list-pulse 1.2s ease-in-out infinite;
}

@keyframes goods-list-pulse {
  0%,
  100% {
    opacity: 0.45;
  }

  50% {
    opacity: 0.85;
  }
}

@media (prefers-reduced-motion: reduce) {
  .goods-toolbar-btn:active:not(:disabled),
  .goods-toolbar-icon-btn:active:not(:disabled) {
    transform: none;
  }

  .goods-chip-enter-active,
  .goods-chip-leave-active {
    transition: opacity 140ms ease;
  }

  .goods-chip-enter-from,
  .goods-chip-leave-to {
    transform: none;
  }

  .goods-list-skeleton {
    animation: none;
  }
}
</style>
