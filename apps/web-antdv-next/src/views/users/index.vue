<script setup lang="ts">
import type { UserAction } from './model';

import type { UserAccount, UserFilters } from '#/api';

import { computed } from 'vue';

import { Page } from '@vben/common-ui';
import { Plus } from '@vben/icons';
import { useUserStore } from '@vben/stores';

import { Button, Tag } from 'antdv-next';

import { useVbenForm } from '#/adapter/form';
import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { getUserApi, getUsersApi } from '#/api';
import TableEmptyState from '#/components/table/table-empty-state.vue';
import TableStatusCell from '#/components/table/table-status-cell.vue';
import {
  defaultListPageSizes,
  responsiveRightFixed,
  searchFormBaseOptions,
  useEntityList,
} from '#/composables/use-entity-list';
import { roleLabels } from '#/forms/labels';
import { formatApiTime } from '#/utils/format-api-time';

import { canManage, canReset } from './model';
import { searchFields } from './schema';
import UserDialog from './user-dialog.vue';

defineOptions({ name: 'Users' });

const userStore = useUserStore();
const role = computed(() => userStore.userRoles[0] ?? '');
const operatorId = computed(() => userStore.userInfo?.userId ?? '');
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
} = useEntityList<UserAccount, UserFilters, UserAction>({
  fetchPage: getUsersApi,
  fetchDetail: getUserApi,
  canWrite: () => canManage(role.value),
  canLoad: (ctx) => ctx.allowed,
  canOpen: (_action, target, ctx) =>
    ctx.allowed && canManage(role.value, target),
  needsDetail: (action) => action === 'edit',
  canOpenDetail: (_action, user) => canManage(role.value, user),
  transformItems: (items) =>
    items.filter((user) => canManage(role.value, user)),
});

const [Search, searchApi] = useVbenForm({
  ...searchFormBaseOptions,
  wrapperClass:
    role.value === 'super_admin'
      ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-[repeat(4,minmax(0,1fr))_auto]'
      : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-[repeat(3,minmax(0,1fr))_auto]',
  schema: searchFields(role.value === 'super_admin'),
  handleSubmit: (values) => submitFilters(values),
  async handleReset() {
    await resetFilters(() => searchApi.reset());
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
    pagerConfig: { pageSize: 20, pageSizes: defaultListPageSizes },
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
        width: 200,
        formatter: ({ cellValue }: { cellValue: string }) =>
          formatApiTime(cellValue),
      },
      {
        field: 'actions',
        title: '操作',
        fixed: responsiveRightFixed(),
        width: role.value === 'super_admin' ? 204 : 128,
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
                class="erp-body flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-100 font-medium text-slate-700 dark:bg-slate-700 dark:text-slate-100"
              >
                {{ [...row.nickname][0] }}
              </span>
              <span class="truncate">{{ row.username }}</span>
              <span
                v-if="row.id === operatorId"
                class="erp-caption bg-muted text-foreground/75 shrink-0 rounded-md px-2 py-0.5"
              >
                本人
              </span>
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
            <TableStatusCell
              :status="row.status"
              editable
              :disabled="!allowed || !canManage(role, row) || !!dialog"
              :label="`${row.username} · 账号状态`"
              @toggle="open($event === 'enabled' ? 'enable' : 'disable', row)"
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
            <TableEmptyState
              entity-name="账号"
              forbidden-text="你没有查看账号列表的权限"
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
    <UserDialog
      v-if="dialog"
      v-bind="dialog"
      @close="closeDialog"
      @refresh="load()"
    />
  </Page>
</template>
