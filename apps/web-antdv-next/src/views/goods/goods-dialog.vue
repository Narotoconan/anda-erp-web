<script setup lang="ts">
import type {
  BrandSelectOption,
  CategorySelectTreeNode,
  CreateGoodsFormValues,
  GoodsDialogAction,
} from './model';

import type { GoodsCategory, GoodsDetail, GoodsListItem } from '#/api';

import {
  computed,
  onBeforeUnmount,
  shallowRef,
  useTemplateRef,
  watch,
} from 'vue';

import { useAccessStore, useUserStore } from '@vben/stores';

import { Alert, Button, message } from 'antdv-next';

import { useVbenForm } from '#/adapter/form';
import { createGoodsApi, getGoodsCategoryApi, setGoodsStatusApi } from '#/api';
import { ApiErrorCode, getApiErrorMessage } from '#/api/error-codes';
import { useEntityDialog } from '#/composables/use-entity-dialog';
import ConfirmTitle from '#/forms/confirm-title.vue';
import { editorFieldConfig, editorModalOptions } from '#/forms/editor';
import { discardPrompt } from '#/forms/labels';
import RecordSummary from '#/forms/record-summary.vue';
import { isAdminRole } from '#/utils/roles';

import { normalizeCreateGoods } from './model';
import { createGoodsFields } from './schema';

const props = defineProps<{
  action: GoodsDialogAction;
  brandLoading?: boolean;
  brandOptions?: BrandSelectOption[];
  categoryHierarchy?: Map<string, string>;
  categoryLoading?: boolean;
  categoryTree?: CategorySelectTreeNode[];
  goodsNodeNames?: Map<string, string>;
  target?: GoodsListItem;
}>();

const emit = defineEmits<{
  close: [];
  created: [goods: GoodsDetail];
  locateExisting: [brandId: string, categoryId: string];
  refresh: [];
  refreshOptions: [];
  statusUpdated: [id: string, status: 'disabled' | 'enabled'];
}>();

const { action, target } = props;
const users = useUserStore();
const access = useAccessStore();
const creating = action === 'create';
const confirming = action === 'enable' || action === 'disable';
const destructive = action === 'disable';

const formError = shallowRef<string>();
const duplicateIds = shallowRef<{ brandId: string; categoryId: string }>();
const selectedBrandId = shallowRef<string>();
const selectedCategoryId = shallowRef<string>();
const nodeDetail = shallowRef<GoodsCategory>();
const nodeDetailLoading = shallowRef(false);
const nodeDetailFailed = shallowRef(false);
const editorRef = useTemplateRef<HTMLElement>('editor');

let nodeDetailController: AbortController | undefined;

const brandOptionsRef = computed(() => props.brandOptions ?? []);
const brandLoadingRef = computed(() => Boolean(props.brandLoading));
const categoryTreeRef = computed(() => props.categoryTree ?? []);
const categoryLoadingRef = computed(() => Boolean(props.categoryLoading));

const selectedBrandName = computed(
  () =>
    brandOptionsRef.value.find((item) => item.value === selectedBrandId.value)
      ?.label,
);

const selectedNodeName = computed(() => {
  if (!selectedCategoryId.value) return undefined;
  return (
    nodeDetail.value?.name ??
    props.goodsNodeNames?.get(selectedCategoryId.value)
  );
});

const selectedHierarchyPath = computed(() => {
  if (!selectedCategoryId.value) return undefined;
  return props.categoryHierarchy?.get(selectedCategoryId.value);
});

const previewDisplayName = computed(() => {
  if (!selectedBrandName.value || !selectedNodeName.value) return '';
  return `${selectedBrandName.value} · ${selectedNodeName.value}`;
});

const previewMetaText = computed(() => {
  if (!selectedCategoryId.value) {
    return '选定后自动带出类目层级、统计单位及默认规格';
  }
  const parts: string[] = [];
  if (selectedHierarchyPath.value) parts.push(selectedHierarchyPath.value);
  if (nodeDetail.value?.stat_unit) {
    parts.push(`统计单位：${nodeDetail.value.stat_unit}`);
  }
  if (nodeDetail.value) {
    const count = nodeDetail.value.default_skus.length;
    parts.push(
      count > 0 ? `自动生成 ${count} 项默认规格` : '该节点暂未配置默认规格',
    );
  }
  return parts.join(' · ') || '正在读取节点信息…';
});

