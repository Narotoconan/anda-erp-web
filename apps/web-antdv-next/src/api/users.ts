import type { UserAccount } from './core';
import type { PageParams, PageResult } from './types';

import { nameConflictFormOptions, requestClient } from './request';

export type UserProfile = Pick<UserAccount, 'nickname' | 'role' | 'username'>;
export type UserFilters = Partial<
  Pick<UserAccount, 'id' | 'status'> & UserProfile
>;

export type UserPage = PageResult<UserAccount>;

export function getUsersApi(
  params: PageParams & UserFilters,
  signal?: AbortSignal,
) {
  return requestClient.get<UserPage>('/users', { params, signal });
}

export function getUserApi(id: string, signal?: AbortSignal) {
  return requestClient.get<UserAccount>(`/users/${id}`, { signal });
}

export function createUserApi(data: UserProfile & { password: string }) {
  return requestClient.request<UserAccount>('/users', {
    method: 'POST',
    ...nameConflictFormOptions,
    data,
  });
}

export function updateUserApi(id: string, data: Partial<UserProfile>) {
  return requestClient.request<UserAccount>(`/users/${id}`, {
    method: 'PATCH',
    ...nameConflictFormOptions,
    data,
  });
}

export function setUserStatusApi(id: string, status: UserAccount['status']) {
  return requestClient.put<UserAccount>(`/users/${id}/status`, { status });
}

export function deleteUserApi(id: string) {
  return requestClient.delete<null>(`/users/${id}`);
}

export function setUserPasswordApi(
  id: string,
  newPassword: string,
  oldPassword?: string,
) {
  return requestClient.put<null>(`/users/${id}/password`, {
    new_password: newPassword,
    ...(oldPassword === undefined ? {} : { old_password: oldPassword }),
  });
}
