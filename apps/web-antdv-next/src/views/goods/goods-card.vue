<script setup lang="ts">
import type { GoodsSkuPanelState } from './model';

import type { EntityStatus, GoodsListItem, GoodsSkuItem } from '#/api';

import { computed, shallowRef, watch } from 'vue';

import { Button } from 'antdv-next';

import TableStatusCell from '#/components/table/table-status-cell.vue';

const {
  item,
  hierarchyPath,
  expanded,
  skuState = undefined,
  allowed = false,
  statusDisabled = false,
  focused = false,
} = defineProps<{
  allowed?: boolean;
  expanded: boolean;
  focused?: boolean;
  hierarchyPath: string;
  item: GoodsListItem;
  skuState?: GoodsSkuPanelState;
  statusDisabled?: boolean;
}>();

const emit = defineEmits<{
  retrySkus: [id: string];
  toggleExpand: [id: string];
  toggleStatus: [item: GoodsListItem, next: EntityStatus];
  viewDetail: [item: GoodsListItem];
  viewSkuDetail: [item: GoodsListItem, sku: GoodsSkuItem];
}>();

const isDisabled = computed(() => item.status === 'disabled');
const hasOpened = shallowRef(expanded);
watch(
  () => expanded,
  (isOpen) => {
    if (isOpen) hasOpened.value = true;
  },
);
const cardClasses = computed(() => ({
  'is-open': expanded,
  'is-disabled': isDisabled.value,
  'is-focused': focused,
}));
const skus = computed(() => skuState?.items ?? []);
const skusLoading = computed(() => Boolean(skuState?.loading));
const skusFailed = computed(() => Boolean(skuState?.failed));
const skuViewKey = computed(() => {
  if (skusLoading.value) return 'loading';
  if (skusFailed.value) return 'failed';
  if (skus.value.length === 0) return 'empty';
  return 'table';
});
const unitText = computed(() => item.stat_unit || '');
const panelId = computed(() => `goods-skus-${item.id}`);

function handleHeadClick(event: MouseEvent) {
  const target = event.target as HTMLElement | null;
  if (target?.closest('[data-stop-expand="true"]')) return;
  emit('toggleExpand', item.id);
}

function handleHeadKeydown(event: KeyboardEvent) {
  const target = event.target as HTMLElement | null;
  if (target?.closest('[data-stop-expand="true"]')) return;
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    emit('toggleExpand', item.id);
  }
}
</script>

