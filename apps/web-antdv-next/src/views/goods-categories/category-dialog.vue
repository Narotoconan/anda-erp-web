<script setup lang="ts">
import type {
  CategoryAction,
  CategoryFormValues,
  CategoryNodeMeta,
  DefaultSkuRow,
} from './model';

import type {
  GoodsCategory,
  GoodsCategoryNodeType,
  GoodsCategoryTreeNode,
} from '#/api';

import { computed, nextTick, ref, shallowRef, useTemplateRef } from 'vue';

import { Plus } from '@vben/icons';
import { useUserStore } from '@vben/stores';

import { Alert, Button, message } from 'antdv-next';

import { useVbenForm } from '#/adapter/form';
import {
  createGoodsCategoryApi,
  deleteGoodsCategoryApi,
  setGoodsCategoryStatusApi,
  updateGoodsCategoryApi,
} from '#/api';
import { ApiErrorCode, getApiErrorMessage } from '#/api/error-codes';
import { useEntityDialog } from '#/composables/use-entity-dialog';
import ConfirmTitle from '#/forms/confirm-title.vue';
import {
  detailModalOptions,
  editorFieldConfig,
  editorModalOptions,
} from '#/forms/editor';
import { discardPrompt, unchangedMessage } from '#/forms/labels';
import RecordStatus from '#/forms/record-status.vue';
import RecordSummary from '#/forms/record-summary.vue';
import RecordTimes from '#/forms/record-times.vue';
import { isAdminRole } from '#/utils/roles';

import DefaultSkuEditor from './default-sku-editor.vue';
import {
  canAddChildNode,
  categoryChanges,
  createDefaultSkuRow,
  hasDefaultSkuErrors,
  MAX_CATEGORY_DEPTH,
  nodeTypeLabels,
  nodeTypeOrder,
  normalizeCreateCategory,
  normalizeDefaultSkus,
  sameDefaultSkus,
  validateDefaultSkus,
} from './model';
import NodeTypeBadge from './node-type-badge.vue';
import { categoryFields } from './schema';

const props = defineProps<{
  action: CategoryAction;
  allowed?: boolean;
  hasChildren?: boolean;
  isFiltered?: boolean;
  meta?: CategoryNodeMeta;
  parentLabel?: string;
  parentNode?: GoodsCategory;
  target?: GoodsCategory;
}>();

const emit = defineEmits<{
  close: [];
  createChild: [parent: GoodsCategory];
  deleted: [deletedId: string, parentId: null | string];
  edit: [category: GoodsCategory];
  refresh: [focusId?: string];
  review: [id: string];
  saved: [category: GoodsCategory];
  selectNode: [node: GoodsCategoryTreeNode];
}>();

const dialogTitles: Record<CategoryAction, string> = {
  createRoot: '新建一级分类',
  createChild: '新增下级类目',
  edit: '编辑类目',
  view: '类目详情',
  enable: '启用',
  disable: '停用',
  delete: '删除',
};

const { action, target, parentNode } = props;
const users = useUserStore();
const viewing = action === 'view';
const editing =
  action === 'createRoot' || action === 'createChild' || action === 'edit';
const isRootCreate = action === 'createRoot';
const isChildCreate = action === 'createChild';
const changingStatus = action === 'enable' || action === 'disable';
const confirming = changingStatus || action === 'delete';
const destructive = action === 'disable' || action === 'delete';
const canWrite = computed(() => props.allowed ?? isAdminRole(users.userRoles));

const formError = shallowRef<string>();
const statusOrDeleteError = shallowRef<string>();
const editorRef = useTemplateRef<HTMLElement>('editor');
const validateSeq = shallowRef(0);

const initialNodeType: GoodsCategoryNodeType =
  action === 'edit' && target ? target.node_type : 'category';
const currentNodeType = shallowRef<GoodsCategoryNodeType>(initialNodeType);
const readonlyParentLabel = computed(() => {
  if (action === 'edit') return props.parentLabel || '无（一级分类）';
  if (isChildCreate && parentNode) {
    return `${parentNode.name}（${parentNode.code}）`;
  }
  return '';
});
const hasUnitInForm = computed(
  () =>
    currentNodeType.value === 'goods' ||
    (action === 'edit' &&
      target?.node_type === 'category' &&
      Boolean(target.stat_unit)),
);

