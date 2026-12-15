<script setup lang="ts">
import type { BrandAction } from './model';

import type { Brand, BrandFilters } from '#/api';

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
import { getBrandApi, getBrandsApi } from '#/api';
import { ApiErrorCode, getApiErrorCode } from '#/api/error-codes';
import { $t } from '#/locales';
import { formatApiTime } from '#/utils/format-api-time';

import BrandDialog from './brand-dialog.vue';
import { canWrite } from './model';
import { searchFields } from './schema';

defineOptions({ name: 'Brands' });

const access = useAccessStore();
const userStore = useUserStore();
const forbidden = ref(false);
const allowed = computed(
  () => canWrite(userStore.userRoles) && !forbidden.value,
);
const failed = ref(false);
const loading = ref(true);
const filters = shallowRef<BrandFilters>({});
const dialog = shallowRef<{ action: BrandAction; target?: Brand }>();
const opening = ref(false);
let page = 1;
let pageSize = 20;
let listRequest: AbortController | undefined;
let detailRequest: AbortController | undefined;

const [Search, searchApi] = useVbenForm({
  commonConfig: { labelWidth: 76, controlClass: 'w-full' },
  wrapperClass: 'grid-cols-1 md:grid-cols-[2fr_1fr_auto]',
  schema: searchFields(),
  submitOnEnter: true,
  submitButtonOptions: { content: $t('brands.search') },
  handleSubmit(values) {
    const keyword = values.keyword?.trim();
    filters.value = {
      ...(keyword ? { keyword } : {}),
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

const [Grid, gridApi] = useVbenVxeGrid<Brand>({
  gridClass: 'px-4 pb-5 pt-2 md:px-5',
  tableTitle: $t('brands.title'),
  gridOptions: {
    id: 'brands',
    toolbarConfig: { refreshOptions: { queryMethod: () => load() } },
    height: 'auto',
    size: 'medium',
    rowConfig: { keyField: 'id', isHover: true },
    cellConfig: { height: 62 },
    headerCellConfig: { height: 48 },
    pagerConfig: { pageSize, pageSizes: [10, 20, 50, 100] },
    columns: [
      {
        field: 'code',
        title: $t('brands.code'),
        width: 120,
        align: 'left',
      },
      {
        field: 'name',
        title: $t('brands.name'),
        width: 160,
        align: 'left',
        showOverflow: 'tooltip',
      },
      {
        field: 'company_name',
        title: $t('brands.company_name'),
        minWidth: 270,
        align: 'left',
        showOverflow: 'tooltip',
        formatter: ({ cellValue }: { cellValue?: string }) => cellValue || '—',
      },
      {
        field: 'status',
        title: $t('brands.status'),
        width: 126,
        slots: { default: 'status' },
      },
      {
        field: 'created_at',
        title: $t('brands.created_at'),
        minWidth: 184,
        formatter: ({ cellValue }: { cellValue: string }) =>
          formatApiTime(cellValue),
      },
      {
        field: 'actions',
        title: $t('brands.actions'),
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
    const data = await getBrandsApi(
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

async function open(action: BrandAction, target?: Brand) {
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
    const brand = await getBrandApi(target.id, request.signal);
    if (request.signal.aborted || token !== access.accessToken) return;
    if (action === 'view' || allowed.value)
      dialog.value = { action, target: brand };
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
        class="brands-grid bg-card min-h-80 flex-1 overflow-hidden rounded-[24px]"
      >
        <Grid class="h-full">
          <template #toolbar-tools>
            <span
              v-if="opening"
              class="erp-body text-muted-foreground mr-3"
              role="status"
            >
              {{ $t('brands.loadingDetail') }}
            </span>
            <Button v-if="allowed" type="primary" @click="open('create')">
              <template #icon><Plus class="size-4" /></template>
              {{ $t('brands.create') }}
            </Button>
          </template>
          <template #status="{ row }">
            <Tag
              v-if="!allowed"
              :color="row.status === 'enabled' ? 'green' : 'default'"
            >
              {{ $t(`brands.${row.status}`) }}
            </Tag>
            <Switch
              v-else
              :aria-label="`${row.name} · ${$t('brands.status')}`"
              :checked="row.status === 'enabled'"
              :checked-children="$t('brands.enabled')"
              :un-checked-children="$t('brands.disabled')"
              :disabled="!!dialog"
              @change="
                open(row.status === 'enabled' ? 'disable' : 'enable', row)
              "
            />
          </template>
          <template #actions="{ row }">
            <div class="inline-flex items-center gap-1">
              <Button type="link" size="small" @click="open('view', row)">
                {{ $t('brands.view') }}
              </Button>
              <template v-if="allowed">
                <Button type="link" size="small" @click="open('edit', row)">
                  {{ $t('brands.edit') }}
                </Button>
                <Button
                  v-if="row.status === 'disabled'"
                  type="link"
                  size="small"
                  danger
                  @click="open('delete', row)"
                >
                  {{ $t('brands.delete') }}
                </Button>
              </template>
            </div>
          </template>
          <template #empty>
            <template v-if="!loading">
              <div v-if="forbidden">{{ $t('brands.forbidden') }}</div>
              <div v-else-if="failed">
                {{ $t('brands.failed') }}
                <Button type="link" @click="load()">
                  {{ $t('brands.retry') }}
                </Button>
              </div>
              <div v-else>
                {{
                  $t(
                    filters.status || filters.keyword
                      ? 'brands.noMatch'
                      : 'brands.empty',
                  )
                }}
              </div>
            </template>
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

<style scoped>
.brands-grid :deep(.vxe-grid[data-vben-grid] .vxe-toolbar) {
  flex-wrap: wrap;
  height: auto;
  padding-block: 0.5rem 1rem;
}

.brands-grid :deep(.vxe-grid--pager-wrapper) {
  padding-top: 0.75rem;
}

.brands-grid :deep(.vxe-table--render-default) {
  --vxe-ui-table-header-background-color: hsl(var(--muted) / 75%);
  --vxe-ui-table-row-hover-background-color: hsl(var(--primary) / 4%);
}
</style>
