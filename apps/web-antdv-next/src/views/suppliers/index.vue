<script setup lang="ts">
import type { SupplierAction } from './model';

import type { Supplier, SupplierFilters } from '#/api';

import { Page } from '@vben/common-ui';
import { Plus } from '@vben/icons';
import { useUserStore } from '@vben/stores';

import { Button, Popover, Tooltip } from 'antdv-next';

import { useVbenForm } from '#/adapter/form';
import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { getSupplierApi, getSuppliersApi } from '#/api';
import TableEmptyState from '#/components/table/table-empty-state.vue';
import TableStatusCell from '#/components/table/table-status-cell.vue';
import {
  defaultListPageSizes,
  responsiveRightFixed,
  searchFormBaseOptions,
  useEntityList,
} from '#/composables/use-entity-list';
import ContactItem from '#/forms/contact-item.vue';
import { isAdminRole } from '#/utils/roles';

import { searchFields } from './schema';
import SourceBadge from './source-badge.vue';
import SupplierDialog from './supplier-dialog.vue';

defineOptions({ name: 'Suppliers' });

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
} = useEntityList<Supplier, SupplierFilters, SupplierAction>({
  fetchPage: getSuppliersApi,
  fetchDetail: getSupplierApi,
  canWrite: () => isAdminRole(userStore.userRoles),
  canOpen: (action, target, ctx) =>
    (action === 'view' || ctx.allowed) &&
    (action !== 'delete' || target?.status === 'disabled'),
  canOpenDetail: (action, _target, ctx) => action === 'view' || ctx.allowed,
});

const [Search, searchApi] = useVbenForm({
  ...searchFormBaseOptions,
  wrapperClass: 'grid-cols-1 md:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_auto]',
  schema: searchFields(),
  handleSubmit: (values) => submitFilters(values),
  async handleReset() {
    await resetFilters(() => searchApi.reset());
  },
});

const [Grid, gridApi] = useVbenVxeGrid<Supplier>({
  gridClass: 'px-4 pb-5 pt-2 md:px-5',
  tableTitle: '供应商管理',
  gridOptions: {
    id: 'suppliers',
    toolbarConfig: { refreshOptions: { queryMethod: () => load() } },
    height: 'auto',
    size: 'medium',
    rowConfig: { keyField: 'id', isHover: true },
    cellConfig: { minHeight: 74 },
    virtualYConfig: { enabled: false },
    headerCellConfig: { height: 48 },
    pagerConfig: { pageSize: 20, pageSizes: defaultListPageSizes },
    columns: [
      {
        field: 'name',
        title: '供应商名称',
        minWidth: 180,
        align: 'left',
        showOverflow: 'tooltip',
      },
      {
        field: 'code',
        title: '供应商编号',
        width: 120,
        align: 'left',
      },
      {
        field: 'source',
        title: '来源',
        width: 145,
        slots: { default: 'source' },
      },
      {
        field: 'contacts',
        title: '联系人 / 联系方式',
        width: 546,
        align: 'left',
        showOverflow: false,
        slots: { default: 'contacts' },
      },
      {
        field: 'status',
        title: '状态',
        width: 126,
        slots: { default: 'status' },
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

function visibleContacts(row: Supplier) {
  return row.contacts.length > 3 ? row.contacts.slice(0, 2) : row.contacts;
}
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
              正在加载供应商资料…
            </span>
            <Button v-if="allowed" type="primary" @click="open('create')">
              <template #icon><Plus class="size-4" /></template>
              新建供应商
            </Button>
          </template>

          <template #source="{ row }">
            <SourceBadge
              :source="row.source"
              :platform="row.purchase_platform"
              :shop-url="row.shop_url"
              interactive
            />
          </template>
          <template #contacts="{ row }">
            <ul
              v-if="row.contacts.length"
              class="grid w-full grid-cols-3 items-center gap-x-3.5"
              aria-label="联系人"
            >
              <li
                v-for="(person, index) in visibleContacts(row)"
                :key="index"
                class="min-w-0 overflow-hidden"
                :class="{
                  'col-span-3': row.contacts.length === 1,
                  'col-span-2': row.contacts.length === 2 && index === 1,
                }"
              >
                <Tooltip
                  :trigger="['hover', 'focus']"
                  :title="`${person.name} · ${person.contact_info}`"
                >
                  <div
                    tabindex="0"
                    class="rounded-lg focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <ContactItem :contact="person" :index="index" copyable />
                  </div>
                </Tooltip>
              </li>
              <li
                v-if="row.contacts.length > 3"
                class="flex min-w-0 items-center justify-start"
              >
                <Popover trigger="click" placement="bottomRight">
                  <template #content>
                    <div class="w-80 max-w-[calc(100vw-48px)]">
                      <div class="border-border border-b pb-2.5">
                        <div class="erp-body truncate font-medium">
                          {{ row.name }}
                        </div>
                        <div class="erp-caption text-muted-foreground">
                          全部联系人（共 {{ row.contacts.length }} 位）
                        </div>
                      </div>
                      <ul
                        class="divide-border max-h-[min(420px,70vh)] divide-y overflow-y-auto pt-1"
                      >
                        <li
                          v-for="(person, index) in row.contacts"
                          :key="index"
                          class="py-2.5"
                        >
                          <ContactItem
                            :contact="person"
                            :index="index"
                            detail
                            copyable
                          />
                        </li>
                      </ul>
                    </div>
                  </template>
                  <button
                    type="button"
                    class="erp-body bg-primary/10 text-primary hover:bg-primary/15 inline-flex h-8 cursor-pointer items-center rounded-full border-0 px-3 font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-primary"
                    :aria-label="`查看全部 ${row.contacts.length} 位联系人`"
                  >
                    +{{ row.contacts.length - 2 }} 位（共
                    {{ row.contacts.length }}）
                  </button>
                </Popover>
              </li>
            </ul>
            <span v-else class="text-muted-foreground">—</span>
          </template>
          <template #status="{ row }">
            <TableStatusCell
              :status="row.status"
              :editable="allowed"
              :disabled="!!dialog"
              :label="`${row.name} · ${row.code} · 状态`"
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
              entity-name="供应商"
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
    <SupplierDialog
      v-if="dialog"
      v-bind="dialog"
      @close="closeDialog"
      @review="open('view', $event)"
      @refresh="load($event)"
    />
  </Page>
</template>
