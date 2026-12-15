<script setup lang="ts">
import type { UserAction } from './model';

import type { UserAccount, UserFilters } from '#/api';

import {
  computed,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  ref,
  shallowRef,
} from 'vue';

import { Page } from '@vben/common-ui';
import { ChevronDown, Plus } from '@vben/icons';
import { useAccessStore, useUserStore } from '@vben/stores';

import { Button, Dropdown, Switch, Tag } from 'antdv-next';

import { useVbenForm } from '#/adapter/form';
import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { getUserApi, getUsersApi } from '#/api';
import { ApiErrorCode, getApiErrorCode } from '#/api/error-codes';
import { $t } from '#/locales';
import { formatApiTime } from '#/utils/format-api-time';

import { canManage, canReset, cleanFilters } from './model';
import { searchFields } from './schema';
import UserDialog from './user-dialog.vue';

defineOptions({ name: 'Users' });

const access = useAccessStore();
const userStore = useUserStore();
const role = computed(() => userStore.userRoles[0] ?? '');
const operatorId = computed(() => userStore.userInfo?.userId ?? '');
const forbidden = ref(false);
const allowed = computed(() => canManage(role.value) && !forbidden.value);
const failed = ref(false);
const loading = ref(true);
const filters = shallowRef<UserFilters>({});
const dialog = shallowRef<{ action: UserAction; target?: UserAccount }>();
const opening = ref(false);
let page = 1;
let pageSize = 20;
let listRequest: AbortController | undefined;
let detailRequest: AbortController | undefined;

const [Search, searchApi] = useVbenForm({
  commonConfig: { labelWidth: 76, controlClass: 'w-full' },
  wrapperClass:
    role.value === 'super_admin'
      ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-[repeat(4,minmax(0,1fr))_auto]'
      : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-[repeat(3,minmax(0,1fr))_auto]',
  schema: searchFields(role.value === 'super_admin'),
  submitOnEnter: true,
  submitButtonOptions: { content: $t('users.search') },
  handleSubmit(values) {
    filters.value = cleanFilters(values);
    return load(1);
  },
  async handleReset() {
    await searchApi.reset();
    filters.value = {};
    await load(1);
  },
});

