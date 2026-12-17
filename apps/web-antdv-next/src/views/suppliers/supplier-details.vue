<script setup lang="ts">
import type { Supplier } from '#/api';

import { computed, onBeforeUnmount, shallowRef, useId, watch } from 'vue';

import {
  Button,
  Checkbox,
  message,
  Pagination,
  Select,
  Tabs,
  Tooltip,
} from 'antdv-next';

import {
  getPurchaseOrderApi,
  getSupplierRatingApi,
  getSupplierReviewsApi,
} from '#/api';
import ContactItem from '#/forms/contact-item.vue';
import RecordStatus from '#/forms/record-status.vue';
import RecordTimes from '#/forms/record-times.vue';
import { formatApiTime } from '#/utils/format-api-time';

import { formatShopHost, sourceLabels, validShop } from './model';
import SourceBadge from './source-badge.vue';
import { useSupplierQuery } from './use-supplier-query';

const props = defineProps<{ supplier: Supplier }>();

const uid = useId();
const tab = shallowRef<'basic' | 'reviews'>('basic');
const commented = shallowRef(false);
const page = shallowRef(1);
const score = shallowRef<number>();
const copiedShopUrl = shallowRef(false);
let copyTimer: ReturnType<typeof setTimeout> | undefined;

const id = props.supplier.id;
const rating = useSupplierQuery((signal) => getSupplierRatingApi(id, signal));
const summary = rating.data;
const hasRating = computed(
  () =>
    !!summary.value?.rating_count && typeof summary.value.rating === 'number',
);

const tabs = computed(() => [
  { key: 'basic', label: '基本资料' },
  {
    key: 'reviews',
    label: hasRating.value
      ? `评价明细（${summary.value?.rating_count}）`
      : '评价明细',
  },
]);

const distribution = computed(() => {
  const r = summary.value;
  if (!r) return [];
  const total = r.rating_count || 0;
  const counts = [
    r.five_star_count,
    r.four_star_count,
    r.three_star_count,
    r.two_star_count,
    r.one_star_count,
  ];
  return counts.map((count, index) => ({
    star: 5 - index,
    count: count ?? 0,
    percent: total > 0 ? Math.round(((count ?? 0) / total) * 100) : 0,
  }));
});

const summaryDetail = computed(() =>
  props.supplier.source === 'online_shop' && props.supplier.purchase_platform
    ? `${props.supplier.code} · ${sourceLabels.online_shop}（${props.supplier.purchase_platform}）`
    : `${props.supplier.code} · ${sourceLabels[props.supplier.source]}`,
);

const safeShopHref = computed(() => {
  const raw = props.supplier.shop_url?.trim();
  return raw && validShop(raw) ? raw : undefined;
});

const shopHost = computed(() =>
  props.supplier.shop_url ? formatShopHost(props.supplier.shop_url) : '',
);

const reviews = useSupplierQuery((signal) =>
  getSupplierReviewsApi(
    id,
    {
      page: page.value,
      page_size: 5,
      ...(score.value ? { score: score.value } : {}),
      ...(commented.value ? { only_commented: true } : {}),
    },
    signal,
  ),
);

const orderId = shallowRef('');
const order = useSupplierQuery((signal) =>
  getPurchaseOrderApi(orderId.value, signal),
);
const original = order.data;

function starFillPercent(value: null | number | undefined, position: number) {
  const fill = Math.max(0, Math.min(1, (value ?? 0) - (position - 1)));
  return Math.round(fill * 100);
}

function openReviews() {
  order.clear();
  orderId.value = '';
  tab.value = 'reviews';
}

function openOrder(value: string) {
  orderId.value = value;
  void order.load();
}

function loadReviews(next = 1) {
  page.value = next;
  void reviews.load();
}

async function copyShopUrl() {
  const link = props.supplier.shop_url?.trim();
  if (!link) return;
  try {
    await navigator.clipboard?.writeText(link);
    copiedShopUrl.value = true;
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      copiedShopUrl.value = false;
    }, 1500);
  } catch {
    message.info(`店铺链接：${link}`);
  }
}

watch(tab, (next, previous) => {
  order.clear();
  orderId.value = '';
  if (previous === 'reviews') {
    score.value = undefined;
    commented.value = false;
  }
  if (next === 'reviews') loadReviews(1);
});

watch([score, commented], () => {
  if (tab.value === 'reviews') loadReviews(1);
});

onBeforeUnmount(() => {
  clearTimeout(copyTimer);
});

void rating.load();
</script>