const confirmCopy = computed(() => {
  if (action === 'disable') {
    return {
      title: '停用货物？',
      button: '停用',
      headline: '停用后，该货物及名下规格型号将暂停用于新单选货',
      notice:
        '名下规格型号自身状态保留不变；列表仍可查看，重新启用后恢复可选。',
    };
  }
  return {
    title: '启用货物？',
    button: '启用',
    headline: '该货物档案将恢复为启用状态',
    notice:
      '档案恢复进入可选范围；名下原本单独停用的规格仍保持停用，其余启用规格恢复新单选货资格。',
  };
});

async function loadNodeDetail(id?: string) {
  nodeDetailController?.abort();
  nodeDetail.value = undefined;
  nodeDetailFailed.value = false;
  if (!id) {
    nodeDetailLoading.value = false;
    return;
  }
  const controller = new AbortController();
  nodeDetailController = controller;
  const token = access.accessToken;
  nodeDetailLoading.value = true;
  try {
    const detail = await getGoodsCategoryApi(id, controller.signal);
    if (controller.signal.aborted || token !== access.accessToken) return;
    nodeDetail.value = detail;
  } catch {
    if (controller.signal.aborted || token !== access.accessToken) return;
    nodeDetailFailed.value = true;
  } finally {
    if (!controller.signal.aborted) {
      nodeDetailLoading.value = false;
    }
  }
}

watch(selectedCategoryId, (nextId) => {
  if (creating) void loadNodeDetail(nextId);
});

const schema = creating
  ? createGoodsFields({
      brandLoading: brandLoadingRef,
      brandOptions: brandOptionsRef,
      categoryLoading: categoryLoadingRef,
      categoryTree: categoryTreeRef,
    })
  : [];

const [Form, formApi] = useVbenForm({
  commonConfig: editorFieldConfig,
  wrapperClass: 'grid-cols-1 gap-x-4 sm:grid-cols-2',
  layout: 'vertical',
  schema,
  showDefaultActions: false,
  handleValuesChange(values) {
    selectedBrandId.value = values.brand_id || undefined;
    selectedCategoryId.value = values.goods_category_id || undefined;
    formError.value = undefined;
    duplicateIds.value = undefined;
  },
  handleSubmit: (values) => save(values as CreateGoodsFormValues),
});

const { DiscardModal, Modal, busy, invalidTarget, modalApi, runWrite } =
  useEntityDialog({
    isDirty: () => creating && !!formApi.form.meta?.dirty,
    modalOptions: editorModalOptions(creating, confirming),
    onClose: () => emit('close'),
    onRefresh: () => emit('refresh'),
  });

function save(values?: CreateGoodsFormValues) {
  let createdGoods: GoodsDetail | undefined;

  return runWrite(
    async () => {
      formError.value = undefined;
      duplicateIds.value = undefined;

      if (creating && values) {
        createdGoods = await createGoodsApi(normalizeCreateGoods(values));
        return;
      }

      if (!target || !confirming) return false;
      await setGoodsStatusApi(
        target.id,
        action === 'enable' ? 'enabled' : 'disabled',
      );
    },
    {
      canRun: () => isAdminRole(users.userRoles),
      onSuccess() {
        if (creating && createdGoods) {
          message.success(`已建档 ${createdGoods.code}`);
          emit('close');
          emit('created', createdGoods);
          return;
        }
        if (target && confirming) {
          const nextStatus = action === 'enable' ? 'enabled' : 'disabled';
          message.success(
            nextStatus === 'enabled' ? '已启用货物' : '已停用货物',
          );
          emit('close');
          emit('statusUpdated', target.id, nextStatus);
        }
      },
      onError(error, code) {
        if (!creating) return false;
        const detailMessage = getApiErrorMessage(error);
        if (code === ApiErrorCode.CombinationExists) {
          formError.value =
            detailMessage ||
            '相同品牌与货物节点组合已存在（停用档案同样占用组合）。';
          const brandId = values?.brand_id || selectedBrandId.value;
          const categoryId =
            values?.goods_category_id || selectedCategoryId.value;
          if (brandId && categoryId) {
            duplicateIds.value = { brandId, categoryId };
          }
          return true;
        }
        if (
          code === ApiErrorCode.RelatedResourceDisabled ||
          code === ApiErrorCode.RelatedTypeMismatch ||
          code === ApiErrorCode.ResourceNotFound
        ) {
          formError.value =
            detailMessage || '所选品牌或货物节点状态已变化，请刷新选项后重选。';
          emit('refreshOptions');
          return true;
        }
        if (code === ApiErrorCode.InvalidParameters) {
          formError.value = detailMessage || '提交参数无效，请核对后重试。';
          return true;
        }
        return false;
      },
    },
  );
}

