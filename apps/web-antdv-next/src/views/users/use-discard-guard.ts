import { onBeforeUnmount } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';

import { useVbenModal } from '@vben/common-ui';
import { useAccessStore } from '@vben/stores';

import { useConfirmDialog } from '@vueuse/core';

import { $t } from '#/locales';

export function useDiscardGuard(
  isDirty: () => boolean,
  isSaving: () => boolean,
) {
  const access = useAccessStore();
  const token = access.accessToken;
  const decision = useConfirmDialog();
  const [DiscardModal, modal] = useVbenModal({
    title: $t('users.discardTitle'),
    cancelText: $t('users.continueEditing'),
    confirmText: $t('users.discardAction'),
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
