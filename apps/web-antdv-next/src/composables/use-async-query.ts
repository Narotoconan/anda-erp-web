import { onScopeDispose, shallowRef } from 'vue';

import { useAccessStore } from '@vben/stores';

/** 轻量异步查询：内置竞态取消、账号切换隔离与作用域卸载清理。 */
export function useAsyncQuery<T>(query: (signal: AbortSignal) => Promise<T>) {
  const access = useAccessStore();
  const data = shallowRef<T>();
  const loading = shallowRef(false);
  const failed = shallowRef(false);
  let controller: AbortController | undefined;

  function clear() {
    controller?.abort();
    data.value = undefined;
    failed.value = false;
    loading.value = false;
  }

  onScopeDispose(clear);

  async function load() {
    clear();
    const token = access.accessToken;
    controller = new AbortController();
    const { signal } = controller;
    loading.value = true;
    try {
      const result = await query(signal);
      if (!signal.aborted && access.accessToken === token) data.value = result;
    } catch {
      if (!signal.aborted && access.accessToken === token) failed.value = true;
    } finally {
      if (!signal.aborted) loading.value = false;
    }
  }

  return { data, loading, failed, load, clear };
}