const skuRows = ref<DefaultSkuRow[]>(
  action === 'edit' && target?.node_type === 'goods'
    ? target.default_skus.map((item) => createDefaultSkuRow(item))
    : [],
);
const undoSnapshot = shallowRef<{
  label: string;
  rows: DefaultSkuRow[];
}>();

function cloneSkuRows(rows: DefaultSkuRow[]): DefaultSkuRow[] {
  return rows.map((row) => ({ ...row }));
}

function addSkuRow() {
  skuRows.value.push(createDefaultSkuRow());
}

function updateSkuRow(index: number, field: 'model' | 'name', value: string) {
  const row = skuRows.value[index];
  if (row) row[field] = value;
  formError.value = undefined;
}

function removeSkuRow(index: number) {
  const targetRow = skuRows.value[index];
  if (!targetRow) return;
  const previous = cloneSkuRows(skuRows.value);
  skuRows.value.splice(index, 1);
  if (targetRow.name.trim() || targetRow.model.trim()) {
    const text = targetRow.name.trim() || targetRow.model.trim();
    const chars = [...text];
    const short = chars.length > 8 ? `${chars.slice(0, 8).join('')}…` : text;
    undoSnapshot.value = { label: `已移除「${short}」`, rows: previous };
  }
}

function clearAllSkuRows() {
  if (skuRows.value.length === 0) return;
  undoSnapshot.value = {
    label: `已清空 ${skuRows.value.length} 项`,
    rows: cloneSkuRows(skuRows.value),
  };
  skuRows.value = [];
}

function undoSkuRemoval() {
  if (!undoSnapshot.value) return;
  skuRows.value = undoSnapshot.value.rows;
  undoSnapshot.value = undefined;
}

// 详情视图派生状态
const viewAncestors = computed(() => props.meta?.ancestors ?? []);
const canCreateChildInView = computed(() => {
  if (!viewing || !canWrite.value || !target || !props.meta) return false;
  return (
    target.node_type === 'category' &&
    target.status === 'enabled' &&
    canAddChildNode(props.meta)
  );
});
const showUnitInView = computed(
  () => !!target && (target.node_type === 'goods' || Boolean(target.stat_unit)),
);
const showChildrenCountInView = computed(
  () =>
    !props.isFiltered &&
    !!target &&
    target.node_type === 'category' &&
    !!props.meta,
);
const viewParentDisabledNotice = computed(() => {
  if (!viewing || !canWrite.value || !target || !props.meta) return '';
  if (target.status === 'disabled' && props.meta.hasDisabledAncestor) {
    return '上级类目当前处于停用状态，单独启用此节点前须先启用上级类目。';
  }
  return '';
});
const viewChildLimitNotice = computed(() => {
  if (!viewing || !canWrite.value || !target || !props.meta) return '';
  if (target.node_type !== 'category') return '';
  if (target.status === 'disabled') {
    return '当前分类已停用，启用后才可新增下级类目。';
  }
  if (props.meta.depth >= MAX_CATEGORY_DEPTH) {
    return `已达最大层级（第 ${MAX_CATEGORY_DEPTH} 层），不可再新增下级类目。`;
  }
  return '';
});

const confirmCopy = computed<undefined | { headline: string; notice: string }>(
  () => {
    if (!target) return undefined;
    const isCategory = target.node_type === 'category';
    if (action === 'disable') {
      return isCategory
        ? {
            headline: '该分类及名下所有在册后代将同时停用',
            notice:
              '停用后无法新增下级且新增货物时无法选择；已建货物档案自身状态不受影响。',
          }
        : {
            headline: '新增或改选货物档案时将无法选择该节点',
            notice: '已建货物档案保留原关联与统计单位。',
          };
    }
    if (action === 'enable') {
      return isCategory
        ? {
            headline: '该分类及名下所有在册后代将同时恢复启用',
            notice: '包括之前单独停用的后代节点，请确认后再执行。',
          }
        : {
            headline: '新建货物档案将可重新选择该节点',
            notice: '启用后立即可用于新建或改选货物档案。',
          };
    }
    if (action === 'delete') {
      return {
        headline: '删除后无法恢复',
        notice:
          '已有货物档案仍保留原关联与统计单位，不会自动关联到同名新类目。',
      };
    }
    return undefined;
  },
);

const deleteBlockedByChildren = computed(
  () => action === 'delete' && Boolean(props.hasChildren),
);

