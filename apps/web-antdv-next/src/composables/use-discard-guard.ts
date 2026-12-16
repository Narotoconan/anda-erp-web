import { onBeforeUnmount } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';

import { useVbenModal } from '@vben/common-ui';
import { useAccessStore } from '@vben/stores';

import { useConfirmDialog } from '@vueuse/core';

export function useDiscardGuard(
  isDirty: () => boolean,
  isSaving: () => boolean,
) {
  const access = useAccessStore();
  const token = access.accessToken;
  const decision = useConfirmDialog();
  const [DiscardModal, modal] = useVbenModal({
    title: '未保存的修改',
    cancelText: '继续编辑',
    confirmText: '放弃修改',
    contentClass: 'min-h-0 p-5',
    fullscreenButton: false,
    onConfirm() {
      decision.confirm();
      void modal.close();
    },
    onOpenChange(open) {
      if (!open && decision.isRevealed.value) decision.cancel();
    },
  });

  async function canClose() {
    if (!access.accessToken || token !== access.accessToken) return true;
    if (isSaving() || decision.isRevealed.value) return false;
    if (!isDirty()) return true;
    modal.open();
    const { isCanceled } = await decision.reveal();
    return !isCanceled;
  }

  onBeforeRouteLeave(canClose);
  onBeforeUnmount(() => decision.cancel());
  return { canClose, DiscardModal };
}