<template>
  <div class="erp-body erp-editor space-y-4">
    <!-- 对象摘要 + 醒目总体评分卡 -->
    <div
      class="bg-muted/70 flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-stretch"
    >
      <div class="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
        <div class="flex flex-wrap items-center gap-2.5">
          <span class="erp-section-title break-all">{{ supplier.name }}</span>
          <RecordStatus :status="supplier.status" />
        </div>
        <div class="erp-body text-muted-foreground tabular-nums">
          {{ summaryDetail }}
        </div>
      </div>

      <div
        v-if="rating.failed.value"
        class="bg-card border-border flex min-w-52 shrink-0 flex-col justify-center gap-1 rounded-2xl border px-4 py-2.5"
      >
        <span class="erp-caption text-muted-foreground">总体评分</span>
        <Button
          type="link"
          size="small"
          class="self-start px-0"
          @click="rating.load()"
        >
          重新加载评分
        </Button>
      </div>
      <div
        v-else-if="rating.loading.value"
        class="bg-card border-border flex min-w-52 shrink-0 flex-col justify-center gap-1 rounded-2xl border px-4 py-2.5"
      >
        <span class="erp-caption text-muted-foreground">总体评分</span>
        <span class="erp-body text-muted-foreground">正在加载…</span>
      </div>
      <button
        v-else-if="hasRating && summary"
        type="button"
        class="rating-hero-card bg-card border-border flex min-w-52 shrink-0 cursor-pointer flex-col justify-center rounded-2xl border px-4 py-2.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-primary"
        :aria-label="`总体评分 ${summary.rating!.toFixed(1)} 分，共 ${summary.rating_count} 条评价，点击查看评价明细`"
        @click="openReviews"
      >
        <div class="flex items-center justify-between gap-2">
          <span class="erp-caption text-muted-foreground font-medium">
            总体评分
          </span>
          <span class="erp-caption text-primary font-medium">
            {{ tab === 'reviews' ? '当前查看' : '查看明细 ›' }}
          </span>
        </div>
        <div class="mt-0.5 flex items-center gap-2">
          <span class="erp-statistic text-foreground">
            {{ summary.rating!.toFixed(1) }}
          </span>
          <span class="erp-caption text-muted-foreground tabular-nums">
            / 5.0
          </span>
          <span class="ml-auto inline-flex items-center gap-0.5">
            <svg
              v-for="pos in 5"
              :key="pos"
              aria-hidden="true"
              class="size-4 shrink-0"
              viewBox="0 0 20 20"
            >
              <defs>
                <clipPath :id="`${uid}-hero-${pos}`">
                  <rect
                    x="0"
                    y="0"
                    :width="(20 * starFillPercent(summary.rating, pos)) / 100"
                    height="20"
                  />
                </clipPath>
              </defs>
              <path
                class="text-foreground/15"
                fill="currentColor"
                d="M10 1.8l2.47 5 5.53.8-4 3.9.94 5.5L10 14.4 5.06 17l.94-5.5-4-3.9 5.53-.8L10 1.8z"
              />
              <path
                v-if="starFillPercent(summary.rating, pos) > 0"
                class="text-amber-600 dark:text-amber-400"
                fill="currentColor"
                :clip-path="`url(#${uid}-hero-${pos})`"
                d="M10 1.8l2.47 5 5.53.8-4 3.9.94 5.5L10 14.4 5.06 17l.94-5.5-4-3.9 5.53-.8L10 1.8z"
              />
            </svg>
          </span>
        </div>
        <div class="erp-caption text-muted-foreground mt-0.5 tabular-nums">
          基于 {{ summary.rating_count }} 条采购评价
        </div>
      </button>
      <div
        v-else
        class="bg-card border-border flex min-w-52 shrink-0 flex-col justify-center rounded-2xl border px-4 py-2.5"
      >
        <span class="erp-caption text-muted-foreground font-medium">
          总体评分
        </span>
        <div class="mt-0.5 flex items-center gap-2">
          <span class="erp-section-title text-muted-foreground">暂无评分</span>
          <span class="ml-auto inline-flex items-center gap-0.5">
            <svg
              v-for="pos in 5"
              :key="pos"
              aria-hidden="true"
              class="text-foreground/15 size-4 shrink-0"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                d="M10 1.8l2.47 5 5.53.8-4 3.9.94 5.5L10 14.4 5.06 17l.94-5.5-4-3.9 5.53-.8L10 1.8z"
              />
            </svg>
          </span>
        </div>
        <div class="erp-caption text-muted-foreground mt-0.5">
          完成采购评价后自动汇总
        </div>
      </div>
    </div>

    <Tabs v-model:active-key="tab" :items="tabs" />

    <!-- 基本资料 -->
    <template v-if="tab === 'basic'">
      <div
        v-if="supplier.source === 'online_shop'"
        class="border-border bg-muted/40 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4"
      >
        <div class="min-w-0 flex-1 space-y-1">
          <div class="flex flex-wrap items-center gap-2">
            <SourceBadge :source="supplier.source" />
            <span class="erp-body font-medium">
              {{ supplier.purchase_platform || '—' }}
            </span>
          </div>
          <Tooltip
            v-if="supplier.shop_url"
            :trigger="['hover', 'focus']"
            :title="supplier.shop_url"
          >
            <div
              tabindex="0"
              class="erp-caption text-muted-foreground truncate rounded focus-visible:outline-2 focus-visible:outline-primary"
            >
              {{ shopHost }}
            </div>
          </Tooltip>
        </div>
        <div class="flex shrink-0 items-center gap-2">
          <Button
            v-if="supplier.shop_url"
            size="small"
            class="rounded-full px-3"
            @click="copyShopUrl"
          >
            {{ copiedShopUrl ? '已复制 ✓' : '复制链接' }}
          </Button>
          <Button
            v-if="safeShopHref"
            type="primary"
            size="small"
            class="rounded-full px-3.5"
            :href="safeShopHref"
            target="_blank"
            rel="noopener noreferrer"
          >
            打开店铺 ↗
          </Button>
        </div>
      </div>
      <div v-else class="flex items-center gap-2.5">
        <span class="erp-body text-muted-foreground">供应来源</span>
        <SourceBadge :source="supplier.source" />
      </div>

      <div class="space-y-2.5">
        <div class="flex items-center gap-2">
          <h3 class="erp-section-title">联系人</h3>
          <span
            class="erp-caption bg-muted text-muted-foreground rounded-full px-2 py-0.5 tabular-nums"
          >
            {{ supplier.contacts.length }} 位
          </span>
        </div>
        <ul
          v-if="supplier.contacts.length"
          class="border-border divide-border overflow-hidden rounded-2xl border divide-y"
        >
          <li
            v-for="(person, index) in supplier.contacts"
            :key="index"
            class="px-4 py-3"
          >
            <ContactItem :contact="person" :index="index" detail copyable />
          </li>
        </ul>
        <p v-else class="text-muted-foreground">暂无联系人</p>
      </div>

      <RecordTimes :record="supplier" />
    </template>

    <!-- 评价关联的原采购单 -->
    <template v-else-if="orderId">
      <Button
        type="link"
        class="px-0"
        @click="
          order.clear();
          orderId = '';
        "
      >
        返回评价明细
      </Button>
      <p v-if="order.loading.value">正在加载采购单…</p>
      <Button v-else-if="order.failed.value" @click="order.load()">重试</Button>
      <template v-if="original">
        <h3 class="erp-section-title">
          {{ original.code }} · {{ original.purchase_name }}
        </h3>
        <p class="text-muted-foreground my-2">
          {{ original.supplier_name }} · {{ original.purchase_code }} ·
          {{ formatApiTime(original.created_at) }}
        </p>
        <div
          v-for="line in original.lines"
          :key="line.id"
          class="border-border grid grid-cols-[minmax(0,1fr)_auto_auto] gap-4 border-b py-3"
        >
          <div class="break-all">
            {{
              [line.goods_name, line.sku_name, line.model, line.sku_code]
                .filter(Boolean)
                .join(' · ')
            }}
          </div>
          <span class="erp-numeric">
            {{ line.quantity ?? '—' }} {{ line.unit }} ×
            {{ line.unit_price ?? '—' }}
          </span>
          <span class="erp-numeric">{{ line.line_amount ?? '—' }}</span>
        </div>
        <p class="erp-numeric my-3 font-medium">合计 ¥{{ original.amount }}</p>
        <p v-if="original.score" class="break-all">
          {{ original.score }} 星 {{ original.comment }}
        </p>
      </template>
    </template>

    <!-- 评价明细 -->
    <template v-else>
      <div
        v-if="hasRating && summary"
        class="border-border bg-muted/40 grid grid-cols-1 items-center gap-4 rounded-2xl border p-4 sm:grid-cols-[160px_minmax(0,1fr)]"
      >
        <div class="sm:border-border text-center sm:border-r sm:pr-4">
          <div class="erp-statistic text-foreground">
            {{ summary.rating!.toFixed(1) }}
          </div>
          <div class="mt-1 flex justify-center gap-0.5">
            <svg
              v-for="pos in 5"
              :key="pos"
              aria-hidden="true"
              class="size-4 shrink-0"
              viewBox="0 0 20 20"
            >
              <defs>
                <clipPath :id="`${uid}-dist-${pos}`">
                  <rect
                    x="0"
                    y="0"
                    :width="(20 * starFillPercent(summary.rating, pos)) / 100"
                    height="20"
                  />
                </clipPath>
              </defs>
              <path
                class="text-foreground/15"
                fill="currentColor"
                d="M10 1.8l2.47 5 5.53.8-4 3.9.94 5.5L10 14.4 5.06 17l.94-5.5-4-3.9 5.53-.8L10 1.8z"
              />
              <path
                v-if="starFillPercent(summary.rating, pos) > 0"
                class="text-amber-600 dark:text-amber-400"
                fill="currentColor"
                :clip-path="`url(#${uid}-dist-${pos})`"
                d="M10 1.8l2.47 5 5.53.8-4 3.9.94 5.5L10 14.4 5.06 17l.94-5.5-4-3.9 5.53-.8L10 1.8z"
              />
            </svg>
          </div>
          <div class="erp-caption text-muted-foreground mt-1 tabular-nums">
            共 {{ summary.rating_count }} 条评价
          </div>
        </div>
        <div class="space-y-1.5">
          <div
            v-for="bar in distribution"
            :key="bar.star"
            class="erp-caption grid grid-cols-[36px_minmax(0,1fr)_44px] items-center gap-2.5 tabular-nums"
          >
            <span class="text-muted-foreground text-right">
              {{ bar.star }} 星
            </span>
            <div class="bg-foreground/10 h-2 overflow-hidden rounded-full">
              <div
                class="h-full rounded-full bg-amber-500 dark:bg-amber-400"
                :style="{ width: `${bar.percent}%` }"
              ></div>
            </div>
            <span class="text-muted-foreground">{{ bar.count }} 条</span>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-end gap-2">
        <Select
          v-model:value="score"
          class="w-32"
          placeholder="全部星级"
          aria-label="星级"
          allow-clear
          :options="
            [5, 4, 3, 2, 1].map((value) => ({ value, label: `${value} 星` }))
          "
        />
        <Checkbox v-model:checked="commented">仅看有评论</Checkbox>
        <Button :loading="reviews.loading.value" @click="loadReviews(page)">
          刷新
        </Button>
      </div>

      <p v-if="reviews.loading.value" class="py-6 text-center">正在加载…</p>
      <Button v-else-if="reviews.failed.value" @click="loadReviews(page)">
        加载失败，点击重试
      </Button>
      <p
        v-else-if="!reviews.data.value?.items.length"
        class="text-muted-foreground py-6 text-center"
      >
        {{ score || commented ? '没有符合条件的评价' : '暂无评价记录' }}
      </p>
      <div
        v-else
        class="border-border divide-border overflow-hidden rounded-2xl border divide-y"
      >
        <article
          v-for="review in reviews.data.value.items"
          :key="review.order_id"
          class="p-4 break-all"
        >
          <div class="flex flex-wrap items-center gap-3">
            <span class="inline-flex items-center gap-0.5 font-medium">
              <strong>{{ review.score }} 星</strong>
            </span>
            <span class="font-medium">{{ review.reviewer_name }}</span>
            <span class="erp-caption text-muted-foreground tabular-nums">
              {{ formatApiTime(review.created_at) }}
            </span>
            <Button
              type="link"
              size="small"
              class="ml-auto px-0"
              @click="openOrder(review.order_id)"
            >
              {{ review.order_code }}
            </Button>
          </div>
          <p class="my-1.5 whitespace-pre-wrap">
            {{ review.comment || '未填写评论' }}
          </p>
          <p
            v-for="(product, i) in review.products"
            :key="i"
            class="erp-caption text-muted-foreground"
          >
            {{
              [
                product.goods_name,
                product.sku_name,
                product.model,
                product.sku_code,
              ]
                .filter(Boolean)
                .join(' · ')
            }}
          </p>
        </article>
      </div>
      <Pagination
        v-if="(reviews.data.value?.total ?? 0) > 5"
        class="mt-2 flex justify-end"
        :current="page"
        :total="reviews.data.value?.total"
        :page-size="5"
        :show-size-changer="false"
        @change="loadReviews"
      />
    </template>
  </div>
</template>

<style scoped>
.rating-hero-card:hover {
  border-color: rgb(217 119 6 / 45%);
  box-shadow: 0 4px 14px hsl(var(--foreground) / 8%);
}

.rating-hero-card:active {
  transform: scale(0.985);
}

@media (prefers-reduced-motion: reduce) {
  .rating-hero-card:active {
    transform: none;
  }
}
</style>