const schema = editing
  ? categoryFields({
      action: action as 'createChild' | 'createRoot' | 'edit',
      initialNodeType,
      target,
    })
  : [];

const [Form, formApi] = useVbenForm({
  commonConfig: editorFieldConfig,
  wrapperClass: 'category-form-grid grid-cols-1 gap-x-4 sm:grid-cols-2',
  layout: 'vertical',
  schema,
  showDefaultActions: false,
  handleValuesChange(values) {
    if (
      action !== 'edit' &&
      !isRootCreate &&
      (values.node_type === 'category' || values.node_type === 'goods')
    ) {
      currentNodeType.value = values.node_type;
    }
    formError.value = undefined;
  },
  handleSubmit: (values) => save(values as CategoryFormValues),
});

function switchNodeType(
  nextType: GoodsCategoryNodeType,
  onChange: (value: GoodsCategoryNodeType) => void,
) {
  if (isRootCreate || action === 'edit') return;
  currentNodeType.value = nextType;
  onChange(nextType);
  void formApi.validateField('stat_unit');
}

function isSkuDirty() {
  if (!editing || currentNodeType.value !== 'goods') return false;
  if (action === 'edit' && target) {
    return !sameDefaultSkus(
      target.default_skus,
      normalizeDefaultSkus(skuRows.value),
    );
  }
  return skuRows.value.length > 0;
}

const { DiscardModal, Modal, busy, invalidTarget, modalApi, runWrite } =
  useEntityDialog({
    isDirty: () => !!formApi.form.meta?.dirty || isSkuDirty(),
    modalOptions: viewing
      ? detailModalOptions
      : editorModalOptions(editing, confirming),
    onClose: () => emit('close'),
    onRefresh: () => emit('refresh'),
  });

function save(values?: CategoryFormValues) {
  let savedCategory: GoodsCategory | undefined;
  let deletedInfo: undefined | { id: string; parentId: null | string };

  return runWrite(
    async () => {
      formError.value = undefined;
      statusOrDeleteError.value = undefined;

      if ((isRootCreate || isChildCreate) && values) {
        const parentId = isRootCreate ? null : parentNode?.id;
        if (parentId === undefined) return false;
        savedCategory = await createGoodsCategoryApi(
          normalizeCreateCategory(values, parentId, skuRows.value),
        );
        return;
      }

      if (!target) return false;

      switch (action) {
        case 'delete': {
          if (target.status !== 'disabled' || props.hasChildren) return false;
          await deleteGoodsCategoryApi(target.id);
          deletedInfo = { id: target.id, parentId: target.parent_id };
          return;
        }
        case 'disable':
        case 'enable': {
          savedCategory = await setGoodsCategoryStatusApi(
            target.id,
            action === 'enable' ? 'enabled' : 'disabled',
          );
          return;
        }
        case 'edit': {
          if (!values) return false;
          const changes = categoryChanges(target, values, skuRows.value);
          if (Object.keys(changes).length === 0) {
            message.info(unchangedMessage);
            return false;
          }
          savedCategory = await updateGoodsCategoryApi(target.id, changes);
          return;
        }
        default: {
          return false;
        }
      }
    },
    {
      canRun: () => {
        if (!isAdminRole(users.userRoles)) return false;
        if (editing && currentNodeType.value === 'goods') {
          return !hasDefaultSkuErrors(validateDefaultSkus(skuRows.value));
        }
        return true;
      },
      onSuccess() {
        message.success('操作成功');
        emit('close');
        if (deletedInfo) {
          emit('deleted', deletedInfo.id, deletedInfo.parentId);
        } else if (savedCategory) {
          emit('saved', savedCategory);
        } else {
          emit('refresh');
        }
      },
      onError(error, code) {
        const detailMessage = getApiErrorMessage(error);
        if (editing) {
          if (
            code === ApiErrorCode.NameExists ||
            code === ApiErrorCode.InvalidParameters
          ) {
            formError.value = detailMessage || '提交参数无效，请核对后重试。';
            return true;
          }
          if (
            code === ApiErrorCode.RelatedResourceDisabled ||
            code === ApiErrorCode.OperationNotAllowed ||
            code === ApiErrorCode.RelatedTypeMismatch
          ) {
            formError.value =
              detailMessage ||
              '上级类目状态或层级限制已变化，请刷新目录后重试。';
            emit('refresh');
            return true;
          }
          if (isChildCreate && code === ApiErrorCode.ResourceNotFound) {
            formError.value =
              detailMessage || '上级类目不存在或已删除，请返回目录核对。';
            invalidTarget.value = true;
            emit('refresh');
            return true;
          }
        }

        if (
          action === 'enable' &&
          code === ApiErrorCode.RelatedResourceDisabled
        ) {
          statusOrDeleteError.value =
            detailMessage || '上级类目仍处于停用状态，请先启用上级类目。';
          emit('refresh');
          return true;
        }

        if (action === 'delete') {
          if (code === ApiErrorCode.HasRelatedRecords) {
            statusOrDeleteError.value =
              detailMessage ||
              '该类目下仍有在册子节点（含已停用子节点），请先从最下层逐个删除子节点后再试。';
            emit('refresh');
            return true;
          }
          if (code === ApiErrorCode.DisableBeforeDelete && target) {
            emit('close');
            emit('refresh', target.id);
            emit('review', target.id);
            return true;
          }
        }

        return false;
      },
    },
  );
}

