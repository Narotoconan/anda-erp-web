<script setup lang="ts">
import type { SupplierAction } from './model';

import type {
  Supplier,
  SupplierContact,
  SupplierInput,
  SupplierSource,
} from '#/api';

import {
  computed,
  nextTick,
  onMounted,
  ref,
  shallowRef,
  useTemplateRef,
} from 'vue';

import { useVbenModal } from '@vben/common-ui';
import { useAccessStore, useUserStore } from '@vben/stores';

import { Alert, Button, Input, message } from 'antdv-next';

import { useVbenForm } from '#/adapter/form';
import {
  createSupplierApi,
  deleteSupplierApi,
  setSupplierStatusApi,
  updateSupplierApi,
} from '#/api';
import {
  ApiErrorCode,
  getApiErrorCode,
  getApiErrorMessage,
  isWriteResultUncertain,
} from '#/api/error-codes';
import { useDiscardGuard } from '#/composables/use-discard-guard';
import {
  detailModalOptions,
  editorFieldConfig,
  editorModalOptions,
} from '#/forms/editor';
import { discardPrompt, unchangedMessage } from '#/forms/labels';
import RecordStatus from '#/forms/record-status.vue';
import RecordSummary from '#/forms/record-summary.vue';

import ContactEditor from './contact-editor.vue';
import {
  canWrite,
  contactError,
  detectPlatformFromUrl,
  normalizeSupplier,
  quickPlatforms,
  sourceLabels,
  sourceOrder,
  supplierChanges,
  validShop,
} from './model';
import { supplierFields } from './schema';
import SupplierDetails from './supplier-details.vue';

const props = defineProps<{ action: SupplierAction; target?: Supplier }>();
const emit = defineEmits<{
  close: [];
  review: [supplier: Supplier];
  refresh: [page?: number];
}>();

const dialogTitles = {
  create: '新建供应商',
  edit: '编辑供应商',
  view: '供应商详情',
  enable: '启用',
  disable: '停用',
  delete: '删除',
};
const notices: Partial<Record<SupplierAction, string>> = {
  enable: '启用后，新增业务可再次选择此供应商。',
  disable:
    '停用后，新增业务将无法选择此供应商。已有记录保留，供应商名称仍被占用。',
  delete:
    '删除后无法恢复。已有记录保留原关联，新建同名供应商不会继承这些记录。',
};
const { action, target } = props;
const users = useUserStore();

const access = useAccessStore();
const token = access.accessToken;

const busy = shallowRef(false);
const conflict = shallowRef<string>();
const invalidTarget = shallowRef(false);
const editing = action === 'create' || action === 'edit';
const changingStatus = action === 'enable' || action === 'disable';
const destructive = action === 'disable' || action === 'delete';

const contacts = ref<SupplierContact[]>(
  (target?.contacts ?? []).map((row) => ({ ...row })),
);
const removed = shallowRef<{ row: SupplierContact; index: number }>();

const removedName = computed(() => {
  if (!removed.value) return '';
  const text =
    removed.value.row.name.trim() || removed.value.row.contact_info.trim();
  const chars = [...text];
  return chars.length > 8 ? `${chars.slice(0, 8).join('')}…` : text;
});

function removeContact(index: number) {
  const [row] = contacts.value.splice(index, 1);
  if (row && (row.name.trim() || row.contact_info.trim()))
    removed.value = { row, index };
}
function undoRemoval() {
  if (!removed.value || contacts.value.length >= 5) return;
  contacts.value.splice(removed.value.index, 0, removed.value.row);
  removed.value = undefined;
}
function addContact() {
  if (contacts.value.length < 5)
    contacts.value.push({ name: '', contact_info: '' });
}
function updateContact(
  index: number,
  field: keyof SupplierContact,
  value: string,
) {
  const row = contacts.value[index];
  if (row) row[field] = value;
}

