import { createApp, defineComponent, h, nextTick, ref } from 'vue';
import { createMemoryHistory, createRouter, RouterView } from 'vue-router';

import { afterEach, assert, describe, expect, it, vi } from 'vitest';

import { useDiscardGuard } from './use-discard-guard';

vi.mock('@vben/stores', () => ({
  useAccessStore: () => ({ accessToken: 'test-token' }),
}));

vi.mock('antdv-next', async () => {
  const { default: Button } = await import('antdv-next/dist/button/index');
  return { Button };
});

const mountedApps: ReturnType<typeof createApp>[] = [];

afterEach(() => {
  for (const app of mountedApps.splice(0)) {
    app.unmount();
  }
  document.body.innerHTML = '';
});

async function mountGuard(prompt = '有尚未保存的修改，确定放弃吗？') {
  const dirty = ref(true);
  const saving = ref(false);
  let api!: { canClose: () => Promise<boolean> };

  const Page = defineComponent({
    setup() {
      const { DiscardModal, canClose } = useDiscardGuard(
        () => dirty.value,
        () => saving.value,
      );
      api = { canClose };
      return () => h(DiscardModal, null, () => prompt);
    },
  });

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: Page }],
  });
  await router.push('/');
  await router.isReady();

  const container = document.createElement('div');
  document.body.append(container);
  const app = createApp(RouterView);
  app.use(router);
  app.mount(container);
  mountedApps.push(app);
  await nextTick();

  return { api, dirty, saving };
}

function findButton(text: string) {
  return [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (btn) => btn.textContent?.replaceAll(/\s+/g, '') === text,
  );
}

describe('useDiscardGuard 二层确认弹窗', () => {
  it('按二层确认规范渲染紧凑卡片、居中危险标题、无关闭叉与等宽危险双胶囊，并正确处理继续/放弃决策', async () => {
    const { api, dirty } = await mountGuard('放弃已选的供货规格？');

    const pendingCancel = api.canClose();
    await nextTick();
    await nextTick();

    const dialog = document.querySelector<HTMLElement>(
      '[data-slot="dialog-content"]',
    );
    assert(dialog);
    expect(dialog.classList.contains('erp-status-dialog')).toBe(true);
    expect(dialog.classList.contains('erp-nested-confirm')).toBe(true);
    expect(dialog.textContent).toContain('放弃未保存的修改？');
    expect(dialog.textContent).toContain('放弃已选的供货规格？');
    // 二层确认弹窗不显示右上角关闭按钮，消除歧义
    expect(dialog.querySelector('[data-slot="dialog-close"]')).toBeNull();
    // 禁止拖动二层确认弹窗
    expect(dialog.querySelector('.cursor-move')).toBeNull();

    const keepBtn = findButton('继续编辑');
    const discardBtn = findButton('放弃修改');
    assert(keepBtn);
    assert(discardBtn);
    expect(discardBtn.classList.contains('ant-btn-dangerous')).toBe(true);
    expect(keepBtn.classList.contains('ant-btn-dangerous')).toBe(false);

    keepBtn.click();
    await expect(pendingCancel).resolves.toBe(false);

    const pendingConfirm = api.canClose();
    await nextTick();
    await nextTick();
    const discardAgain = findButton('放弃修改');
    assert(discardAgain);
    discardAgain.click();
    await expect(pendingConfirm).resolves.toBe(true);

    dirty.value = false;
    await expect(api.canClose()).resolves.toBe(true);
  });
});
