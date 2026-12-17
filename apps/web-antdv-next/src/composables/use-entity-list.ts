import type { CrudAction, EntityStatus, PageParams, PageResult } from '#/api';

import {
  computed,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  shallowRef,
} from 'vue';

import { useAccessStore } from '@vben/stores';

import { ApiErrorCode, getApiErrorCode } from '#/api/error-codes';
import { cleanFilters } from '#/utils/filters';

export const defaultListPageSizes = [10, 20, 50, 100];

export const searchFormBaseOptions = {
  commonConfig: { labelWidth: 76, controlClass: 'w-full' },
  submitOnEnter: true,
  resetButtonOptions: { class: 'erp-reset' },
  submitButtonOptions: { class: 'erp-query', content: '查询' },
} as const;

export function responsiveRightFixed(): 'right' | undefined {
  return window.matchMedia('(min-width: 768px)').matches ? 'right' : undefined;
}

export interface ListGridApi<T> {
  setGridOptions: (options: {
    data?: T[];
    loading?: boolean;
    pagerConfig?: {
      currentPage?: number;
      pageSize?: number;
      total?: number;
    };
  }) => void;
  setLoading: (loading: boolean) => void;
}

export interface EntityListDialog<TAction extends string, TItem> {
  action: TAction;
  target?: TItem;
}

export interface UseEntityListOptions<
  TItem extends { id: string; status?: EntityStatus },
  TFilters extends Record<string, any>,
  TAction extends string = CrudAction,
  TDetail extends TItem = TItem,
> {
  /** 是否允许发起列表请求，默认 `!forbidden.value`。 */
  canLoad?: (ctx: { allowed: boolean; forbidden: boolean }) => boolean;
  /** 打开弹窗前的权限与状态校验。 */
  canOpen?: (
    action: TAction,
    target: TItem | undefined,
    ctx: { allowed: boolean },
  ) => boolean;
  /** 详情拉取后的二次校验，返回 false 时刷新列表而不打开弹窗。 */
  canOpenDetail?: (
    action: TAction,
    target: TDetail,
    ctx: { allowed: boolean },
  ) => boolean;
  /** 判断当前用户是否具备模块写权限（自动与 `!forbidden` 合并为 `allowed`）。 */
  canWrite?: () => boolean;
  /** 拉取单条最新详情，配合 `needsDetail` 使用。 */
  fetchDetail?: (id: string, signal: AbortSignal) => Promise<TDetail>;
  /** 拉取分页列表数据。 */
  fetchPage: (
    params: PageParams & Partial<TFilters>,
    signal: AbortSignal,
  ) => Promise<PageResult<TItem>>;
  /** 初始每页条数，默认 20。 */
  initialPageSize?: number;
  /** 指定哪些动作需要先拉取最新详情，默认对 `edit` / `view` 拉取。 */
  needsDetail?: (action: TAction, target: TItem) => boolean;
  /** 对当前页返回数据做二次过滤或转换。 */
  transformItems?: (items: TItem[]) => TItem[];
}

/** 业务档案分页列表通用控制逻辑：竞态取消、会话校验、越界回退、详情预拉取与缓存页清理。 */
export function useEntityList<
  TItem extends { id: string; status?: EntityStatus },
  TFilters extends Record<string, any>,
  TAction extends string = CrudAction,
  TDetail extends TItem = TItem,
