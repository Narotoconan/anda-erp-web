<script setup lang="ts">
import type { UserAccount } from '#/api';

import { computed } from 'vue';

import { useUserStore } from '@vben/stores';

import { Descriptions, DescriptionsItem } from 'antdv-next';

import { roleLabels, statusLabels } from '#/forms/labels';
import { formatApiTime } from '#/utils/format-api-time';

const userStore = useUserStore();
const user = computed(() => userStore.userInfo as null | UserAccount);
</script>

<template>
  <Descriptions v-if="user" :column="1" class="break-all">
    <DescriptionsItem label="用户 ID">
      {{ user.id }}
    </DescriptionsItem>
    <DescriptionsItem label="账号">
      {{ user.username }}
    </DescriptionsItem>
    <DescriptionsItem label="昵称">
      {{ user.nickname }}
    </DescriptionsItem>
    <DescriptionsItem label="角色">
      {{ roleLabels[user.role] }}
    </DescriptionsItem>
    <DescriptionsItem label="账号状态">
      {{ statusLabels[user.status] }}
    </DescriptionsItem>
    <DescriptionsItem label="创建时间">
      {{ formatApiTime(user.created_at) }}
    </DescriptionsItem>
    <DescriptionsItem label="更新时间">
      {{ formatApiTime(user.updated_at) }}
    </DescriptionsItem>
  </Descriptions>
</template>
