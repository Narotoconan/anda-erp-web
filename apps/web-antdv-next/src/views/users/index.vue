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
import { Plus } from '@vben/icons';
import { useAccessStore, useUserStore } from '@vben/stores';

import { Button, Switch, Tag } from 'antdv-next';

import { useVbenForm } from '#/adapter/form';
import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { getUserApi, getUsersApi } from '#/api';
import { ApiErrorCode, getApiErrorCode } from '#/api/error-codes';
import { roleLabels } from '#/forms/labels';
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
  submitButtonOptions: { content: '查询' },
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
  tableTitle: '用户管理',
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
        title: '账号',
        minWidth: 182,
        align: 'left',
        slots: { default: 'username' },
      },
      {
        field: 'nickname',
        title: '昵称',
        minWidth: 140,
        align: 'left',
      },
      {
        field: 'role',
        title: '角色',
        width: 140,
        slots: { default: 'role' },
      },
      {
        field: 'status',
        title: '账号状态',
        width: 126,
        slots: { default: 'status' },
      },
      {
        field: 'created_at',
        title: '创建时间',
        width: 180,
        formatter: ({ cellValue }: { cellValue: string }) =>
          formatApiTime(cellValue),
      },
      {
        field: 'actions',
        title: '操作',
        fixed: window.matchMedia('(min-width: 768px)').matches
          ? 'right'
          : undefined,
        width: role.value === 'super_admin' ? 204 : 128,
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
              正在加载账号资料…
            </span>
            <Button type="primary" :disabled="!allowed" @click="open('create')">
              <template #icon><Plus class="size-4" /></template>
              新建账号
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
              {{ roleLabels[row.role] }}
            </Tag>
          </template>
          <template #status="{ row }">
            <Switch
              :aria-label="`${row.username} · ${'账号状态'}`"
              :checked="row.status === 'enabled'"
              checked-children="启用"
              un-checked-children="停用"
              :disabled="!allowed || !canManage(role, row) || !!dialog"
              @change="
                open(row.status === 'enabled' ? 'disable' : 'enable', row)
              "
            />
          </template>
          <template #actions="{ row }">
            <div
              v-if="allowed && canManage(role, row)"
              class="grid items-center justify-items-center gap-1"
              :class="
                role === 'super_admin'
                  ? 'grid-cols-[1fr_1.6fr_1fr]'
                  : 'grid-cols-2'
              "
            >
              <Button type="link" size="small" @click="open('edit', row)">
                编辑
              </Button>
              <Button
                v-if="canReset(role, operatorId, row)"
                type="link"
                size="small"
                @click="open('reset', row)"
              >
                重置密码
              </Button>
              <Button
                v-if="row.status === 'disabled'"
                class="col-start-[-2]"
                type="link"
                size="small"
                danger
                @click="open('delete', row)"
              >
                删除
              </Button>
            </div>
          </template>
          <template #empty>
            <template v-if="!loading">
              <div v-if="forbidden">你没有查看账号列表的权限</div>
              <div v-else-if="failed">
                账号列表加载失败
                <Button type="link" @click="load()"> 重试 </Button>
              </div>
              <div v-else>
                {{
                  Object.keys(filters).length
                    ? '没有符合筛选条件的账号'
                    : '暂无账号'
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