>(options: UseEntityListOptions<TItem, TFilters, TAction, TDetail>) {
  const access = useAccessStore();
  const forbidden = shallowRef(false);
  const allowed = computed(
    () => (options.canWrite ? options.canWrite() : true) && !forbidden.value,
  );
  const failed = shallowRef(false);
  const loading = shallowRef(true);
  const opening = shallowRef(false);
  const filters = shallowRef<Partial<TFilters>>({});
  const dialog = shallowRef<EntityListDialog<TAction, TItem>>();
  const hasFilters = computed(() => Object.keys(filters.value).length > 0);

  let page = 1;
  let pageSize = options.initialPageSize ?? 20;
  let grid: ListGridApi<TItem> | undefined;
  let listRequest: AbortController | undefined;
  let detailRequest: AbortController | undefined;

  function bindGrid(api: ListGridApi<TItem>) {
    grid = api;
  }

  function closeDialog() {
    dialog.value = undefined;
  }

  async function load(current = page) {
    if (
      options.canLoad
        ? !options.canLoad({
            allowed: allowed.value,
            forbidden: forbidden.value,
          })
        : forbidden.value
    )
      return;
    detailRequest?.abort();
    opening.value = false;
    listRequest?.abort();
    const request = new AbortController();
    listRequest = request;
    const token = access.accessToken;
    page = current;
    loading.value = true;
    failed.value = false;
    grid?.setGridOptions({ loading: true, data: [] });
    try {
      const data = await options.fetchPage(
        { ...filters.value, page, page_size: pageSize },
        request.signal,
      );
      if (request.signal.aborted || token !== access.accessToken) return;
      const last = Math.max(1, data.total_pages);
      if (page > last) {
        await load(last);
        return;
      }
      const items = options.transformItems
        ? options.transformItems(data.items)
        : data.items;
      grid?.setGridOptions({
        data: items,
        pagerConfig: { currentPage: page, pageSize, total: data.total },
      });
    } catch (error) {
      if (request.signal.aborted || token !== access.accessToken) return;
      failed.value = true;
      forbidden.value = getApiErrorCode(error) === ApiErrorCode.Forbidden;
      grid?.setGridOptions({ pagerConfig: { total: 0 } });
    } finally {
      if (!request.signal.aborted) {
        loading.value = false;
        grid?.setLoading(false);
      }
    }
  }

  async function open(action: TAction, target?: TItem) {
    if (dialog.value) return;
    if (
      options.canOpen &&
      !options.canOpen(action, target, { allowed: allowed.value })
    )
      return;
    detailRequest?.abort();
    opening.value = false;
    const { fetchDetail } = options;
    const shouldFetch =
      !!target &&
      !!fetchDetail &&
      (options.needsDetail
        ? options.needsDetail(action, target)
        : action === 'edit' || action === 'view');
    if (!shouldFetch || !target || !fetchDetail) {
      dialog.value = { action, target };
      return;
    }
    const request = new AbortController();
    detailRequest = request;
    opening.value = true;
    const token = access.accessToken;
    try {
      const detail = await fetchDetail(target.id, request.signal);
      if (request.signal.aborted || token !== access.accessToken) return;
      if (
        !options.canOpenDetail ||
        options.canOpenDetail(action, detail, { allowed: allowed.value })
      )
        dialog.value = { action, target: detail };
      else await load();
    } catch (error) {
      if (request.signal.aborted || token !== access.accessToken) return;
      const code = getApiErrorCode(error);
      if (
        code === ApiErrorCode.Forbidden ||
        code === ApiErrorCode.ResourceNotFound
      )
        await load();
    } finally {
      if (!request.signal.aborted) opening.value = false;
    }
  }

  function submitFilters(values: Record<string, any>) {
    filters.value = cleanFilters(values) as Partial<TFilters>;
    return load(1);
  }

  async function resetFilters(resetForm: () => Promise<void> | void) {
    await resetForm();
    filters.value = {};
    await load(1);
  }

  function onPageChange({
    currentPage,
    pageSize: size,
  }: {
    currentPage: number;
    pageSize: number;
  }) {
    const next = size === pageSize ? currentPage : 1;
    pageSize = size;
    void load(next);
  }

  onMounted(() => load());
  onDeactivated(() => {
    detailRequest?.abort();
    opening.value = false;
    closeDialog();
  });
  onBeforeUnmount(() => {
    listRequest?.abort();
    detailRequest?.abort();
  });

  return {
    allowed,
    bindGrid,
    closeDialog,
    dialog,
    failed,
    filters,
    forbidden,
    hasFilters,
    load,
    loading,
    onPageChange,
    open,
    opening,
    resetFilters,
    submitFilters,
  };
}
