<script setup lang="ts">
import { computed, onDeactivated, ref, useTemplateRef } from 'vue';

import { Profile } from '@vben/common-ui';
import { useUserStore } from '@vben/stores';

import ProfileBase from './base-setting.vue';
import ProfilePasswordSetting from './password-setting.vue';

const userStore = useUserStore();
const tab = ref('basic');
const passwordForm = useTemplateRef('passwordForm');
const tabs = computed(() => [
  { label: '本人资料', value: 'basic' },
  { label: '修改密码', value: 'password' },
]);

// 离开缓存页后卸载改密表单，避免保留密码。
onDeactivated(() => {
  tab.value = 'basic';
});

async function selectTab(value?: string) {
  if (!value || value === tab.value) return;
  if (passwordForm.value && !(await passwordForm.value.canClose())) return;
  tab.value = value;
}
</script>
<template>
  <Profile
    :model-value="tab"
    title="个人中心"
    :user-info="userStore.userInfo"
    :tabs="tabs"
    @update:model-value="selectTab"
  >
    <template #content>
      <ProfileBase v-if="tab === 'basic'" />
      <ProfilePasswordSetting v-else ref="passwordForm" />
    </template>
  </Profile>
</template>
