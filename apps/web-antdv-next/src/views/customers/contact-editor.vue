<script setup lang="ts">
import type { CustomerContact } from '#/api';

import { Plus } from '@vben/icons';

import { Button, Input } from 'antdv-next';

import { $t } from '#/locales';

import { contactError } from './model';

defineProps<{ rows: CustomerContact[]; validate: boolean }>();
const emit = defineEmits<{
  add: [];
  remove: [index: number];
  change: [index: number, field: keyof CustomerContact, value: string];
}>();
const fields = ['name', 'description', 'contact_info'] as const;
</script>
<template>
  <section class="space-y-3">
    <div class="flex items-center justify-between">
      <h3 class="erp-section-title">{{ $t('customers.contacts') }}</h3>
      <Button size="small" :disabled="rows.length >= 3" @click="emit('add')">
        <template #icon><Plus class="size-4" /></template>{{ $t('customers.addContact') }}
      </Button>
    </div>
    <p class="erp-caption text-muted-foreground">
      {{ $t('customers.contactHint') }}
    </p>
    <fieldset
      v-for="(row, index) in rows"
      :key="index"
      class="bg-muted/50 rounded-lg p-3"
    >
      <div class="mb-2 flex items-center justify-between">
        <span class="erp-body">{{ $t('customers.contact') }} {{ index + 1 }}</span>
        <Button type="link" size="small" danger @click="emit('remove', index)">
          {{ $t('customers.remove') }}
        </Button>
      </div>
      <div class="grid gap-2 sm:grid-cols-[1fr_1fr_1.4fr]">
        <label
          v-for="field in fields"
          :key="field"
          class="erp-body flex min-w-0 flex-col gap-1"
        >
          <span>{{ $t(`customers.contactFields.${field}`)
            }}<span
              v-if="field === 'contact_info' && row.name?.trim()"
              class="text-destructive"
            >
              *</span></span>
          <Input
            :value="row[field] ?? ''"
            :aria-required="field === 'contact_info' && !!row.name?.trim()"
            @update:value="emit('change', index, field, $event)"
          />
        </label>
      </div>
      <p
        v-if="validate && contactError(row)"
        role="alert"
        class="erp-body text-destructive mt-2"
      >
        {{ $t(`customers.${contactError(row)}`) }}
      </p>
    </fieldset>
  </section>
</template>
