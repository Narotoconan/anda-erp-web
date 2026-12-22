import { expect, it, vi } from 'vitest';

import { ApiErrorCode } from './error-codes';
import {
  createGoodsApi,
  deleteGoodsApi,
  getGoodsApi,
  getGoodsOptionsApi,
  getGoodsSkusApi,
  searchGoodsApi,
  setGoodsStatusApi,
  updateGoodsApi,
} from './goods';

const client = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  request: vi.fn(),
}));

vi.mock('./request', () => ({
  requestClient: client,
}));

it('分页查询、详情、规格列表与选项透传 URL 分页、JSON 筛选与取消信号', async () => {
  const signal = new AbortController().signal;
  const filters = {
    brand_ids: ['brand-1'],
    goods_category_ids: ['cat-1'],
    keyword: '灭火器',
    status: 'enabled' as const,
  };

  await searchGoodsApi({ page: 2, page_size: 20 }, filters, signal);
  expect(client.post).toHaveBeenCalledWith('/goods/search', filters, {
    params: { page: 2, page_size: 20 },
    signal,
  });

  await searchGoodsApi({ page: 1, page_size: 20 });
  expect(client.post).toHaveBeenCalledWith(
    '/goods/search',
    {},
    {
      params: { page: 1, page_size: 20 },
      signal: undefined,
    },
  );

  await getGoodsApi('goods-1', signal);
  expect(client.get).toHaveBeenCalledWith('/goods/goods-1', { signal });

  await getGoodsSkusApi('goods-1', signal);
  expect(client.get).toHaveBeenCalledWith('/goods/goods-1/skus', { signal });

  await getGoodsOptionsApi(signal);
  expect(client.get).toHaveBeenCalledWith('/goods/options', { signal });
});

it('创建、编辑、启停和删除遵循货物契约路径与表单业务码配置', async () => {
  const createPayload = {
    brand_id: 'brand-1',
    goods_category_id: 'cat-1',
    remark: '国标认证',
  };
  await createGoodsApi(createPayload);
  expect(client.request).toHaveBeenCalledWith('/goods', {
    method: 'POST',
    formErrorCodes: [
      ApiErrorCode.InvalidParameters,
      ApiErrorCode.ResourceNotFound,
      ApiErrorCode.CombinationExists,
      ApiErrorCode.RelatedResourceDisabled,
      ApiErrorCode.RelatedTypeMismatch,
    ],
    data: createPayload,
  });

  await updateGoodsApi('goods-1', { remark: null });
  expect(client.request).toHaveBeenCalledWith('/goods/goods-1', {
    method: 'PATCH',
    formErrorCodes: [
      ApiErrorCode.InvalidParameters,
      ApiErrorCode.CombinationExists,
      ApiErrorCode.RelatedResourceDisabled,
      ApiErrorCode.OperationNotAllowed,
      ApiErrorCode.RelatedTypeMismatch,
    ],
    data: { remark: null },
  });

  await setGoodsStatusApi('goods-1', 'disabled');
  expect(client.put).toHaveBeenCalledWith('/goods/goods-1/status', {
    status: 'disabled',
  });

  await deleteGoodsApi('goods-1');
  expect(client.request).toHaveBeenCalledWith('/goods/goods-1', {
    method: 'DELETE',
    formErrorCodes: [ApiErrorCode.HasRelatedRecords],
  });
});
