import { defineComponent, h, onBeforeUnmount } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';

import { useVbenModal } from '@vben/common-ui';
import { useAccessStore } from '@vben/stores';

import { useConfirmDialog } from '@vueuse/core';
import { Button } from 'antdv-next';

import ConfirmTitle from '#/forms/confirm-title.vue';
import { nestedConfirmModalOptions } from '#/forms/editor';

const discardTitle = '放弃未保存的修改？';

export function useDiscardGuard(
  isDirty: () => boolean,
  isSaving: () => boolean,
) {
  const access = useAccessStore();
  const token = access.accessToken;
  const decision = useConfirmDialog();
  const [RawDiscardModal, modal] = useVbenModal({
    ...nestedConfirmModalOptions,
    title: discardTitle,
    onOpenChange(open) {
      if (!open && decision.isRevealed.value) decision.cancel();
    },
  });

  function confirmDiscard() {
    decision.confirm();
    void modal.close();
  }

  function keepEditing() {
    void modal.close();
  }

  const DiscardModal = defineComponent({
    name: 'DiscardModal',
    setup(_props, { attrs, slots }) {
      return () =>
        h(RawDiscardModal, attrs, {
          title: () =>
            h(ConfirmTitle, {
              compact: true,
              title: discardTitle,
              tone: 'danger',
            }),
          default: () => slots.default?.(),
          footer: () => [
            h(Button, { onClick: keepEditing }, () => '继续编辑'),
            h(
              Button,
              { danger: true, onClick: confirmDiscard, type: 'primary' },
              () => '放弃修改',
            ),
          ],
        });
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
