<script setup lang="ts">
import { computed, onBeforeUnmount, shallowRef } from 'vue';

import { message } from 'antdv-next';

export interface ContactDisplay {
  name?: null | string;
  description?: null | string;
  contact_info?: null | string;
}

const {
  contact,
  index,
  detail = false,
  copyable = false,
} = defineProps<{
  contact: ContactDisplay;
  index: number;
  detail?: boolean;
  copyable?: boolean;
}>();

const avatarColors = [
  'bg-blue-50 text-blue-800 dark:bg-blue-400/15 dark:text-blue-200',
  'bg-teal-50 text-teal-800 dark:bg-teal-400/15 dark:text-teal-200',
  'bg-violet-100 text-violet-800 dark:bg-violet-400/15 dark:text-violet-200',
  'bg-amber-50 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200',
  'bg-slate-100 text-slate-700 dark:bg-slate-400/15 dark:text-slate-200',
] as const;

const copied = shallowRef(false);
let resetTimer: ReturnType<typeof setTimeout> | undefined;

const initial = computed(() => [...(contact.name ?? '')][0] ?? '');
const avatarClass = computed(() => avatarColors[index % avatarColors.length]);
const hasPrimaryLabel = computed(() =>
  Boolean(contact.name || contact.description),
);
const contactLabel = computed(
  () => contact.name || contact.description || '联系人',
);

async function copyContactInfo() {
  const value = contact.contact_info?.trim();
  if (!value) return;
  try {
    await navigator.clipboard?.writeText(value);
    copied.value = true;
    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => {
      copied.value = false;
    }, 1500);
  } catch {
    message.info(`联系方式：${value}`);
  }
}

onBeforeUnmount(() => {
  clearTimeout(resetTimer);
});
</script>

<template>
  <div
    class="erp-contact-item flex min-w-0 flex-1 items-center"
    :class="detail ? 'gap-3' : 'gap-2'"
  >
    <span
      aria-hidden="true"
      class="erp-section-title flex size-9 shrink-0 items-center justify-center rounded-full"
      :class="avatarClass"
    >
      <template v-if="initial">{{ initial }}</template>
      <svg
        v-else
        class="size-4.5"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
      >
        <circle cx="10" cy="6.25" r="3.5" />
        <path d="M3.5 17c.3-3.2 2.7-5 6.5-5s6.2 1.8 6.5 5" />
      </svg>
    </span>
    <div
      class="erp-body min-w-0 flex-1 overflow-hidden"
      :class="{
        'flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 break-all':
          detail,
      }"
    >
      <div
        v-if="!detail || hasPrimaryLabel"
        class="flex min-w-0 items-baseline"
        :class="detail ? 'flex-wrap gap-2' : 'items-center gap-1.5'"
      >
        <span
          class="font-medium"
          :class="{
            truncate: !detail,
            'max-w-[64%] shrink-0':
              !detail && contact.name && contact.description,
          }"
        >
          {{ contact.name || contact.description || '—' }}
        </span>
        <span
          v-if="contact.name && contact.description"
          class="text-foreground/75"
          :class="{ 'erp-caption truncate': !detail }"
        >
          {{ contact.description }}
        </span>
        <button
          v-if="!detail && copyable && contact.contact_info"
          type="button"
          class="inline-copy-btn text-muted-foreground hover:bg-primary/10 hover:text-primary inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent transition-opacity focus-visible:outline-2 focus-visible:outline-primary"
          :class="{ 'is-copied text-primary': copied }"
          :title="copied ? '已复制' : '复制联系方式'"
          :aria-label="
            copied
              ? `已复制 ${contactLabel} 的联系方式`
              : `复制 ${contactLabel} 的联系方式`
          "
          @click.stop="copyContactInfo"
        >
          <svg
            v-if="copied"
            aria-hidden="true"
            class="size-3.5"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M4.5 10.5 8 14l7.5-8" />
          </svg>
          <svg
            v-else
            aria-hidden="true"
            class="size-3.5"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <rect x="7" y="7" width="9" height="9" rx="1.8" />
            <path
              d="M13 7V5.2A1.2 1.2 0 0 0 11.8 4H5.2A1.2 1.2 0 0 0 4 5.2v6.6A1.2 1.2 0 0 0 5.2 13H7"
            />
          </svg>
        </button>
      </div>
      <span
        class="block tabular-nums"
        :class="{
          truncate: !detail,
          'text-foreground/85': !detail && hasPrimaryLabel,
          'break-all': detail,
        }"
      >
        {{ contact.contact_info || '—' }}
      </span>
    </div>
    <button
      v-if="detail && copyable && contact.contact_info"
      type="button"
      class="erp-body bg-primary/10 text-primary hover:bg-primary/15 inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border-0 px-3 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary"
      :aria-label="
        copied
          ? `已复制 ${contactLabel} 的联系方式`
          : `复制 ${contactLabel} 的联系方式`
      "
      @click="copyContactInfo"
    >
      <svg
        v-if="copied"
        aria-hidden="true"
        class="size-4"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M4.5 10.5 8 14l7.5-8" />
      </svg>
      <svg
        v-else
        aria-hidden="true"
        class="size-4"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <rect x="7" y="7" width="9" height="9" rx="1.8" />
        <path
          d="M13 7V5.2A1.2 1.2 0 0 0 11.8 4H5.2A1.2 1.2 0 0 0 4 5.2v6.6A1.2 1.2 0 0 0 5.2 13H7"
        />
      </svg>
      <span>{{ copied ? '已复制' : '复制' }}</span>
    </button>
  </div>
</template>

<style scoped>
.inline-copy-btn {
  opacity: 0;
}

.erp-contact-item:hover .inline-copy-btn,
.erp-contact-item:focus-within .inline-copy-btn,
.inline-copy-btn.is-copied {
  opacity: 1;
}
</style>
