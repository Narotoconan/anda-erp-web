import type { EntityStatus, PageParams, PageResult } from './types';

import { nameConflictFormOptions, requestClient } from './request';

export interface BrandInput {
  name: string;
  company_name?: null | string;
  remark?: null | string;
}
export interface Brand extends BrandInput {
  id: string;
  code: string;
  status: EntityStatus;
  created_at: string;
  updated_at: string;
}
export interface BrandFilters {
  keyword?: string;
  status?: Brand['status'];
}
export type BrandPage = PageResult<Brand>;

export function getBrandsApi(
  params: BrandFilters & PageParams,
  signal?: AbortSignal,
) {
  return requestClient.get<BrandPage>('/brands', { params, signal });
}

export function getBrandApi(id: string, signal?: AbortSignal) {
  return requestClient.get<Brand>(`/brands/${id}`, { signal });
}

export function createBrandApi(data: BrandInput) {
  return requestClient.request<Brand>('/brands', {
    method: 'POST',
    ...nameConflictFormOptions,
    data,
  });
}

export function updateBrandApi(id: string, data: Partial<BrandInput>) {
  return requestClient.request<Brand>(`/brands/${id}`, {
    method: 'PATCH',
    ...nameConflictFormOptions,
    data,
  });
}

export function setBrandStatusApi(id: string, status: Brand['status']) {
  return requestClient.put<Brand>(`/brands/${id}/status`, { status });
}

export function deleteBrandApi(id: string) {
  return requestClient.delete<null>(`/brands/${id}`);
}

export function getBrandOptionsApi(signal?: AbortSignal) {
  return requestClient.get<Pick<Brand, 'id' | 'name'>[]>('/brands/options', {
    signal,
  });
}
