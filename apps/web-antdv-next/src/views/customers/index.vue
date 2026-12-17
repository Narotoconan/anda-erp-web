<script setup lang="ts">
import type { CustomerAction } from './model';

import type { Customer, CustomerFilters } from '#/api';

import { Page } from '@vben/common-ui';
import { Plus } from '@vben/icons';
import { useUserStore } from '@vben/stores';

import { Button, Tooltip } from 'antdv-next';

import { useVbenForm } from '#/adapter/form';
import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { getCustomerApi, getCustomersApi } from '#/api';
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

import CustomerDialog from './customer-dialog.vue';
import { customerTypeLabels } from './model';
import { searchFields } from './schema';

defineOptions({ name: 'Customers' });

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
} = useEntityList<Customer, CustomerFilters, CustomerAction>({
  fetchPage: getCustomersApi,
  fetchDetail: getCustomerApi,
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

const [Grid, gridApi] = useVbenVxeGrid<Customer>({
  gridClass: 'px-4 pb-5 pt-2 md:px-5',
  tableTitle: '客户管理',
  gridOptions: {
    id: 'customers',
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
        title: '客户名称',
        minWidth: 160,
        align: 'left',
        showOverflow: 'tooltip',
      },
      {
        field: 'code',
        title: '客户编码',
        width: 120,
        align: 'left',
      },
      {
        field: 'customer_type',
        title: '客户类型',
        width: 145,
        slots: { default: 'customerType' },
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
              正在加载客户资料…
            </span>
            <Button v-if="allowed" type="primary" @click="open('create')">
              <template #icon><Plus class="size-4" /></template>
              新建客户
            </Button>
          </template>
          <template #customerType="{ row }">
            <span
              class="erp-body inline-flex items-center gap-1.5 rounded-full px-3 py-1 align-middle"
              :class="
                row.customer_type === 'organization'
                  ? 'bg-blue-50 text-blue-800 dark:bg-blue-400/15 dark:text-blue-200'
                  : 'bg-teal-50 text-teal-800 dark:bg-teal-400/15 dark:text-teal-200'
              "
            >
              <svg
                aria-hidden="true"
                class="size-4 shrink-0"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path
                  v-if="row.customer_type === 'organization'"
                  d="M2 17.5h16M4 17.5V4a1.5 1.5 0 0 1 1.5-1.5H12v15M12 8h3a1 1 0 0 1 1 1v8.5M7 6h2m-2 3h2m-2 3h2M8 17.5V15"
                />
                <g v-else>
                  <circle cx="10" cy="6.25" r="3.5" />
                  <path d="M3.5 17c.3-3.2 2.7-5 6.5-5s6.2 1.8 6.5 5" />
                </g>
              </svg>
              <span class="font-medium">{{
                customerTypeLabels[row.customer_type]
              }}</span>
            </span>
          </template>
          <template #contacts="{ row }">
            <ul
              v-if="row.contacts.length"
              class="grid w-full grid-cols-3 gap-x-3.5"
              aria-label="联系人"
            >
              <li
                v-for="(contact, index) in row.contacts"
                :key="index"
                class="min-w-0"
                :class="{
                  'col-span-3': row.contacts.length === 1,
                  'col-span-2': row.contacts.length === 2 && index === 1,
                }"
              >
                <Tooltip
                  :trigger="['hover', 'focus']"
                  :title="
                    [contact.name, contact.description, contact.contact_info]
                      .filter(Boolean)
                      .join(' · ')
                  "
                >
                  <div
                    tabindex="0"
                    class="rounded-lg focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <ContactItem :contact="contact" :index="index" />
                  </div>
                </Tooltip>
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
              entity-name="客户"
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
    <CustomerDialog
      v-if="dialog"
      v-bind="dialog"
      @close="closeDialog"
      @review="open('view', $event)"
      @refresh="load($event)"
    />
  </Page>
</template>
