<script setup lang="ts">
import type { CustomerAction } from './model';

import type { Customer, CustomerFilters } from '#/api';

import {
  computed,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  ref,
  shallowRef,
} from 'vue';

import { Page } from '@vben/common-ui';
import { Plus } from '@vben/icons';
import { useAccessStore, useUserStore } from '@vben/stores';

import { Button, Switch, Tag } from 'antdv-next';

import { useVbenForm } from '#/adapter/form';
import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { getCustomerApi, getCustomersApi } from '#/api';
import { ApiErrorCode, getApiErrorCode } from '#/api/error-codes';
import { statusLabels } from '#/forms/labels';

import CustomerDialog from './customer-dialog.vue';
import { canWrite, customerTypeLabels } from './model';
import { searchFields } from './schema';

defineOptions({ name: 'Customers' });

const access = useAccessStore();
const userStore = useUserStore();
const forbidden = ref(false);
const allowed = computed(
  () => canWrite(userStore.userRoles) && !forbidden.value,
);
const failed = ref(false);
const loading = ref(true);
const filters = shallowRef<CustomerFilters>({});
const dialog = shallowRef<{ action: CustomerAction; target?: Customer }>();
const opening = ref(false);
let page = 1;
let pageSize = 20;
let listRequest: AbortController | undefined;
let detailRequest: AbortController | undefined;

const [Search, searchApi] = useVbenForm({
  commonConfig: { labelWidth: 76, controlClass: 'w-full' },
  wrapperClass: 'grid-cols-1 md:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_auto]',
  schema: searchFields(),
  submitOnEnter: true,
  submitButtonOptions: { content: '查询' },
  handleSubmit(values) {
    const keyword = values.keyword?.trim();
    filters.value = {
      ...(keyword ? { keyword } : {}),
      ...(values.customer_type ? { customer_type: values.customer_type } : {}),
      ...(values.status ? { status: values.status } : {}),
    };
    return load(1);
  },
  async handleReset() {
    await searchApi.reset();
    filters.value = {};
    await load(1);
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
    cellConfig: { minHeight: 62 },
    virtualYConfig: { enabled: false },
    headerCellConfig: { height: 48 },
    pagerConfig: { pageSize, pageSizes: [10, 20, 50, 100] },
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
        minWidth: 360,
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
        fixed: window.matchMedia('(min-width: 768px)').matches
          ? 'right'
          : undefined,
        width: allowed.value ? 236 : 124,
        slots: { default: 'actions' },
      },
    ],
  },
  gridEvents: {
    pageChange({
      currentPage,
      pageSize: size,
    }: {
      currentPage: number;
      pageSize: number;
    }) {
      const next = size === pageSize ? currentPage : 1;
      pageSize = size;
      void load(next);
    },
  },
});

async function load(current = page) {
  if (forbidden.value) return;
  detailRequest?.abort();
  opening.value = false;
  listRequest?.abort();
  const request = new AbortController();
  listRequest = request;
  const token = access.accessToken;
  page = current;
  loading.value = true;
  failed.value = false;
  gridApi.setGridOptions({ loading: true, data: [] });
  try {
    const data = await getCustomersApi(
      { ...filters.value, page, page_size: pageSize },
      request.signal,
    );
    if (request.signal.aborted || token !== access.accessToken) return;
    const last = Math.max(1, data.total_pages);
    if (page > last) {
      await load(last);
      return;
    }
    gridApi.setGridOptions({
      data: data.items,
      pagerConfig: { currentPage: page, pageSize, total: data.total },
    });
  } catch (error) {
    if (request.signal.aborted || token !== access.accessToken) return;
    failed.value = true;
    forbidden.value = getApiErrorCode(error) === ApiErrorCode.Forbidden;
    gridApi.setGridOptions({ pagerConfig: { total: 0 } });
  } finally {
    if (!request.signal.aborted) {
      loading.value = false;
      gridApi.setLoading(false);
    }
  }
}

