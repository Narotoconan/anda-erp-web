<script setup lang="ts">
import { computed } from 'vue';

import { useUserStore } from '@vben/stores';

import { Descriptions, DescriptionsItem } from 'antdv-next';

import { $t } from '#/locales';
import { formatApiTime } from '#/utils/format-api-time';

const userStore = useUserStore();
const user = computed(() => userStore.userInfo);
</script>

<template>
  <Descriptions v-if="user" :column="1" class="break-all">
    <DescriptionsItem :label="$t('users.id')">
      {{ user.id }}
    </DescriptionsItem>
    <DescriptionsItem :label="$t('authentication.username')">
      {{ user.username }}
    </DescriptionsItem>
    <DescriptionsItem :label="$t('page.auth.nickname')">
      {{ user.nickname }}
    </DescriptionsItem>
    <DescriptionsItem :label="$t('page.auth.role')">
      {{ $t(`page.auth.roles.${user.role}`) }}
    </DescriptionsItem>
    <DescriptionsItem :label="$t('users.status')">
      {{ $t(`users.${user.status}`) }}
    </DescriptionsItem>
    <DescriptionsItem :label="$t('users.created')">
      {{ formatApiTime(user.created_at) }}
    </DescriptionsItem>
    <DescriptionsItem :label="$t('users.updated')">
      {{ formatApiTime(user.updated_at) }}
    </DescriptionsItem>
  </Descriptions>
</template>