async function confirm() {
  if (creating) {
    await formApi.validateAndSubmit();
    editorRef.value
      ?.querySelector<HTMLElement>(
        'input[aria-invalid=true], .ant-select-status-error input, .ant-input-status-error',
      )
      ?.focus();
    return;
  }
  void save();
}

function handleLocateExisting() {
  if (!duplicateIds.value) return;
  const { brandId, categoryId } = duplicateIds.value;
  emit('close');
  emit('locateExisting', brandId, categoryId);
}

onBeforeUnmount(() => {
  nodeDetailController?.abort();
});
</script>

<template>
  <Modal :title="confirming ? confirmCopy.title : '新建货物'" :closable="!busy">
    <template v-if="confirming" #title>
      <ConfirmTitle
        :title="confirmCopy.title"
        :tone="destructive ? 'danger' : 'primary'"
      />
    </template>

    <!-- 启停确认视图 -->
    <template v-if="confirming && target">
      <RecordSummary
        :name="target.name"
        :detail="target.code"
        :status="target.status"
        :tone="destructive ? 'danger' : 'primary'"
        :headline="!invalidTarget ? confirmCopy.headline : undefined"
        :notice="!invalidTarget ? confirmCopy.notice : undefined"
      />
      <Alert
        v-if="invalidTarget"
        type="error"
        show-icon
        title="货物档案已不存在或你无权操作，请返回列表核对。"
      />
    </template>

    <!-- 新建货物表单 -->
    <div v-if="creating" ref="editor" class="space-y-4">
      <Transition name="goods-dialog-fade">
        <Alert v-if="formError" type="error" show-icon :title="formError">
          <template v-if="duplicateIds" #action>
            <Button
              type="link"
              size="small"
              class="px-1 font-medium"
              @click="handleLocateExisting"
            >
              定位已有档案 ›
            </Button>
          </template>
        </Alert>
      </Transition>

      <section
        class="bg-card rounded-2xl px-4 pt-4 pb-1 shadow-sm sm:px-5 sm:pt-5"
      >
        <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 class="erp-section-title">货物资料</h3>
          <span class="erp-caption text-muted-foreground">
            保存后自动分配编码，默认启用
          </span>
        </div>

        <Form :inert="busy || invalidTarget" />

        <!-- 实时预览条（只读展示最终档案名称、层级与统计单位） -->
        <div
          class="goods-preview-strip bg-muted/55 mb-4 flex items-center gap-3 rounded-xl px-4 py-3"
          :class="{ 'is-ready': Boolean(previewDisplayName) }"
        >
          <span
            aria-hidden="true"
            class="goods-preview-icon bg-card grid size-10 shrink-0 place-items-center rounded-xl"
            :class="
              previewDisplayName ? 'text-primary' : 'text-muted-foreground'
            "
          >
            <svg
              class="size-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.75"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="m16.5 9.4-9-5.19" />
              <path
                d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"
              />
              <path d="M3.29 7 12 12l8.71-5" />
              <path d="M12 22V12" />
            </svg>
          </span>
          <div class="min-w-0 flex-1">
            <div class="erp-caption text-muted-foreground">即将创建</div>
            <div
              class="erp-section-title truncate"
              :class="
                previewDisplayName ? 'text-foreground' : 'text-muted-foreground'
              "
            >
              {{ previewDisplayName || '请选择品牌与货物节点' }}
            </div>
            <div class="erp-caption text-muted-foreground mt-0.5 truncate">
              {{ previewMetaText }}
            </div>
          </div>
        </div>
      </section>

      <!-- 默认规格预览卡 -->
      <section class="bg-card space-y-3 rounded-2xl p-4 shadow-sm sm:p-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <h3 class="erp-section-title">将自动生成的默认规格</h3>
            <span
              v-if="nodeDetail"
              class="erp-caption rounded-full bg-teal-500/12 px-2.5 py-0.5 font-medium text-teal-700 tabular-nums dark:bg-teal-400/15 dark:text-teal-300"
            >
              {{ nodeDetail.default_skus.length }} 项
            </span>
          </div>
          <span class="erp-caption text-muted-foreground">
            建档后可在详情页维护
          </span>
        </div>

        <div
          v-if="!selectedCategoryId"
          class="goods-dialog-reveal erp-body bg-muted/50 text-muted-foreground rounded-xl px-4 py-4 text-center"
        >
          选择货物节点后预览默认规格
        </div>

        <div
          v-else-if="nodeDetailLoading"
          class="goods-dialog-reveal erp-body bg-muted/50 text-muted-foreground rounded-xl px-4 py-4 text-center"
          role="status"
        >
          正在读取节点默认规格…
        </div>

        <div
          v-else-if="nodeDetailFailed"
          class="goods-dialog-reveal erp-body bg-muted/50 text-muted-foreground flex items-center justify-center gap-2 rounded-xl px-4 py-4"
        >
          <span>默认规格预览加载失败</span>
          <Button
            type="link"
            size="small"
            @click="loadNodeDetail(selectedCategoryId)"
          >
            重试
          </Button>
        </div>

        <div
          v-else-if="!nodeDetail || nodeDetail.default_skus.length === 0"
          class="goods-dialog-reveal erp-body bg-muted/50 text-muted-foreground rounded-xl px-4 py-4 text-center"
        >
          该节点暂未配置默认规格，建档后可前往货物详情页手动新增规格型号。
        </div>

        <div
          v-else
          class="goods-dialog-reveal border-border overflow-hidden rounded-xl border"
        >
          <table class="erp-body w-full border-collapse text-left">
            <thead>
              <tr class="bg-muted/60 border-border border-b">
                <th class="w-14 px-3.5 py-2.5 font-bold">序号</th>
                <th class="px-3.5 py-2.5 font-bold">规格名称</th>
                <th class="px-3.5 py-2.5 font-bold">型号</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(item, index) in nodeDetail.default_skus"
                :key="`${item.name}-${index}`"
                class="border-border/70 border-b last:border-b-0"
              >
                <td class="text-muted-foreground px-3.5 py-2.5 tabular-nums">
                  {{ index + 1 }}
                </td>
                <td class="px-3.5 py-2.5 font-medium break-all">
                  {{ item.name }}
                </td>
                <td class="px-3.5 py-2.5 break-all tabular-nums">
                  <span v-if="item.model">{{ item.model }}</span>
                  <span v-else class="text-muted-foreground">—</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <template #footer>
      <Button
        :type="creating ? 'text' : 'default'"
        :disabled="busy"
        @click="modalApi.close()"
      >
        取消
      </Button>
      <Button
        type="primary"
        :loading="busy"
        :danger="destructive"
        :disabled="invalidTarget"
        @click="confirm"
      >
        {{ creating ? '保存并建档' : confirmCopy.button }}
      </Button>
    </template>
  </Modal>

  <DiscardModal>{{ discardPrompt }}</DiscardModal>
