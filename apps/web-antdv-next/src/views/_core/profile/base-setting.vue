<script setup lang="ts">
import { useUserStore } from '@vben/stores';

import { Descriptions, DescriptionsItem } from 'antdv-next';

import { $t } from '#/locales';

const userStore = useUserStore();
</script>

<template>
  <Descriptions v-if="userStore.userInfo" :column="1">
    <DescriptionsItem :label="$t('page.auth.nickname')">
      {{ userStore.userInfo.realName }}
    </DescriptionsItem>
    <DescriptionsItem :label="$t('authentication.username')">
      {{ userStore.userInfo.username }}
    </DescriptionsItem>
    <DescriptionsItem :label="$t('page.auth.role')">
      {{ $t(`page.auth.roles.${userStore.userInfo.role}`) }}
    </DescriptionsItem>
  </Descriptions>
</template>