async function confirm() {
  if (editing) {
    validateSeq.value += 1;
    await formApi.validateAndSubmit();
    await nextTick();
    editorRef.value
      ?.querySelector<HTMLElement>(
        'input[aria-invalid=true], .ant-select-status-error input, .ant-input-status-error',
      )
      ?.focus();
  } else {
    void save();
  }
}

const confirmButtonText = computed(() => {
  if (editing) return '保存类目';
  return dialogTitles[action];
});
</script>

<template>
  <Modal
    :title="confirming ? `${dialogTitles[action]}类目？` : dialogTitles[action]"
    :closable="!busy"
  >
    <template v-if="confirming" #title>
      <ConfirmTitle
        :title="`${dialogTitles[action]}类目？`"
        :tone="destructive ? 'danger' : 'primary'"
      />
    </template>
    <!-- 详情视图 -->
    <div v-if="viewing && target" class="space-y-4">
      <nav
        v-if="viewAncestors.length > 0"
        aria-label="类目路径"
        class="erp-caption text-muted-foreground flex flex-wrap items-center gap-1"
      >
        <template v-for="ancestor in viewAncestors" :key="ancestor.id">
          <button
            type="button"
            class="hover:text-primary cursor-pointer rounded border-0 bg-transparent px-1 py-0.5 text-inherit transition-colors focus-visible:outline-2 focus-visible:outline-primary"
            @click="emit('selectNode', ancestor)"
          >
            {{ ancestor.name }}
          </button>
          <span aria-hidden="true">/</span>
        </template>
        <span class="text-foreground px-1 font-medium">{{ target.name }}</span>
      </nav>

      <div class="bg-muted/70 space-y-2 rounded-2xl px-4 py-3.5">
        <div class="flex items-start justify-between gap-3">
          <div class="erp-section-title min-w-0 flex-1 break-all">
            {{ target.name }}
          </div>
          <RecordStatus :status="target.status" />
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <NodeTypeBadge :node-type="target.node_type" compact />
          <span class="erp-caption text-muted-foreground tabular-nums">
            {{ target.code }}
          </span>
          <span
            v-if="viewAncestors.length === 0"
            class="erp-caption text-muted-foreground"
          >
            一级分类
          </span>
        </div>
      </div>

      <Alert
        v-if="viewParentDisabledNotice"
        type="warning"
        show-icon
        :title="viewParentDisabledNotice"
      />
      <Alert
        v-else-if="viewChildLimitNotice"
        type="info"
        show-icon
        :title="viewChildLimitNotice"
      />

      <dl class="erp-body grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3">
        <template v-if="showUnitInView">
          <dt class="text-foreground/75">统计单位</dt>
          <dd>{{ target.stat_unit || '—' }}</dd>
        </template>

        <dt class="text-foreground/75">排序编码</dt>
        <dd class="tabular-nums">
          {{ target.sort_order === null ? '—' : target.sort_order }}
        </dd>

        <template v-if="showChildrenCountInView && meta">
          <dt class="text-foreground/75">下级统计</dt>
          <dd class="tabular-nums">
            <template v-if="meta.hasChildren">
              {{ meta.node.children.length }} 个直接下级（共
              {{ meta.descendantCount }} 个后代）
            </template>
            <span v-else class="text-muted-foreground">暂无下级</span>
          </dd>
        </template>
      </dl>

      <section
        v-if="target.node_type === 'goods'"
        aria-labelledby="modal-category-skus-heading"
        class="border-border space-y-2 border-t pt-4"
      >
        <div class="flex items-center gap-2">
          <h4 id="modal-category-skus-heading" class="erp-section-title">
            默认规格
          </h4>
          <span
            class="erp-caption bg-muted text-muted-foreground rounded-full px-2 py-0.5 tabular-nums"
          >
            {{ target.default_skus.length }} 项
          </span>
        </div>
        <p class="erp-caption text-muted-foreground">
          新建货物档案时自动带入以下默认规格；调整默认规格只影响之后新建的货物档案。
        </p>

        <div
          v-if="target.default_skus.length === 0"
          class="erp-body border-border/80 bg-muted/30 text-muted-foreground rounded-xl border border-dashed px-4 py-4 text-center"
        >
          暂未配置默认规格，新建货物档案时不会自动生成规格型号。
        </div>

        <div v-else class="border-border/80 overflow-hidden rounded-xl border">
          <table class="erp-body w-full border-collapse text-left">
            <thead>
              <tr class="bg-muted/60 border-border/70 border-b">
                <th class="w-14 px-3 py-2 font-bold">序号</th>
                <th class="px-3 py-2 font-bold">规格名称</th>
                <th class="px-3 py-2 font-bold">型号</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(item, index) in target.default_skus"
                :key="`${item.name}-${index}`"
                class="border-border/60 border-b last:border-b-0"
              >
                <td class="text-muted-foreground px-3 py-2 tabular-nums">
                  {{ index + 1 }}
                </td>
                <td class="px-3 py-2 font-medium break-all">
                  {{ item.name }}
                </td>
                <td class="px-3 py-2 break-all">
                  <span v-if="item.model">{{ item.model }}</span>
                  <span v-else class="text-muted-foreground">—</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <RecordTimes :record="target" />
    </div>

    <!-- 启停与删除确认摘要 -->
    <RecordSummary
      v-if="target && confirming"
      :name="target.name"
      :detail="`${target.code} · ${nodeTypeLabels[target.node_type]}`"
      :status="target.status"
      :tone="destructive ? 'danger' : 'primary'"
      :headline="
        !invalidTarget && !statusOrDeleteError && !deleteBlockedByChildren
          ? confirmCopy?.headline
          : undefined
      "
      :notice="
        !invalidTarget && !statusOrDeleteError && !deleteBlockedByChildren
          ? confirmCopy?.notice
          : undefined
      "
    />

    <Alert
      v-if="invalidTarget"
      type="error"
      show-icon
      title="类目已不存在或你无权操作，请返回目录核对。"
    />
    <Alert
      v-else-if="statusOrDeleteError"
      type="error"
      show-icon
      :title="statusOrDeleteError"
    />
    <Alert
      v-else-if="deleteBlockedByChildren"
      type="warning"
      show-icon
      title="该类目下仍有在册子节点（含已停用子节点），请先从最下层逐个删除子节点后再删除此类目。"
    />

    <!-- 新增与编辑表单 -->
    <div v-if="editing" ref="editor" class="category-editor space-y-4">
      <Alert v-if="formError" type="error" show-icon :title="formError" />

      <section
        class="bg-card rounded-2xl px-4 pt-4 pb-1 shadow-sm sm:px-5 sm:pt-5"
      >
        <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 class="erp-section-title">类目资料</h3>
          <RecordStatus
            v-if="action === 'edit' && target"
            :status="target.status"
            :code="target.code"
          />
          <span
            v-else-if="isRootCreate"
            class="erp-caption text-muted-foreground"
          >
            一级分类（无上级）
          </span>
        </div>

        <div
          v-if="(action === 'edit' && target) || (isChildCreate && parentNode)"
          class="bg-muted/45 erp-body mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5"
        >
          <span class="text-foreground/75 break-all">
            上级类目：
            <strong class="text-foreground font-medium">
              {{ readonlyParentLabel }}
            </strong>
          </span>
          <NodeTypeBadge
            v-if="action === 'edit' && target"
            :node-type="target.node_type"
            compact
          />
          <NodeTypeBadge
            v-else-if="isChildCreate"
            node-type="category"
            compact
          />
        </div>

        <Form
          :class="{ 'category-form-single': !hasUnitInForm }"
          :inert="busy || invalidTarget"
        >
          <template v-if="isChildCreate" #node_type="{ componentField }">
            <div class="space-y-1.5">
              <div
                role="radiogroup"
                aria-label="节点类型"
                class="bg-muted grid w-full grid-cols-2 gap-1 rounded-xl p-1"
              >
                <button
                  v-for="item in nodeTypeOrder"
                  :key="item"
                  type="button"
                  role="radio"
                  :aria-checked="componentField.modelValue === item"
                  class="node-type-btn erp-body inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border-0 px-3 font-medium transition-all focus-visible:outline-2 focus-visible:outline-primary"
                  :class="
                    componentField.modelValue === item
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground bg-transparent'
                  "
                  @click="switchNodeType(item, componentField.onChange)"
                >
                  <span>{{ nodeTypeLabels[item] }}</span>
                </button>
              </div>
              <p class="erp-caption text-muted-foreground">
                {{
                  currentNodeType === 'goods'
                    ? '货物节点为叶节点，供货物档案引用，须填写统计单位，可配置默认规格。'
                    : '分类节点用于组织目录层级，最多六层，可继续添加下级类目。'
                }}
              </p>
            </div>
          </template>
        </Form>

        <p v-if="isRootCreate" class="erp-caption text-muted-foreground pb-3">
          保存后自动生成类目编码，默认启用。
        </p>
      </section>

      <DefaultSkuEditor
        v-if="currentNodeType === 'goods'"
        :rows="skuRows"
        :validate-seq="validateSeq"
        :inert="busy || invalidTarget"
        :can-undo="!!undoSnapshot"
        :removed-label="undoSnapshot?.label"
        @add="addSkuRow"
        @remove="removeSkuRow"
        @clear-all="clearAllSkuRows"
        @undo="undoSkuRemoval"
        @change="updateSkuRow"
      />
    </div>

    <template #footer>
      <template v-if="viewing && target">
        <div class="flex w-full items-center justify-between gap-2">
          <div>
            <Button
              v-if="canCreateChildInView"
              type="default"
              @click="emit('createChild', target)"
            >
              <template #icon><Plus class="size-4" /></template>
              新增下级
            </Button>
          </div>
          <div class="flex items-center gap-2">
            <Button type="default" @click="modalApi.close()">关闭</Button>
            <Button
              v-if="canWrite"
              type="primary"
              @click="emit('edit', target)"
            >
              编辑类目
            </Button>
          </div>
        </div>
      </template>
      <template v-else>
        <Button
          :type="editing ? 'text' : 'default'"
          :disabled="busy"
          @click="modalApi.close()"
        >
          取消
        </Button>
        <Button
          type="primary"
          :loading="busy"
          :danger="destructive"
          :disabled="invalidTarget || deleteBlockedByChildren"
          @click="confirm"
        >
          {{ confirmButtonText }}
        </Button>
      </template>
    </template>
  </Modal>
  <DiscardModal>{{ discardPrompt }}</DiscardModal>
