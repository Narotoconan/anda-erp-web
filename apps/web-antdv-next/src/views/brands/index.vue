<script setup lang="ts">
import type { BrandAction } from './model';

import type { Brand, BrandFilters } from '#/api';

import { Page } from '@vben/common-ui';
import { Plus } from '@vben/icons';
import { useUserStore } from '@vben/stores';

import { Button } from 'antdv-next';

import { useVbenForm } from '#/adapter/form';
import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { getBrandApi, getBrandsApi } from '#/api';
import TableEmptyState from '#/components/table/table-empty-state.vue';
import TableStatusCell from '#/components/table/table-status-cell.vue';
import {
  defaultListPageSizes,
  responsiveRightFixed,
  searchFormBaseOptions,
  useEntityList,
} from '#/composables/use-entity-list';
import { formatApiTime } from '#/utils/format-api-time';
import { isAdminRole } from '#/utils/roles';

import BrandDialog from './brand-dialog.vue';
import { searchFields } from './schema';

defineOptions({ name: 'Brands' });

const userStore = useUserStore();
const {
  allowed,
  bindGrid,
  closeDialog,
  dialog,
  failed,
  forbidden,
  hasFilters,
  load,
  loading,
  onPageChange,
  open,
  opening,
  resetFilters,
  submitFilters,
} = useEntityList<Brand, BrandFilters, BrandAction>({
  fetchPage: getBrandsApi,
  fetchDetail: getBrandApi,
  canWrite: () => isAdminRole(userStore.userRoles),
  canOpen: (action, target, ctx) =>
    (action === 'view' || ctx.allowed) &&
    (action !== 'delete' || target?.status === 'disabled'),
  canOpenDetail: (action, _target, ctx) => action === 'view' || ctx.allowed,
});

const [Search, searchApi] = useVbenForm({
  ...searchFormBaseOptions,
  wrapperClass: 'grid-cols-1 md:grid-cols-[2fr_1fr_auto]',
  schema: searchFields(),
  handleSubmit: (values) => submitFilters(values),
  async handleReset() {
    await resetFilters(() => searchApi.reset());
  },
});

const [Grid, gridApi] = useVbenVxeGrid<Brand>({
  gridClass: 'px-4 pb-5 pt-2 md:px-5',
  tableTitle: '品牌管理',
  gridOptions: {
    id: 'brands',
    toolbarConfig: { refreshOptions: { queryMethod: () => load() } },
    height: 'auto',
    size: 'medium',
    rowConfig: { keyField: 'id', isHover: true },
    cellConfig: { height: 62 },
    headerCellConfig: { height: 48 },
    pagerConfig: { pageSize: 20, pageSizes: defaultListPageSizes },
    columns: [
      {
        field: 'code',
        title: '品牌编码',
        width: 120,
        align: 'left',
      },
      {
        field: 'name',
        title: '品牌名称',
        width: 220,
        align: 'left',
        showOverflow: 'tooltip',
      },
      {
        field: 'company_name',
        title: '品牌企业名称',
        minWidth: 270,
        align: 'left',
        showOverflow: 'tooltip',
        formatter: ({ cellValue }: { cellValue?: string }) => cellValue || '—',
      },
      {
        field: 'status',
        title: '状态',
        width: 126,
        slots: { default: 'status' },
      },
      {
        field: 'created_at',
        title: '创建时间',
        width: 200,
        formatter: ({ cellValue }: { cellValue: string }) =>
          formatApiTime(cellValue),
      },
      {
        field: 'actions',
        title: '操作',
        fixed: responsiveRightFixed(),
        width: allowed.value ? 236 : 124,
        slots: { default: 'actions' },
      },
    ],
  },
  gridEvents: { pageChange: onPageChange },
});
bindGrid(gridApi);
</script>

<template>
  <Page auto-content-height>
    <div class="flex h-full flex-col gap-4 pb-2">
      <div class="erp-search-card px-4 pt-5 pb-1 md:px-5">
        <Search />
      </div>
      <div class="erp-list-card min-h-80 flex-1 overflow-hidden">
        <Grid class="h-full">
          <template #toolbar-tools>
            <span
              v-if="opening"
              class="erp-body text-muted-foreground mr-3"
              role="status"
            >
              正在加载品牌资料…
            </span>
            <Button v-if="allowed" type="primary" @click="open('create')">
              <template #icon><Plus class="size-4" /></template>
              新建品牌
            </Button>
          </template>
          <template #status="{ row }">
            <TableStatusCell
              :status="row.status"
              :editable="allowed"
              :disabled="!!dialog"
              :label="`${row.name} · 状态`"
              @toggle="open($event === 'enabled' ? 'enable' : 'disable', row)"
            />
          </template>
          <template #actions="{ row }">
            <div
              class="grid items-center justify-items-center gap-1"
              :class="{ 'grid-cols-3': allowed }"
            >
              <Button type="link" size="small" @click="open('view', row)">
                查看详情
              </Button>
              <template v-if="allowed">
                <Button type="link" size="small" @click="open('edit', row)">
                  编辑
                </Button>
                <Button
                  v-if="row.status === 'disabled'"
                  type="link"
                  size="small"
                  danger
                  @click="open('delete', row)"
                >
                  删除
                </Button>
              </template>
            </div>
          </template>
          <template #empty>
            <TableEmptyState
              entity-name="品牌"
              :loading="loading"
              :forbidden="forbidden"
              :failed="failed"
              :filtered="hasFilters"
              @retry="load()"
            />
          </template>
        </Grid>
      </div>
    </div>
    <BrandDialog
      v-if="dialog"
      v-bind="dialog"
      @close="closeDialog"
      @review="open('view', $event)"
      @refresh="load($event)"
    />
  </Page>
</template>