<template>
  <article class="goods-spu-card" :class="cardClasses">
    <!-- 折叠卡片头部：点击主体或箭头平滑展开，点击状态开关与查看详情独立触发 -->
    <div
      class="goods-spu-head"
      role="button"
      tabindex="0"
      :aria-expanded="expanded"
      :aria-controls="panelId"
      @click="handleHeadClick"
      @keydown="handleHeadKeydown"
    >
      <!-- 左侧：货物识别区 -->
      <div class="goods-area-id flex min-w-0 items-center gap-3">
        <span class="goods-symbol" aria-hidden="true">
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
          <div
            class="erp-section-title truncate"
            :class="isDisabled ? 'text-foreground/70' : 'text-foreground'"
            :title="item.name"
          >
            <span class="font-bold">{{ item.brand.name }}</span>
            <span aria-hidden="true" class="mx-1 opacity-55">·</span>
            <span>{{ item.goods_category.name }}</span>
          </div>
          <div
            class="erp-caption text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5"
          >
            <span class="truncate" :title="hierarchyPath">
              {{ hierarchyPath }}
            </span>
            <span aria-hidden="true" class="opacity-45">·</span>
            <span class="tabular-nums">{{ item.code }}</span>
          </div>
        </div>
      </div>

      <!-- 中部：2 格对齐汇总信息框（零售价区间 / 可用库存，当前一期按占位展示） -->
      <div class="goods-area-facts goods-spu-facts">
        <div class="goods-fact-cell">
          <span class="erp-caption text-muted-foreground whitespace-nowrap">
            零售价区间
          </span>
          <div class="goods-fact-val erp-section-title">
            <span class="goods-fact-placeholder erp-body text-muted-foreground">
              —
            </span>
          </div>
        </div>
        <div class="goods-fact-cell">
          <span class="erp-caption text-muted-foreground whitespace-nowrap">
            可用库存
          </span>
          <div class="goods-fact-val erp-section-title">
            <span class="goods-fact-placeholder erp-body text-muted-foreground">
              —
            </span>
            <span v-if="unitText" class="erp-caption text-muted-foreground">
              {{ unitText }}
            </span>
          </div>
        </div>
      </div>

      <!-- 右侧操作区：22px 启停开关（管理员）/ 只读胶囊（普通用户） + 查看详情 -->
      <div
        class="goods-area-actions flex items-center gap-3"
        data-stop-expand="true"
      >
        <div class="flex w-[64px] justify-center">
          <TableStatusCell
            :status="item.status"
            :editable="allowed"
            :disabled="statusDisabled"
            :label="`${item.name} · ${item.code} · 状态`"
            @toggle="emit('toggleStatus', item, $event)"
          />
        </div>
        <Button
          type="link"
          size="small"
          class="goods-detail-link"
          @click.stop="emit('viewDetail', item)"
        >
          查看详情
        </Button>
      </div>

      <!-- 圆形旋转展开箭头 -->
      <span class="goods-area-chev goods-chevron" aria-hidden="true">
        <svg
          class="size-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </span>
    </div>

    <!-- 展开区：首次展开后保留 DOM 并以 inert 隔离焦点，确保展开/收回双向平滑过渡且可随时打断 -->
    <div
      :id="panelId"
      class="goods-spu-collapse"
      role="region"
      :aria-label="`${item.name} 规格型号列表`"
      :aria-hidden="!expanded"
      :inert="!expanded"
    >
      <div class="goods-spu-collapse-inner">
        <div v-if="hasOpened" class="goods-sku-section">
          <!-- 加载中 -->
          <div
            v-if="skuViewKey === 'loading'"
            class="space-y-2.5 px-4 py-4"
            role="status"
            aria-label="正在加载规格型号"
          >
            <div class="goods-skeleton-line h-5 w-full"></div>
            <div class="goods-skeleton-line h-5 w-4/5"></div>
          </div>

          <!-- 加载失败 -->
          <div
            v-else-if="skuViewKey === 'failed'"
            class="goods-sku-reveal erp-body text-muted-foreground flex items-center justify-center gap-2 px-4 py-5"
          >
            <span>规格型号加载失败</span>
            <Button
              type="link"
              size="small"
              @click="emit('retrySkus', item.id)"
            >
              重试
            </Button>
          </div>

          <!-- 无规格 -->
          <div
            v-else-if="skuViewKey === 'empty'"
            class="goods-sku-reveal goods-sku-empty erp-body text-muted-foreground px-4 py-5 text-center"
          >
            暂无规格型号，请点击「查看详情」前往详情页录入与维护
          </div>

          <!-- 7 列全宽规格明细：规格名称 → 型号 → 规格编号 → 零售价 → 可用库存 → 库存状态 → 操作 -->
          <div v-else class="goods-sku-reveal goods-sku-scroll" role="table">
            <div class="goods-sku-row goods-sku-head erp-body" role="row">
              <span role="columnheader">规格名称</span>
              <span role="columnheader">型号</span>
              <span role="columnheader">规格编号</span>
              <span role="columnheader" class="text-right">零售价</span>
              <span role="columnheader" class="text-right">可用库存</span>
              <span role="columnheader" class="text-center">库存状态</span>
              <span role="columnheader" class="text-center">操作</span>
            </div>
            <div role="rowgroup">
              <div
                v-for="sku in skus"
                :key="sku.id"
                class="goods-sku-row goods-sku-item erp-body"
                role="row"
              >
                <span
                  role="cell"
                  class="text-foreground truncate font-semibold"
                  :title="sku.name"
                >
                  {{ sku.name }}
                </span>
                <span
                  role="cell"
                  class="text-foreground/75 truncate tabular-nums"
                  :title="sku.model || undefined"
                >
                  {{ sku.model || '—' }}
                </span>
                <span
                  role="cell"
                  class="erp-caption text-muted-foreground tabular-nums"
                >
                  {{ sku.code }}
                </span>
                <span
                  role="cell"
                  class="erp-numeric text-muted-foreground font-medium"
                >
                  —
                </span>
                <span
                  role="cell"
                  class="erp-numeric text-muted-foreground font-medium"
                >
                  —
                  <span
                    v-if="sku.stat_unit || unitText"
                    class="erp-caption ml-1"
                  >
                    {{ sku.stat_unit || unitText }}
                  </span>
                </span>
                <span
                  role="cell"
                  class="text-muted-foreground text-center font-medium"
                >
                  —
                </span>
                <span role="cell" class="flex justify-center">
                  <Button
                    type="link"
                    size="small"
                    @click="emit('viewSkuDetail', item, sku)"
                  >
                    查看详情
                  </Button>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </article>
</template>

<style scoped>
.goods-spu-card {
  overflow: hidden;
  background-color: color-mix(
    in srgb,
    hsl(var(--card)),
    hsl(var(--foreground)) 1.5%
  );
  border: 1px solid
    color-mix(in srgb, hsl(var(--border)), hsl(var(--foreground)) 6%);
  border-radius: 16px;
  box-shadow: 0 1px 3px hsl(var(--foreground) / 3%);
  transition:
    border-color 160ms ease,
    box-shadow 260ms cubic-bezier(0.22, 0.82, 0.23, 1),
    background-color 180ms ease;
}