const editor = useTemplateRef<HTMLElement>('editor');
const validateSeq = shallowRef(0);
const currentSource = shallowRef<SupplierSource>(
  target?.source ?? 'regional_agent',
);
const currentPlatform = shallowRef(target?.purchase_platform ?? '');
const autoDetectedPlatform = shallowRef('');
const clearShop = computed(
  () =>
    target?.source === 'online_shop' && currentSource.value !== 'online_shop',
);
const detail = action === 'view' ? target : undefined;
const schema = editing ? supplierFields(target) : [];

const [Form, formApi] = useVbenForm({
  commonConfig: editorFieldConfig,
  wrapperClass:
    'grid-cols-1 gap-x-4 sm:grid-cols-[minmax(0,38fr)_minmax(0,62fr)]',
  layout: 'vertical',
  schema,
  showDefaultActions: false,
  handleValuesChange(values) {
    if (values.source) currentSource.value = values.source as SupplierSource;
    currentPlatform.value = String(values.purchase_platform ?? '');
    conflict.value = undefined;
  },
  handleSubmit: (values) =>
    save({ ...values, contacts: contacts.value } as SupplierInput),
});

function pickQuickPlatform(platform: string) {
  autoDetectedPlatform.value = '';
  currentPlatform.value = platform;
  formApi.setFieldValue('purchase_platform', platform, true);
}

function handlePlatformChange(value: string, onChange: (val: string) => void) {
  autoDetectedPlatform.value = '';
  currentPlatform.value = value;
  onChange(value);
}

function handleShopUrlChange(value: string, onChange: (val: string) => void) {
  onChange(value);
  if (!currentPlatform.value.trim()) {
    const detected = detectPlatformFromUrl(value);
    if (detected) {
      currentPlatform.value = detected;
      autoDetectedPlatform.value = detected;
      formApi.setFieldValue('purchase_platform', detected, true);
    }
  }
}

function openShopPreview(url: string) {
  const trimmed = url.trim();
  if (!validShop(trimmed)) return;
  window.open(trimmed, '_blank', 'noopener,noreferrer');
}

function revertToOnlineShop() {
  currentSource.value = 'online_shop';
  formApi.setFieldValue('source', 'online_shop', true);
}

const { canClose, DiscardModal } = useDiscardGuard(
  () =>
    !!formApi.form.meta?.dirty ||
    JSON.stringify(target?.contacts ?? []) !== JSON.stringify(contacts.value),
  () => busy.value,
);

const [Modal, modalApi] = useVbenModal({
  closeOnClickModal: false,
  fullscreenButton: false,
  ...(action === 'view'
    ? {
        ...detailModalOptions,
        class:
          'w-[780px] max-w-[calc(100vw-24px)] rounded-[22px]! overflow-hidden',
      }
    : editorModalOptions(editing, changingStatus)),
  onBeforeClose: canClose,
  onOpenChange(open) {
    if (!open) emit('close');
  },
});

onMounted(() => modalApi.open());

async function save(values?: SupplierInput) {
  if (
    busy.value ||
    invalidTarget.value ||
    token !== access.accessToken ||
    !canWrite(users.userRoles)
  )
    return;

  if (
    editing &&
    contacts.value.some((row) => {
      const error = contactError(row);
      return error.name || error.contact_info;
    })
  ) {
    return;
  }
  conflict.value = undefined;
  busy.value = true;
  try {
    if (action === 'create' && values) {
      await createSupplierApi(normalizeSupplier(values));
    } else if (target) {
      switch (action) {
        case 'delete': {
          if (target.status !== 'disabled') return;
          await deleteSupplierApi(target.id);
          break;
        }
        case 'disable':
        case 'enable': {
          await setSupplierStatusApi(
            target.id,
            action === 'enable' ? 'enabled' : 'disabled',
          );
          break;
        }
        case 'edit': {
          if (!values) return;
          const changes = supplierChanges(target, values);
          if (Object.keys(changes).length === 0) {
            message.info(unchangedMessage);
            return;
          }
          await updateSupplierApi(target.id, changes);
          break;
        }
        default: {
          return;
        }
      }
    } else return;
  } catch (error) {
    if (token !== access.accessToken) return;
    const code = getApiErrorCode(error);
    if (editing && code === ApiErrorCode.NameExists) {
      conflict.value = [
        getApiErrorMessage(error),
        '请核对同名供应商，包括已停用的档案。',
      ]
        .filter(Boolean)
        .join(' ');
    } else if (
      action === 'delete' &&
      code === ApiErrorCode.DisableBeforeDelete &&
      target
    ) {
      emit('close');
      emit('refresh');
      emit('review', target);
    } else {
      invalidTarget.value =
        code === ApiErrorCode.ResourceNotFound ||
        code === ApiErrorCode.Forbidden;
      if (invalidTarget.value || isWriteResultUncertain(code)) emit('refresh');
    }
    return;
  } finally {
    busy.value = false;
  }
  if (token !== access.accessToken) return;
  message.success('操作成功');
  emit('close');
  emit('refresh', action === 'create' ? 1 : undefined);
}

