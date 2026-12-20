import type { EntityStatus } from './types';

import { ApiErrorCode } from './error-codes';
import { requestClient } from './request';

export type GoodsCategoryNodeType = 'category' | 'goods';

export interface SkuSpecification {
  name: string;
  model?: null | string;
}

export interface GoodsCategoryTreeNode {
  id: string;
  name: string;
  node_type: GoodsCategoryNodeType;
  status: EntityStatus;
  code: string;
  children: GoodsCategoryTreeNode[];
}

export interface GoodsCategoryOptionNode {
  id: string;
  name: string;
  node_type: GoodsCategoryNodeType;
  code: string;
  children: GoodsCategoryOptionNode[];
}

export interface GoodsCategory {
  id: string;
  name: string;
  node_type: GoodsCategoryNodeType;
  status: EntityStatus;
  code: string;
  parent_id: null | string;
  sort_order: null | number;
  stat_unit: null | string;
  default_skus: SkuSpecification[];
  created_at: string;
  updated_at: string;
}

export interface GoodsCategoryFilters {
  keyword?: string;
  node_type?: GoodsCategoryNodeType;
}

export interface CreateGoodsCategoryInput {
  name: string;
  node_type: GoodsCategoryNodeType;
  parent_id: null | string;
  sort_order?: null | number;
  stat_unit?: null | string;
  default_skus?: SkuSpecification[];
}

export interface UpdateGoodsCategoryInput {
  name?: string;
  sort_order?: null | number;
  stat_unit?: null | string;
  default_skus?: SkuSpecification[];
}

const categoryFormOptions = {
  formErrorCodes: [
    ApiErrorCode.InvalidParameters,
    ApiErrorCode.NameExists,
    ApiErrorCode.RelatedResourceDisabled,
    ApiErrorCode.OperationNotAllowed,
    ApiErrorCode.RelatedTypeMismatch,
  ],
};

const categoryStatusOptions = {
  formErrorCodes: [ApiErrorCode.RelatedResourceDisabled],
};

const categoryDeleteOptions = {
  formErrorCodes: [ApiErrorCode.HasRelatedRecords],
};

export function getGoodsCategoriesApi(
  params?: GoodsCategoryFilters,
  signal?: AbortSignal,
) {
  return requestClient.get<GoodsCategoryTreeNode[]>('/goods-categories', {
    params,
    signal,
  });
}

export function getGoodsCategoryOptionsApi(signal?: AbortSignal) {
  return requestClient.get<GoodsCategoryOptionNode[]>(
    '/goods-categories/options',
    { signal },
  );
}

export function getGoodsCategoryApi(id: string, signal?: AbortSignal) {
  return requestClient.get<GoodsCategory>(`/goods-categories/${id}`, {
    signal,
  });
}

export function createGoodsCategoryApi(data: CreateGoodsCategoryInput) {
  return requestClient.request<GoodsCategory>('/goods-categories', {
    method: 'POST',
    ...categoryFormOptions,
    data,
  });
}

export function updateGoodsCategoryApi(
  id: string,
  data: UpdateGoodsCategoryInput,
) {
  return requestClient.request<GoodsCategory>(`/goods-categories/${id}`, {
    method: 'PATCH',
    ...categoryFormOptions,
    data,
  });
}

export function setGoodsCategoryStatusApi(id: string, status: EntityStatus) {
  return requestClient.request<GoodsCategory>(
    `/goods-categories/${id}/status`,
    {
      method: 'PUT',
      ...categoryStatusOptions,
      data: { status },
    },
  );
}

export function deleteGoodsCategoryApi(id: string) {
  return requestClient.request<null>(`/goods-categories/${id}`, {
    method: 'DELETE',
    ...categoryDeleteOptions,
  });
}