</template>

<style scoped>
.category-editor :deep(.ant-input-number),
.category-editor :deep(.ant-select-single) {
  width: 100%;
  height: 40px;
  border-radius: 10px;
}

.category-editor
  :deep(
    .ant-input-number-outlined:not(
      .ant-input-number-disabled,
      .ant-input-number-status-error,
      .ant-input-number-status-warning
    )
  ) {
  border-color: var(--erp-field-border);
}

.category-editor
  :deep(
    .ant-input-number-outlined:not(
        .ant-input-number-disabled,
        .ant-input-number-status-error,
        .ant-input-number-status-warning
      ):hover
  ) {
  border-color: var(--erp-field-hover);
}

.category-editor
  :deep(
    .ant-input-number-outlined:not(
        .ant-input-number-disabled,
        .ant-input-number-status-error,
        .ant-input-number-status-warning
      ):focus-within
  ) {
  border-color: hsl(var(--primary));
}

/* 仅收缩顶层表单栅格为单列，避免误伤节点类型分段控件等内部 .grid 容器。 */
.category-editor .category-form-single :deep(.category-form-grid) {
  grid-template-columns: minmax(0, 1fr);
}

.category-editor :deep(.ant-input-number-input) {
  height: 38px;
  text-align: left;
}

.node-type-btn:active:not(:disabled) {
  transform: scale(0.98);
}

@media (prefers-reduced-motion: reduce) {
  .node-type-btn:active:not(:disabled) {
    transform: none;
  }
}
</style>
