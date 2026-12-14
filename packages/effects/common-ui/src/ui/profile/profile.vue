<script setup lang="ts">
import type { Props } from './types';

import { preferences } from '@vben-core/preferences';
import {
  Card,
  Separator,
  Tabs,
  TabsList,
  TabsTrigger,
  VbenAvatar,
} from '@vben-core/shadcn-ui';

import { Page } from '../../components';

defineOptions({
  name: 'ProfileUI',
});

withDefaults(defineProps<Props>(), {
  title: '关于项目',
  tabs: () => [],
});

const tabsValue = defineModel<string | undefined>('modelValue', {
  default: undefined,
});
</script>
<template>
  <Page :title="title">
    <div class="flex flex-col gap-4 md:flex-row">
      <Card class="min-w-0 md:w-52 md:flex-none">
        <div class="mt-4 flex-col-center gap-4 px-4 text-center break-all">
          <VbenAvatar
            :src="userInfo?.avatar ?? preferences.app.defaultAvatar"
            class="size-20"
          />
          <span class="text-base leading-6 font-semibold">
            {{ userInfo?.realName ?? '' }}
          </span>
          <span class="text-sm leading-5.5 text-foreground/80">
            {{ userInfo?.username ?? '' }}
          </span>
        </div>
        <Separator class="my-4" />
        <Tabs v-model="tabsValue" orientation="vertical" class="m-4">
          <TabsList class="grid w-full grid-cols-1 bg-card">
            <TabsTrigger
              v-for="tab in tabs"
              :key="tab.value"
              :value="tab.value"
              class="h-12 justify-start data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              {{ tab.label }}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </Card>
      <Card class="min-w-0 flex-1 p-4 md:p-8">
        <slot name="content"></slot>
      </Card>
    </div>
  </Page>
</template>