async function confirm() {
  if (editing) {
    validateSeq.value += 1;
    await formApi.validateAndSubmit();
    await nextTick();
    editor.value
      ?.querySelector<HTMLElement>(
        'input[aria-invalid=true], .ant-select-status-error input, .ant-input-status-error, [role=radiogroup][aria-invalid=true] button',
      )
      ?.focus();
  } else {
    void save();
  }
}
</script>

<template>
  <Modal
    :title="
      changingStatus ? `${dialogTitles[action]}供应商？` : dialogTitles[action]
    "
    :closable="!busy"
  >
    <RecordSummary
      v-if="target && !editing && action !== 'view'"
      :name="target.name"
      :detail="`${target.code} · ${sourceLabels[target.source]}`"
      :status="target.status"
      :notice="changingStatus && !invalidTarget ? notices[action] : undefined"
    />
    <Alert
      v-if="invalidTarget"
      type="error"
      show-icon
      title="供应商已不存在或你无权操作，请返回列表核对。"
    />
    <Alert
      v-else-if="!changingStatus && target && !editing && action !== 'view'"
      :type="destructive ? 'warning' : 'info'"
      show-icon
      :title="notices[action]"
    />
    <SupplierDetails v-if="detail" :supplier="detail" />
    <div v-if="editing" ref="editor" class="supplier-editor space-y-4">
      <Alert v-if="conflict" type="error" show-icon :title="conflict" />
      <section
        class="bg-card rounded-2xl px-4 pt-4 pb-1 shadow-sm sm:px-5 sm:pt-5"
      >
        <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 class="erp-section-title">基本资料</h3>
          <RecordStatus
            v-if="target"
            :status="target.status"
            :code="target.code"
          />
        </div>
        <Form :inert="busy || invalidTarget">
          <template #source="{ componentField }">
            <div
              role="radiogroup"
              aria-label="供应商来源"
              class="source-picker bg-muted grid w-full grid-cols-2 gap-1 rounded-xl p-1 sm:grid-cols-4"
            >
              <button
                v-for="item in sourceOrder"
                :key="item"
                type="button"
                role="radio"
                :aria-checked="componentField.modelValue === item"
                class="source-picker-btn erp-body inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border-0 px-2 font-medium transition-all focus-visible:outline-2 focus-visible:outline-primary"
                :class="
                  componentField.modelValue === item
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground bg-transparent'
                "
                @click="componentField.onChange(item)"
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
                    v-if="item === 'manufacturer_direct'"
                    d="M2.5 17.5h15M4 17.5V9l4-2.5V9l4-2.5V17.5M12 10.5l4-2v9M7 13h1.5M10.5 13H12M14 13h.5M5 6.5V3.5h2v2"
                  />
                  <g v-else-if="item === 'regional_agent'">
                    <circle cx="10" cy="6" r="2.2" />
                    <circle cx="4.8" cy="14.2" r="2" />
                    <circle cx="15.2" cy="14.2" r="2" />
                    <path d="M8.7 7.8 6 12.4M11.3 7.8l2.7 4.6M7 14.2h6" />
                  </g>
                  <g v-else-if="item === 'online_shop'">
                    <path d="M3 8.5h14l-1.2-4.5H4.2L3 8.5Z" />
                    <path d="M4.5 8.5v8h11v-8M8 16.5v-4h4v4" />
                  </g>
                  <g v-else>
                    <rect x="3.5" y="4.5" width="13" height="11" rx="2" />
                    <path d="M7.5 10h.01M10 10h.01M12.5 10h.01" />
                  </g>
                </svg>
                <span>{{ sourceLabels[item] }}</span>
              </button>
            </div>
          </template>
          <template #purchase_platform="{ componentField }">
            <Input
              :value="componentField.modelValue ?? ''"
              placeholder="如 1688"
              :maxlength="10"
              @update:value="
                handlePlatformChange($event, componentField.onChange)
              "
              @blur="componentField.onBlur"
            />
          </template>
          <template #shop_url="{ componentField }">
            <div class="flex w-full items-center gap-1.5">
              <Input
                class="min-w-0 flex-1"
                :value="componentField.modelValue ?? ''"
                placeholder="https://"
                @update:value="
                  handleShopUrlChange($event, componentField.onChange)
                "
                @blur="componentField.onBlur"
              />
              <Button
                class="h-10 shrink-0 rounded-[10px] px-3"
                :disabled="!validShop(String(componentField.modelValue ?? ''))"
                title="在新标签页打开刚填写的店铺链接"
                @click="
                  openShopPreview(String(componentField.modelValue ?? ''))
                "
              >
                打开 ↗
              </Button>
            </div>
          </template>
        </Form>

        <div
          v-if="currentSource === 'online_shop'"
          class="bg-muted/50 mb-4 flex flex-wrap items-center gap-2.5 rounded-xl px-3.5 py-3"
        >
          <span class="erp-body text-foreground/80 font-medium">
            常用平台：
          </span>
          <button
            v-for="platform in quickPlatforms"
            :key="platform"
            type="button"
            class="erp-body inline-flex h-9 cursor-pointer items-center rounded-full border px-3.5 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary"
            :class="
              currentPlatform.trim() === platform
                ? 'border-primary bg-primary/12 text-primary font-semibold'
                : 'border-foreground/20 bg-card text-foreground hover:border-primary hover:text-primary'
            "
            @click="pickQuickPlatform(platform)"
          >
            {{ platform }}
          </button>
          <span
            v-if="autoDetectedPlatform"
            class="erp-body text-primary ml-auto font-medium"
          >
            已根据链接自动填入「{{ autoDetectedPlatform }}」
          </span>
        </div>

        <div
          v-if="clearShop"
          class="erp-body mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/60 bg-amber-50 px-3.5 py-2.5 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-200"
          role="status"
        >
          <span>保存后将清空原采购平台和店铺链接，保存前切回可恢复。</span>
          <Button
            type="link"
            size="small"
            class="px-1"
            @click="revertToOnlineShop"
          >
            切回线上店铺
          </Button>
        </div>

        <p v-if="!target" class="erp-caption text-muted-foreground pb-4">
          保存后自动生成供应商编号，默认启用。
        </p>
      </section>
      <ContactEditor
        :rows="contacts"
        :validate-seq="validateSeq"
        :inert="busy || invalidTarget"
        :can-undo="!!removed && contacts.length < 5"
        :removed-name="removedName"
        @add="addContact"
        @remove="removeContact"
        @undo="undoRemoval"
        @change="updateContact"
      />
    </div>
    <template #footer>
      <Button
        :type="editing ? 'text' : 'default'"
        :disabled="busy"
        @click="modalApi.close()"
      >
        {{ action === 'view' ? '关闭' : '取消' }}
      </Button>
      <Button
        v-if="action !== 'view'"
        type="primary"
        :loading="busy"
        :danger="destructive"
        :disabled="invalidTarget"
        @click="confirm"
      >
        {{ editing ? '保存供应商' : dialogTitles[action] }}
      </Button>
    </template>
  </Modal>
  <DiscardModal>{{ discardPrompt }}</DiscardModal>
</template>

<style scoped>
.source-picker-btn:active {
  transform: scale(0.98);
}

@media (prefers-reduced-motion: reduce) {
  .source-picker-btn:active {
    transform: none;
  }
}
</style>
