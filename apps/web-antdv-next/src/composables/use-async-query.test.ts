import { effectScope } from 'vue';

import { assert, beforeEach, describe, expect, it, vi } from 'vitest';

import { useAsyncQuery } from './use-async-query';

const access = vi.hoisted(() => ({ accessToken: 'token-1' }));

vi.mock('@vben/stores', () => ({
  useAccessStore: () => access,
}));

describe('useAsyncQuery', () => {
  beforeEach(() => {
    access.accessToken = 'token-1';
  });

  it('重复加载时中止旧请求，作用域释放时清理状态', async () => {
    const signals: AbortSignal[] = [];
    let resolveSecond!: (value: string) => void;
    const query = vi
      .fn<(signal: AbortSignal) => Promise<string>>()
      .mockImplementationOnce((signal) => {
        signals.push(signal);
        return new Promise(() => {});
      })
      .mockImplementationOnce((signal) => {
        signals.push(signal);
        return new Promise((resolve) => {
          resolveSecond = resolve;
        });
      });

    const scope = effectScope();
    const state = scope.run(() => useAsyncQuery(query));
    assert(state);

    void state.load();
    const second = state.load();
    expect(signals[0]?.aborted).toBe(true);
    expect(state.loading.value).toBe(true);

    resolveSecond('ok');
    await second;
    expect(state.data.value).toBe('ok');
    expect(state.loading.value).toBe(false);
    expect(state.failed.value).toBe(false);

    scope.stop();
    expect(signals[1]?.aborted).toBe(true);
    expect(state.data.value).toBeUndefined();
  });

  it('账号令牌变化后忽略旧会话响应与失败状态', async () => {
    let resolveReq!: (value: string) => void;
    const scope = effectScope();
    const state = scope.run(() =>
      useAsyncQuery(
        () =>
          new Promise<string>((resolve) => {
            resolveReq = resolve;
          }),
      ),
    );
    assert(state);

    const pending = state.load();
    access.accessToken = 'token-2';
    resolveReq('stale');
    await pending;

    expect(state.data.value).toBeUndefined();
    expect(state.failed.value).toBe(false);
    expect(state.loading.value).toBe(false);
    scope.stop();
  });
});
