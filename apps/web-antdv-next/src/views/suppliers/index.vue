<script setup lang="ts">
import type { SupplierAction } from './model';

import type { Supplier, SupplierFilters } from '#/api';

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

import { Button, Popover, Switch, Tag, Tooltip } from 'antdv-next';

import { useVbenForm } from '#/adapter/form';
import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { getSupplierApi, getSuppliersApi } from '#/api';
import { ApiErrorCode, getApiErrorCode } from '#/api/error-codes';
import ContactItem from '#/forms/contact-item.vue';
import { statusLabels } from '#/forms/labels';

import { canWrite } from './model';
import { searchFields } from './schema';
import SourceBadge from './source-badge.vue';
import SupplierDialog from './supplier-dialog.vue';

defineOptions({ name: 'Suppliers' });

const access = useAccessStore();
const userStore = useUserStore();
const forbidden = shallowRef(false);
const allowed = computed(
  () => canWrite(userStore.userRoles) && !forbidden.value,
);
const failed = shallowRef(false);
const loading = shallowRef(true);
const filters = shallowRef<SupplierFilters>({});
const dialog = shallowRef<{ action: SupplierAction; target?: Supplier }>();
const opening = shallowRef(false);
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
      ...(values.source ? { source: values.source } : {}),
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
    pagerConfig: { pageSize, pageSizes: [10, 20, 50, 100] },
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

function visibleContacts(row: Supplier) {
  return row.contacts.length > 3 ? row.contacts.slice(0, 2) : row.contacts;
}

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
    const data = await getSuppliersApi(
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

async function open(action: SupplierAction, target?: Supplier) {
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
    const supplier = await getSupplierApi(target.id, request.signal);
    if (request.signal.aborted || token !== access.accessToken) return;
    if (action === 'view' || allowed.value)
      dialog.value = { action, target: supplier };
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
              <div v-if="forbidden">你没有查看供应商的权限</div>
              <div v-else-if="failed">
                供应商列表加载失败
                <Button type="link" @click="load()"> 重试 </Button>
              </div>
              <div v-else>
                {{
                  Object.keys(filters).length
                    ? '没有符合筛选条件的供应商'
                    : '暂无供应商'
                }}
              </div>
            </template>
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