async function open(action: CustomerAction, target?: Customer) {
  if (
    dialog.value ||
    (action !== 'view' && !allowed.value) ||
    (action === 'delete' && target?.status !== 'disabled')
  )
    return;
  detailRequest?.abort();
  opening.value = false;
  if (!target || !['edit', 'view'].includes(action)) {
    dialog.value = { action, target };
    return;
  }
  const request = new AbortController();
  detailRequest = request;
  opening.value = true;
  const token = access.accessToken;
  try {
    const customer = await getCustomerApi(target.id, request.signal);
    if (request.signal.aborted || token !== access.accessToken) return;
    if (action === 'view' || allowed.value)
      dialog.value = { action, target: customer };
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

function closeDialog() {
  dialog.value = undefined;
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
</script>

<template>
  <Page auto-content-height>
    <div class="flex h-full flex-col gap-4 pb-2">
      <div class="bg-card rounded-[24px] px-4 pt-5 pb-1 md:px-5">
        <Search />
      </div>
      <div
        class="customers-grid bg-card min-h-80 flex-1 overflow-hidden rounded-[24px]"
      >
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
              class="erp-body inline-flex min-w-20 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-0.5 align-middle"
              :class="
                row.customer_type === 'organization'
                  ? 'border-blue-900/10 bg-blue-50/80 text-blue-900 dark:border-blue-300/20 dark:bg-blue-400/10 dark:text-blue-200'
                  : 'border-teal-900/10 bg-teal-50/70 text-teal-900 dark:border-teal-300/20 dark:bg-teal-400/10 dark:text-teal-200'
              "
            >
              <svg
                aria-hidden="true"
                class="size-4 shrink-0 opacity-80"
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
              class="contact-cards"
              aria-label="联系人"
            >
              <li
                v-for="(contact, index) in row.contacts"
                :key="index"
                class="bg-card min-w-0 rounded shadow-[0_2px_6px_rgb(0_0_0/0.08)] dark:shadow-[0_2px_6px_rgb(0_0_0/0.24)]"
              >
                <div
                  v-if="contact.name || contact.description"
                  class="bg-muted flex items-baseline gap-1.5 rounded-t px-2 py-[3px]"
                >
                  <span
                    v-if="contact.name"
                    class="erp-body text-foreground min-w-0 truncate font-medium"
                    :title="contact.name"
                    >{{ contact.name }}</span>
                  <span
                    v-if="contact.description"
                    class="erp-caption text-muted-foreground min-w-0 truncate"
                    :class="{ 'ml-auto': contact.name }"
                    :title="contact.description"
                    >{{ contact.description }}</span>
                </div>
                <span
                  v-if="contact.contact_info"
                  class="erp-body text-foreground block px-2 py-1 break-all whitespace-pre-wrap tabular-nums"
                  >{{ contact.contact_info }}</span>
              </li>
            </ul>
            <span v-else class="text-muted-foreground">—</span>
          </template>
          <template #status="{ row }">
            <Tag
              v-if="!allowed"
              :color="row.status === 'enabled' ? 'green' : 'default'"
            >
              {{ statusLabels[row.status] }}
            </Tag>
            <Switch
              v-else
              :aria-label="`${row.name} · ${row.code} · ${'状态'}`"
              :checked="row.status === 'enabled'"
              checked-children="启用"
              un-checked-children="停用"
              :disabled="!!dialog"
              @change="
                open(row.status === 'enabled' ? 'disable' : 'enable', row)
              "
            />
          </template>
          <template #actions="{ row }">
            <div
              class="flex items-center gap-1"
              :class="{ 'justify-center': !allowed }"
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
            <template v-if="!loading">
              <div v-if="forbidden">你没有查看客户的权限</div>
              <div v-else-if="failed">
                客户列表加载失败
                <Button type="link" @click="load()"> 重试 </Button>
              </div>
              <div v-else>
                {{
                  Object.keys(filters).length
                    ? '没有符合筛选条件的客户'
                    : '暂无客户'
                }}
              </div>
            </template>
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

<style scoped>
.contact-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 140px), 1fr));
  gap: 8px;
  width: 100%;
  max-width: 508px;
  padding: 0;
  margin: 0;
  list-style: none;
}

.contact-cards > li {
  width: 100%;
  max-width: 164px;
}

.customers-grid :deep(.vxe-grid[data-vben-grid] .vxe-toolbar) {
  flex-wrap: wrap;
  height: auto;
  padding-block: 0.5rem 1rem;
}

.customers-grid :deep(.vxe-grid--pager-wrapper) {
  padding-top: 0.75rem;
}

.customers-grid :deep(.vxe-table--render-default) {
  --vxe-ui-table-header-background-color: hsl(var(--muted) / 75%);
  --vxe-ui-table-row-hover-background-color: hsl(var(--primary) / 4%);
}
</style>