const [Grid, gridApi] = useVbenVxeGrid<UserAccount>({
  gridClass: 'px-4 pb-5 pt-2 md:px-5',
  tableTitle: $t('users.title'),
  gridOptions: {
    id: 'users',
    toolbarConfig: { refreshOptions: { queryMethod: () => load() } },
    height: 'auto',
    size: 'medium',
    rowConfig: { keyField: 'id', isHover: true },
    cellConfig: { height: 62 },
    headerCellConfig: { height: 48 },
    pagerConfig: { pageSize, pageSizes: [10, 20, 50, 100] },
    columns: [
      {
        field: 'username',
        title: $t('authentication.username'),
        minWidth: 182,
        align: 'left',
        slots: { default: 'username' },
      },
      {
        field: 'nickname',
        title: $t('page.auth.nickname'),
        minWidth: 140,
        align: 'left',
      },
      {
        field: 'role',
        title: $t('page.auth.role'),
        minWidth: 168,
        slots: { default: 'role' },
      },
      {
        field: 'status',
        title: $t('users.status'),
        width: 126,
        slots: { default: 'status' },
      },
      {
        field: 'created_at',
        title: $t('users.created'),
        minWidth: 184,
        formatter: ({ cellValue }: { cellValue: string }) =>
          formatApiTime(cellValue),
      },
      {
        field: 'actions',
        title: $t('users.actions'),
        fixed: window.matchMedia('(min-width: 768px)').matches
          ? 'right'
          : undefined,
        width: 164,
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
  if (!allowed.value) return;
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
    const data = await getUsersApi(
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
      data: data.items.filter((user) => canManage(role.value, user)),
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

function actionMenu(row: UserAccount) {
  const items = [];
  if (canReset(role.value, operatorId.value, row)) {
    items.push({ key: 'reset', label: $t('users.reset') });
  }
  return {
    items: [
      ...items,
      { key: 'delete', label: $t('users.delete'), danger: true },
    ],
    onClick: ({ key }: { key: number | string }) => {
      if (key === 'reset' || key === 'delete') void open(key, row);
    },
  };
}

async function open(action: UserAction, target?: UserAccount) {
  if (!allowed.value || !canManage(role.value, target)) return;
  detailRequest?.abort();
  opening.value = false;
  if (!target || action !== 'edit') {
    dialog.value = { action, target };
    return;
  }
  const request = new AbortController();
  detailRequest = request;
  opening.value = true;
  const token = access.accessToken;
  try {
    const user = await getUserApi(target.id, request.signal);
    if (request.signal.aborted || token !== access.accessToken) return;
    if (canManage(role.value, user)) dialog.value = { action, target: user };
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
        class="users-grid bg-card min-h-80 flex-1 overflow-hidden rounded-[24px]"
      >
        <Grid class="h-full">
          <template #toolbar-tools>
            <span
              v-if="opening"
              class="erp-body text-muted-foreground mr-3"
              role="status"
            >
              {{ $t('users.loadingDetail') }}
            </span>
            <Button type="primary" :disabled="!allowed" @click="open('create')">
              <template #icon><Plus class="size-4" /></template>
              {{ $t('users.create') }}
            </Button>
          </template>
          <template #username="{ row }">
            <div class="flex items-center gap-3">
              <span
                aria-hidden="true"
                class="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-medium"
              >
                {{ [...row.nickname][0] }}
              </span>
              <span class="truncate">{{ row.username }}</span>
            </div>
          </template>
          <template #role="{ row }">
            <Tag
              :color="
                row.role === 'super_admin'
                  ? 'purple'
                  : row.role === 'admin'
                    ? 'blue'
                    : 'default'
              "
              variant="filled"
            >
              {{ $t(`page.auth.roles.${row.role}`) }}
            </Tag>
          </template>
          <template #status="{ row }">
            <Switch
              :aria-label="`${row.username} · ${$t('users.status')}`"
              :checked="row.status === 'enabled'"
              :checked-children="$t('users.enabled')"
              :un-checked-children="$t('users.disabled')"
              :disabled="!allowed || !canManage(role, row) || !!dialog"
              @change="
                open(row.status === 'enabled' ? 'disable' : 'enable', row)
              "
            />
          </template>
          <template #actions="{ row }">
            <div
              v-if="allowed && canManage(role, row)"
              class="inline-flex items-center gap-1"
            >
              <Button type="link" size="small" @click="open('edit', row)">
                {{ $t('users.edit') }}
              </Button>
              <span aria-hidden="true" class="bg-border h-3 w-px"></span>
              <Dropdown
                :menu="actionMenu(row)"
                :trigger="['click']"
                placement="bottomRight"
              >
                <Button type="text" size="small" aria-haspopup="menu">
                  {{ $t('users.more') }}
                  <ChevronDown class="size-3.5" />
                </Button>
              </Dropdown>
            </div>
          </template>
          <template #empty>
            <template v-if="!loading">
              <div v-if="forbidden">{{ $t('users.forbidden') }}</div>
              <div v-else-if="failed">
                {{ $t('users.failed') }}
                <Button type="link" @click="load()">
                  {{ $t('users.retry') }}
                </Button>
              </div>
              <div v-else>
                {{
                  $t(
                    Object.keys(filters).length
                      ? 'users.noMatch'
                      : 'users.empty',
                  )
                }}
              </div>
            </template>
          </template>
        </Grid>
      </div>
    </div>
    <UserDialog
      v-if="dialog"
      v-bind="dialog"
      @close="closeDialog"
      @refresh="load()"
    />
  </Page>
</template>

<style scoped>
.users-grid :deep(.vxe-grid[data-vben-grid] .vxe-toolbar) {
  padding-block: 0.5rem 1rem;
}

.users-grid :deep(.vxe-grid--pager-wrapper) {
  padding-top: 0.75rem;
}

.users-grid :deep(.vxe-table--render-default) {
  --vxe-ui-table-header-background-color: hsl(var(--muted) / 75%);
  --vxe-ui-table-row-hover-background-color: hsl(var(--primary) / 4%);
}
</style>
