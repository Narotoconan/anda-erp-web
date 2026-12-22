import { expect, it } from 'vitest';

import {
  ApiErrorCode,
  getApiErrorCode,
  isWriteResultUncertain,
} from './error-codes';

it('按错误类型解析跨模块业务码', () => {
  const conflict = (code: number) =>
    getApiErrorCode({ response: { status: 409, data: { code } } });
  expect(conflict(40_901)).toBe(ApiErrorCode.CombinationExists);
  expect(conflict(40_902)).toBe(ApiErrorCode.NameExists);
  expect(conflict(40_903)).toBe(ApiErrorCode.DisableBeforeDelete);
  expect(conflict(40_907)).toBe(ApiErrorCode.OperationNotAllowed);
  expect(
    getApiErrorCode({ response: { status: 404, data: { code: 40_402 } } }),
  ).toBe(ApiErrorCode.ResourceNotFound);
});

it('异常无有效业务码时不把 HTTP 状态或网络错误当作业务码', () => {
  for (const error of [
    null,
    undefined,
    new Error('offline'),
    { code: 'ERR_NETWORK' },
    { response: { status: 403 } },
    { response: { data: { code: '40301' } } },
  ]) {
    expect(getApiErrorCode(error)).toBeUndefined();
  }
});

it('网络中断或服务端异常时需要重新核对写入结果', () => {
  expect(isWriteResultUncertain(undefined)).toBe(true);
  expect(isWriteResultUncertain(50_001)).toBe(true);
  expect(isWriteResultUncertain(ApiErrorCode.NameExists)).toBe(false);
});