.goods-spu-card:hover {
  border-color: color-mix(
    in srgb,
    hsl(var(--border)),
    hsl(var(--foreground)) 14%
  );
  box-shadow: 0 4px 14px hsl(var(--foreground) / 5.5%);
}

.goods-spu-card.is-open {
  background-color: hsl(var(--card));
  border-color: color-mix(
    in srgb,
    hsl(var(--border)),
    hsl(var(--foreground)) 14%
  );
  box-shadow:
    0 8px 24px hsl(var(--foreground) / 7%),
    0 2px 6px hsl(var(--foreground) / 3.5%);
}

.goods-spu-card.is-focused {
  border-color: hsl(var(--primary));
  box-shadow:
    0 0 0 3px hsl(var(--primary) / 14%),
    0 8px 24px hsl(var(--foreground) / 7%);
  animation: goods-focus-settle 680ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes goods-focus-settle {
  0% {
    box-shadow:
      0 0 0 6px hsl(var(--primary) / 24%),
      0 8px 24px hsl(var(--foreground) / 7%);
  }

  100% {
    box-shadow:
      0 0 0 3px hsl(var(--primary) / 14%),
      0 8px 24px hsl(var(--foreground) / 7%);
  }
}

.goods-spu-head {
  display: grid;
  grid-template-columns: minmax(260px, 1fr) 280px auto 34px;
  gap: 14px;
  align-items: center;
  min-height: 80px;
  padding: 11px 16px;
  cursor: pointer;
  transition: background-color 140ms ease;
}

.goods-spu-head:hover {
  background-color: hsl(var(--primary) / 3%);
}

.goods-spu-head:active:not(:has([data-stop-expand='true']:active)) {
  background-color: hsl(var(--primary) / 6%);
}

.goods-spu-head:active:not(:has([data-stop-expand='true']:active))
  .goods-symbol {
  transform: scale(0.96);
}

.goods-spu-head:active:not(:has([data-stop-expand='true']:active))
  .goods-chevron {
  transform: scale(0.92);
}

.goods-spu-card.is-open
  .goods-spu-head:active:not(:has([data-stop-expand='true']:active))
  .goods-chevron {
  transform: rotate(180deg) scale(0.92);
}

.goods-spu-head:focus-visible {
  outline: 2px solid hsl(var(--primary));
  outline-offset: -2px;
}

.goods-symbol {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 42px;
  height: 42px;
  color: hsl(var(--primary));
  background: linear-gradient(
    145deg,
    hsl(var(--primary) / 10%),
    hsl(var(--card))
  );
  border: 1px solid hsl(var(--primary) / 16%);
  border-radius: 12px;
  transition:
    color 180ms ease,
    background-color 180ms ease,
    border-color 180ms ease,
    transform 120ms ease-out;
}

.goods-spu-card.is-disabled .goods-symbol {
  color: hsl(var(--muted-foreground));
  background: hsl(var(--muted));
  border-color: hsl(var(--border));
}

.goods-spu-facts {
  display: grid;
  grid-template-columns: 144px 136px;
  align-items: stretch;
  width: 280px;
  min-height: 56px;
  overflow: hidden;
  background-color: color-mix(in srgb, hsl(var(--muted)), hsl(var(--card)) 35%);
  border: 1px solid
    color-mix(in srgb, hsl(var(--border)), hsl(var(--foreground)) 5%);
  border-radius: 12px;
}

.goods-fact-cell {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  padding: 6px 13px;
}

.goods-fact-cell + .goods-fact-cell {
  border-left: 1px solid
    color-mix(in srgb, hsl(var(--border)), hsl(var(--foreground)) 6%);
}

.goods-fact-val {
  display: flex;
  gap: 6px;
  align-items: baseline;
  min-height: 24px;
  font-variant-numeric: tabular-nums;
  color: hsl(var(--foreground));
  white-space: nowrap;
}

.goods-fact-placeholder {
  font-weight: 600;
}

.goods-detail-link {
  padding-inline: 8px;
  border-radius: 8px;
}

.goods-chevron {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  color: hsl(var(--muted-foreground));
  background-color: hsl(var(--foreground) / 6%);
  border-radius: 999px;
  transition:
    color 150ms ease,
    background-color 150ms ease,
    transform 280ms cubic-bezier(0.22, 1, 0.36, 1);
}

.goods-spu-head:hover .goods-chevron {
  color: hsl(var(--foreground));
}

.goods-spu-card.is-open .goods-chevron {
  color: hsl(var(--primary));
  background-color: hsl(var(--primary) / 10%);
  transform: rotate(180deg);
}

.goods-spu-collapse {
  display: grid;
  visibility: hidden;
  grid-template-rows: 0fr;
  opacity: 0;
  transition:
    grid-template-rows 240ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity 180ms ease-out,
    visibility 0s linear 240ms;
}

.goods-spu-card.is-open .goods-spu-collapse {
  visibility: visible;
  grid-template-rows: 1fr;
  opacity: 1;
  transition:
    grid-template-rows 280ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity 220ms ease-out,
    visibility 0s linear 0s;
}

.goods-spu-collapse-inner {
  min-height: 0;
  overflow: hidden;
}

.goods-sku-section {
  background-color: hsl(var(--card));
  border-top: 1px solid
    color-mix(in srgb, hsl(var(--border)), hsl(var(--foreground)) 6%);
  transform: translateY(-6px);
  transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
}

.goods-spu-card.is-open .goods-sku-section {
  transform: translateY(0);
  transition: transform 280ms cubic-bezier(0.22, 1, 0.36, 1);
}

.goods-sku-reveal {
  animation: goods-sku-reveal 160ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes goods-sku-reveal {
  from {
    opacity: 0;
    transform: translateY(3px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.goods-sku-empty {
  background-color: color-mix(
    in srgb,
    hsl(var(--card)),
    hsl(var(--foreground)) 1.5%
  );
}

.goods-sku-row {
  display: grid;
  grid-template-columns:
    minmax(195px, 1.8fr) minmax(112px, 0.95fr)
    118px 104px 112px 106px 92px;
  gap: 12px;
  align-items: center;
  padding-inline: 16px;
}

.goods-sku-head {
  min-height: 40px;
  font-weight: 700;
  color: hsl(var(--foreground));
  background-color: color-mix(
    in srgb,
    hsl(var(--card)),
    hsl(var(--foreground)) 4.5%
  );
  border-bottom: 1px solid
    color-mix(in srgb, hsl(var(--border)), hsl(var(--foreground)) 6%);
}

.goods-sku-item {
  min-height: 48px;
  padding-block: 8px;
  border-bottom: 1px solid
    color-mix(in srgb, hsl(var(--border)), hsl(var(--foreground)) 4%);
  transition: background-color 120ms ease;
}

.goods-sku-item:last-child {
  border-bottom: 0;
}

.goods-sku-item:hover {
  background-color: hsl(var(--primary) / 3%);
}

.goods-skeleton-line {
  background-color: hsl(var(--foreground) / 8%);
  border-radius: 6px;
  animation: goods-pulse 1.1s ease-in-out infinite;
}

@keyframes goods-pulse {
  0%,
  100% {
    opacity: 0.45;
  }

  50% {
    opacity: 0.9;
  }
}

@media (max-width: 1120px) {
  .goods-spu-head {
    grid-template-areas:
      'id actions chev'
      'facts facts facts';
    grid-template-columns: minmax(0, 1fr) auto 34px;
    gap: 10px;
  }

  .goods-area-id {
    grid-area: id;
  }

  .goods-area-facts {
    grid-area: facts;
    width: 100%;
  }

  .goods-area-actions {
    grid-area: actions;
  }

  .goods-area-chev {
    grid-area: chev;
  }

  .goods-spu-facts {
    grid-template-columns: 1fr 1fr;
    width: 100%;
  }
}

@media (max-width: 960px) {
  .goods-sku-scroll {
    overflow-x: auto;
  }

  .goods-sku-row {
    min-width: 890px;
  }
}

@media (max-width: 600px) {
  .goods-spu-head {
    grid-template-areas:
      'id chev'
      'facts facts'
      'actions actions';
    grid-template-columns: minmax(0, 1fr) 34px;
  }

  .goods-area-actions {
    justify-self: end;
  }
}

@media (prefers-reduced-motion: reduce) {
  .goods-spu-card,
  .goods-symbol,
  .goods-chevron {
    transition:
      color 140ms ease,
      background-color 140ms ease,
      border-color 140ms ease;
  }

  .goods-spu-card.is-focused {
    animation: none;
  }

  .goods-spu-head:active:not(:has([data-stop-expand='true']:active))
    .goods-symbol,
  .goods-spu-head:active:not(:has([data-stop-expand='true']:active))
    .goods-chevron {
    transform: none;
  }

  .goods-spu-collapse,
  .goods-spu-card.is-open .goods-spu-collapse {
    transition: opacity 150ms ease;
  }

  .goods-sku-section,
  .goods-spu-card.is-open .goods-sku-section {
    transform: none;
    transition: none;
  }

  .goods-sku-reveal {
    animation: none;
  }

  .goods-skeleton-line {
    animation: none;
  }
}
</style>
