import { expect, it, vi } from 'vitest';

import { ApiErrorCode } from './error-codes';
import {
  createGoodsCategoryApi,
  deleteGoodsCategoryApi,
  getGoodsCategoriesApi,
  getGoodsCategoryApi,
  getGoodsCategoryOptionsApi,
  setGoodsCategoryStatusApi,
  updateGoodsCategoryApi,
} from './goods-categories';

const client = vi.hoisted(() => ({
  get: vi.fn(),
  request: vi.fn(),
}));

vi.mock('./request', () => ({
  requestClient: client,
}));

it('管理树、选项树与详情查询透传参数和取消信号', async () => {
  const signal = new AbortController().signal;
  const params = { keyword: '消防', node_type: 'goods' } as const;
  await getGoodsCategoriesApi(params, signal);
  expect(client.get).toHaveBeenCalledWith('/goods-categories', {
    params,
    signal,
  });

  await getGoodsCategoryOptionsApi(signal);
  expect(client.get).toHaveBeenCalledWith('/goods-categories/options', {
    signal,
  });

  await getGoodsCategoryApi('cat-1', signal);
  expect(client.get).toHaveBeenCalledWith('/goods-categories/cat-1', {
    signal,
  });
});

it('创建、局部编辑、启停和删除使用契约路径与表单业务码', async () => {
  const createPayload = {
    name: '消防器材',
    node_type: 'category' as const,
    parent_id: null,
    sort_order: 1,
    stat_unit: null,
  };
  await createGoodsCategoryApi(createPayload);
  expect(client.request).toHaveBeenCalledWith('/goods-categories', {
    method: 'POST',
    formErrorCodes: [
      ApiErrorCode.InvalidParameters,
      ApiErrorCode.NameExists,
      ApiErrorCode.RelatedResourceDisabled,
      ApiErrorCode.OperationNotAllowed,
      ApiErrorCode.RelatedTypeMismatch,
    ],
    data: createPayload,
  });

  await updateGoodsCategoryApi('cat-2', {
    stat_unit: '箱',
    default_skus: [],
  });
  expect(client.request).toHaveBeenCalledWith('/goods-categories/cat-2', {
    method: 'PATCH',
    formErrorCodes: [
      ApiErrorCode.InvalidParameters,
      ApiErrorCode.NameExists,
      ApiErrorCode.RelatedResourceDisabled,
      ApiErrorCode.OperationNotAllowed,
      ApiErrorCode.RelatedTypeMismatch,
    ],
    data: { stat_unit: '箱', default_skus: [] },
  });

  await setGoodsCategoryStatusApi('cat-1', 'disabled');
  expect(client.request).toHaveBeenCalledWith(
    '/goods-categories/cat-1/status',
    {
      method: 'PUT',
      formErrorCodes: [ApiErrorCode.RelatedResourceDisabled],
      data: { status: 'disabled' },
    },
  );

  await deleteGoodsCategoryApi('cat-2');
  expect(client.request).toHaveBeenCalledWith('/goods-categories/cat-2', {
    method: 'DELETE',
    formErrorCodes: [ApiErrorCode.HasRelatedRecords],
  });
});
