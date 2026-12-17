import { onMounted, shallowRef } from 'vue';

import { useVbenModal } from '@vben/common-ui';
import { useAccessStore } from '@vben/stores';

import { message } from 'antdv-next';

import {
  ApiErrorCode,
  getApiErrorCode,
  isWriteResultUncertain,
} from '#/api/error-codes';
import { useDiscardGuard } from '#/composables/use-discard-guard';

export interface UseEntityDialogOptions {
  /** 判断是否存在未保存修改，用于关闭前确认。 */
  isDirty: () => boolean;
  /** 传递给 useVbenModal 的额外样式与布局配置。 */
  modalOptions?: Record<string, any>;
  /** 弹窗关闭时触发。 */
  onClose: () => void;
  /** 写操作成功、目标失效或结果不确定时刷新列表。 */
  onRefresh?: (page?: number) => void;
}

export interface RunWriteHooks {
  /** 执行前校验，返回 false 时中止本次提交。 */
  canRun?: () => boolean;
  /**
   * 自定义业务错误处理（如重名冲突、未停用禁止删除、操作被拒等）。
   * 返回 true 表示错误已完整处理，跳过默认的目标失效/不确定刷新逻辑。
   */
  onError?: (
    error: unknown,
    code: number | undefined,
  ) => boolean | Promise<boolean | undefined> | undefined;
  /** 覆盖默认的成功收尾（默认提示“操作成功”并关闭弹窗、刷新列表）。 */
  onSuccess?: () => Promise<void> | void;
  /** 默认成功收尾传给 `onRefresh` 的页码。 */
  refreshPage?: number;
}

/** 业务弹窗通用薄封装：统一打开/关闭生命周期、未保存拦截、会话隔离与写操作错误处理。 */
export function useEntityDialog(options: UseEntityDialogOptions) {
  const access = useAccessStore();
  const token = access.accessToken;
  const busy = shallowRef(false);
  const invalidTarget = shallowRef(false);

  const { canClose, DiscardModal } = useDiscardGuard(
    options.isDirty,
    () => busy.value,
  );

  const [Modal, modalApi] = useVbenModal({
    closeOnClickModal: false,
    fullscreenButton: false,
    ...options.modalOptions,
    onBeforeClose: canClose,
    onOpenChange(open) {
      if (!open) options.onClose();
    },
  });

  onMounted(() => modalApi.open());

  function isCurrentSession() {
    return token === access.accessToken;
  }

  async function runWrite(
    task: () => Promise<boolean | undefined>,
    hooks: RunWriteHooks = {},
  ) {
    if (
      busy.value ||
      invalidTarget.value ||
      !isCurrentSession() ||
      hooks.canRun?.() === false
    )
      return;
    busy.value = true;
    try {
      const result = await task();
      if (result === false) return;
    } catch (error) {
      if (!isCurrentSession()) return;
      const code = getApiErrorCode(error);
      if (await hooks.onError?.(error, code)) return;
      invalidTarget.value =
        code === ApiErrorCode.ResourceNotFound ||
        code === ApiErrorCode.Forbidden;
      if (invalidTarget.value || isWriteResultUncertain(code))
        options.onRefresh?.();
      return;
    } finally {
      busy.value = false;
    }
    if (!isCurrentSession()) return;
    if (hooks.onSuccess) {
      await hooks.onSuccess();
    } else {
      message.success('操作成功');
      options.onClose();
      options.onRefresh?.(hooks.refreshPage);
    }
  }

  return {
    DiscardModal,
    Modal,
    busy,
    invalidTarget,
    isCurrentSession,
    modalApi,
    runWrite,
  };
}
