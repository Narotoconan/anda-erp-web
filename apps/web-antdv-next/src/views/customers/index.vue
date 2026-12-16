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

import { Button, Switch, Tag, Tooltip } from 'antdv-next';

import { useVbenForm } from '#/adapter/form';
import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { getCustomerApi, getCustomersApi } from '#/api';
import { ApiErrorCode, getApiErrorCode } from '#/api/error-codes';
import { statusLabels } from '#/forms/labels';

import CustomerDialog from './customer-dialog.vue';
import { canWrite, customerTypeLabels } from './model';
import { searchFields } from './schema';

defineOptions({ name: 'Customers' });

const avatarColors = [
  'bg-blue-50 text-blue-800 dark:bg-blue-400/15 dark:text-blue-200',
  'bg-teal-50 text-teal-800 dark:bg-teal-400/15 dark:text-teal-200',
  'bg-violet-100 text-violet-800 dark:bg-violet-400/15 dark:text-violet-200',
];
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
  resetButtonOptions: { class: 'erp-reset' },
  submitButtonOptions: { class: 'erp-query', content: '查询' },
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
    cellConfig: { minHeight: 74 },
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
                    class="flex items-center gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <span
                      aria-hidden="true"
                      class="flex size-8 shrink-0 items-center justify-center rounded-full font-medium"
                      :class="avatarColors[index]"
                    >
                      <template v-if="contact.name">{{
                        [...contact.name][0]
                      }}</template>
                      <svg
                        v-else
                        class="size-4"
                        viewBox="0 0 20 20"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.5"
                        stroke-linecap="round"
                      >
                        <circle cx="10" cy="6.25" r="3.5" />
                        <path d="M3.5 17c.3-3.2 2.7-5 6.5-5s6.2 1.8 6.5 5" />
                      </svg>
                    </span>
                    <div class="min-w-0 flex-1">
                      <div class="flex items-baseline gap-2">
                        <span
                          class="erp-body truncate font-medium"
                          :class="{
                            'max-w-[64%] shrink-0': contact.description,
                          }"
                          >{{ contact.name || '未填姓名' }}</span>
                        <span
                          v-if="contact.description"
                          class="erp-caption text-muted-foreground truncate"
                          >{{ contact.description }}</span>
                      </div>
                      <span
                        class="erp-body text-muted-foreground block truncate tabular-nums"
                        >{{ contact.contact_info || '—' }}</span>
                    </div>
                  </div>
                </Tooltip>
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
              :aria-label="`${row.name} · ${row.code} · 状态`"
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
