import { nameConflictFormOptions, requestClient } from './request';

export interface CustomerContact {
  name?: null | string;
  description?: null | string;
  contact_info?: null | string;
}
export interface CustomerOption {
  id: string;
  name: string;
  customer_type: 'individual' | 'organization';
}
export interface CustomerInput extends Omit<CustomerOption, 'id'> {
  contacts?: CustomerContact[];
}
export interface Customer extends CustomerOption {
  code: string;
  contacts: CustomerContact[];
  status: 'disabled' | 'enabled';
}
export interface CustomerDetail extends Customer {
  created_at: string;
  updated_at: string;
}
export interface CustomerFilters {
  keyword?: string;
  customer_type?: Customer['customer_type'];
  status?: Customer['status'];
}
export interface CustomerPage {
  has_next: boolean;
  has_prev: boolean;
  items: Customer[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export function getCustomersApi(
  params: CustomerFilters & { page: number; page_size: number },
  signal?: AbortSignal,
) {
  return requestClient.get<CustomerPage>('/customers', { params, signal });
}

export function getCustomerApi(id: string, signal?: AbortSignal) {
  return requestClient.get<CustomerDetail>(`/customers/${id}`, { signal });
}

export function createCustomerApi(data: CustomerInput) {
  return requestClient.request<CustomerDetail>('/customers', {
    method: 'POST',
    ...nameConflictFormOptions,
    data,
  });
}

export function updateCustomerApi(id: string, data: Partial<CustomerInput>) {
  return requestClient.request<CustomerDetail>(`/customers/${id}`, {
    method: 'PATCH',
    ...nameConflictFormOptions,
    data,
  });
}

export function setCustomerStatusApi(id: string, status: Customer['status']) {
  return requestClient.put<CustomerDetail>(`/customers/${id}/status`, {
    status,
  });
}

export function deleteCustomerApi(id: string) {
  return requestClient.delete<null>(`/customers/${id}`);
}

export function getCustomerOptionsApi(signal?: AbortSignal) {
  return requestClient.get<CustomerOption[]>('/customers/options', {
    signal,
  });
}
