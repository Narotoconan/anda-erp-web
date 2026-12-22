import type { EntityStatus, PageParams, PageResult } from './types';

import { ApiErrorCode } from './error-codes';
import { requestClient } from './request';

export type ReferenceStatus = 'deleted' | 'disabled' | 'enabled';

export interface GoodsReference {
  id: string;
  code: string;
  name: string;
  status: ReferenceStatus;
}

export interface GoodsListItem {
  id: string;
  code: string;
  name: string;
  brand: GoodsReference;
  goods_category: GoodsReference;
  stat_unit: null | string;
  status: EntityStatus;
}

export interface GoodsDetail extends GoodsListItem {
  remark: null | string;
  created_at: string;
  updated_at: string;
}

export interface GoodsOption {
  id: string;
  code: string;
  name: string;
}

export interface GoodsSearchFilters {
  brand_ids?: string[];
  goods_category_ids?: string[];
  keyword?: string;
  status?: EntityStatus;
}

export interface CreateGoodsInput {
  brand_id: string;
  goods_category_id: string;
  remark?: null | string;
}

export interface UpdateGoodsInput {
  brand_id?: string;
  goods_category_id?: string;
  remark?: null | string;
}

export interface SkuGoodsSummary {
  id: string;
  code: string;
  name: string;
  brand_id: string;
  goods_category_id: string;
  status: EntityStatus;
}

export interface GoodsSkuItem {
  id: string;
  code: string;
  name: string;
  model: null | string;
  goods: SkuGoodsSummary;
  status: EntityStatus;
  stat_unit: null | string;
  available_for_new_reference: boolean;
}

export type GoodsPage = PageResult<GoodsListItem>;

const goodsCreateOptions = {
  formErrorCodes: [
    ApiErrorCode.InvalidParameters,
    ApiErrorCode.ResourceNotFound,
    ApiErrorCode.CombinationExists,
    ApiErrorCode.RelatedResourceDisabled,
    ApiErrorCode.RelatedTypeMismatch,
  ],
};

const goodsUpdateOptions = {
  formErrorCodes: [
    ApiErrorCode.InvalidParameters,
    ApiErrorCode.CombinationExists,
    ApiErrorCode.RelatedResourceDisabled,
    ApiErrorCode.OperationNotAllowed,
    ApiErrorCode.RelatedTypeMismatch,
  ],
};

const goodsDeleteOptions = {
  formErrorCodes: [ApiErrorCode.HasRelatedRecords],
};

export function searchGoodsApi(
  params: PageParams,
  filters: GoodsSearchFilters = {},
  signal?: AbortSignal,
) {
  return requestClient.post<GoodsPage>('/goods/search', filters, {
    params,
    signal,
  });
}

export function getGoodsApi(id: string, signal?: AbortSignal) {
  return requestClient.get<GoodsDetail>(`/goods/${id}`, { signal });
}

export function getGoodsSkusApi(id: string, signal?: AbortSignal) {
  return requestClient.get<GoodsSkuItem[]>(`/goods/${id}/skus`, { signal });
}

export function getGoodsOptionsApi(signal?: AbortSignal) {
  return requestClient.get<GoodsOption[]>('/goods/options', { signal });
}

export function createGoodsApi(data: CreateGoodsInput) {
  return requestClient.request<GoodsDetail>('/goods', {
    method: 'POST',
    ...goodsCreateOptions,
    data,
  });
}

export function updateGoodsApi(id: string, data: UpdateGoodsInput) {
  return requestClient.request<GoodsDetail>(`/goods/${id}`, {
    method: 'PATCH',
    ...goodsUpdateOptions,
    data,
  });
}

export function setGoodsStatusApi(id: string, status: EntityStatus) {
  return requestClient.put<null>(`/goods/${id}/status`, { status });
}

export function deleteGoodsApi(id: string) {
  return requestClient.request<null>(`/goods/${id}`, {
    method: 'DELETE',
    ...goodsDeleteOptions,
  });
}
