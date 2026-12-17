import { nameConflictFormOptions, requestClient } from './request';

export type SupplierSource =
  | 'manufacturer_direct'
  | 'online_shop'
  | 'other'
  | 'regional_agent';
export interface SupplierContact {
  name: string;
  contact_info: string;
}
export interface SupplierInput {
  name: string;
  source: SupplierSource;
  purchase_platform?: string;
  shop_url?: string;
  contacts?: SupplierContact[];
}
export interface Supplier {
  id: string;
  code: string;
  name: string;
  source: SupplierSource;
  status: 'disabled' | 'enabled';
  purchase_platform?: null | string;
  shop_url?: null | string;
  contacts: SupplierContact[];
  created_at: string;
  updated_at: string;
}
export interface SupplierFilters {
  keyword?: string;
  source?: SupplierSource;
  status?: Supplier['status'];
}
interface Page<T> {
  items: T[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}
type Paging = { page: number; page_size: number };
export function getSuppliersApi(
  params: SupplierFilters & { page: number; page_size: number },
  signal?: AbortSignal,
) {
  return requestClient.get<Page<Supplier>>('/suppliers', { params, signal });
}

export function getSupplierApi(id: string, signal?: AbortSignal) {
  return requestClient.get<Supplier>(`/suppliers/${id}`, { signal });
}

export function createSupplierApi(data: SupplierInput) {
  return requestClient.request<Supplier>('/suppliers', {
    method: 'POST',
    ...nameConflictFormOptions,
    data,
  });
}

export function updateSupplierApi(id: string, data: Partial<SupplierInput>) {
  return requestClient.request<Supplier>(`/suppliers/${id}`, {
    method: 'PATCH',
    ...nameConflictFormOptions,
    data,
  });
}

export function setSupplierStatusApi(id: string, status: Supplier['status']) {
  return requestClient.put<Supplier>(`/suppliers/${id}/status`, {
    status,
  });
}

export function deleteSupplierApi(id: string) {
  return requestClient.delete<null>(`/suppliers/${id}`);
}

export function getSupplierOptionsApi(signal?: AbortSignal) {
  return requestClient.get<Pick<Supplier, 'id' | 'name'>[]>(
    '/suppliers/options',
    {
      signal,
    },
  );
}

export interface SupplierRating {
  supplier_id: string;
  rating?: null | number;
  rating_count: number;
  one_star_count: number;
  two_star_count: number;
  three_star_count: number;
  four_star_count: number;
  five_star_count: number;
}
interface Product {
  sku_code: string;
  goods_name: string;
  sku_name: string;
  model?: null | string;
}
export interface SuppliedSku extends Product {
  manual: boolean;
  from_purchase: boolean;
  goods_status: string;
  sku_status: string;
}
export interface SupplierReview {
  supplier_id: string;
  supplier_name: string;
  order_id: string;
  order_code: string;
  purchase_id: string;
  purchase_code: string;
  purchase_name: string;
  reviewer_id: string;
  reviewer_name: string;
  score: number;
  comment?: null | string;
  created_at: string;
  updated_at: string;
  products: Product[];
}
export interface OrderSummary {
  id: string;
  code: string;
  purchase_id: string;
  purchase_code: string;
  purchase_name: string;
  supplier_id: string;
  supplier_name: string;
  amount: string;
  line_count: number;
  created_at: string;
  score?: null | number;
  comment?: null | string;
  can_review: boolean;
}
export interface OrderDetail extends OrderSummary {
  lines: (Product & {
    id: string;
    unit: string;
    quantity?: null | number;
    unit_price?: null | string;
    line_amount?: null | string;
  })[];
}
export interface SupplyOption {
  code: string;
  name: string;
  model: null | string;
  available_for_new_reference: boolean;
}
export function getSupplierRatingApi(id: string, signal?: AbortSignal) {
  return requestClient.get<SupplierRating>(`/suppliers/${id}/rating`, {
    signal,
  });
}
export function getSupplierReviewsApi(
  id: string,
  params: Paging & {
    score?: number;
    only_commented?: boolean;
    sku_code?: string;
  },
  signal?: AbortSignal,
) {
  return requestClient.get<Page<SupplierReview>>(`/suppliers/${id}/reviews`, {
    params,
    signal,
  });
}
export function getSuppliedSkusApi(
  id: string,
  params: Paging,
  signal?: AbortSignal,
) {
  return requestClient.get<Page<SuppliedSku>>(`/suppliers/${id}/skus`, {
    params,
    signal,
  });
}
export function bindSupplierSkusApi(id: string, codes: string[]) {
  return requestClient.post<{ added: number; existing: number }>(
    `/suppliers/${id}/skus`,
    { sku_codes: codes },
  );
}
export function getSupplyGoodsApi(signal?: AbortSignal) {
  return requestClient.get<{ id: string; code: string; name: string }[]>(
    '/goods/options',
    { signal },
  );
}
export function getSupplyOptionsApi(id: string, signal?: AbortSignal) {
  return requestClient.get<SupplyOption[]>(`/goods/${id}/skus`, {
    signal,
  });
}
export function getSupplierOrdersApi(
  id: string,
  params: Paging,
  signal?: AbortSignal,
) {
  return requestClient.get<Page<OrderSummary>>('/purchase-orders', {
    params: { ...params, supplier_id: id },
    signal,
  });
}
export function getPurchaseOrderApi(id: string, signal?: AbortSignal) {
  return requestClient.get<OrderDetail>(`/purchase-orders/${id}`, { signal });
}
