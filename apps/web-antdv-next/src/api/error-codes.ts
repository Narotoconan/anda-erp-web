/** 只收录前端需要区别处理的业务码，定义见后端 docs/api-response.md。 */
export const ApiErrorCode = {
  InvalidParameters: 40_002,
  Forbidden: 40_301,
  ResourceNotFound: 40_402,
  CombinationExists: 40_901,
  NameExists: 40_902,
  DisableBeforeDelete: 40_903,
  HasRelatedRecords: 40_904,
  RelatedResourceDisabled: 40_905,
  OperationNotAllowed: 40_907,
  RelatedTypeMismatch: 40_908,
} as const;

export function getApiErrorMessage(error: unknown) {
  const message = (
    error as null | { response?: { data?: { message?: unknown } } }
  )?.response?.data?.message;
  return typeof message === 'string' && message.trim() ? message : undefined;
}

export function getApiErrorCode(error: unknown): number | undefined {
  const code = (error as null | { response?: { data?: { code?: unknown } } })
    ?.response?.data?.code;
  return typeof code === 'number' && Number.isInteger(code) ? code : undefined;
}

// 网络中断或服务端异常时，写入可能已生效，重新查询以核对结果。
export function isWriteResultUncertain(code: number | undefined) {
  return !code || code >= 50_000;
}