</template>

<style scoped>
.goods-preview-strip {
  transition: background-color 180ms ease;
}

.goods-preview-strip.is-ready {
  background-color: hsl(var(--primary) / 6%);
}

.goods-preview-icon {
  transition:
    color 180ms ease,
    transform 200ms cubic-bezier(0.22, 1, 0.36, 1);
}

.goods-preview-strip.is-ready .goods-preview-icon {
  transform: scale(1.02);
}

.goods-dialog-reveal {
  animation: goods-dialog-reveal 160ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes goods-dialog-reveal {
  from {
    opacity: 0;
    transform: translateY(3px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.goods-dialog-fade-enter-active,
.goods-dialog-fade-leave-active {
  transition:
    opacity 150ms ease,
    transform 150ms cubic-bezier(0.22, 1, 0.36, 1);
}

.goods-dialog-fade-enter-from,
.goods-dialog-fade-leave-to {
  opacity: 0;
  transform: translateY(-3px);
}

@media (prefers-reduced-motion: reduce) {
  .goods-preview-strip.is-ready .goods-preview-icon {
    transform: none;
  }

  .goods-dialog-reveal {
    animation: none;
  }

  .goods-dialog-fade-enter-active,
  .goods-dialog-fade-leave-active {
    transition: opacity 140ms ease;
  }

  .goods-dialog-fade-enter-from,
  .goods-dialog-fade-leave-to {
    transform: none;
  }
}
</style>
