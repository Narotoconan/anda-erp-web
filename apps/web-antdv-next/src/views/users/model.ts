import type { UserAccount, UserFilters, UserProfile } from '#/api';

import { formatDateTime } from '@vben/utils';

export type UserAction =
  | 'create'
  | 'delete'
  | 'disable'
  | 'edit'
  | 'enable'
  | 'reset';

export function canManage(role: string, target?: UserAccount) {
  return (
    role === 'super_admin' ||
    (role === 'admin' && (!target || target.role === 'user'))
  );
}

export function canReset(
  role: string,
  operatorId: string,
  target: UserAccount,
) {
  return role === 'super_admin' && operatorId !== target.id;
}

export function cleanFilters(values: UserFilters): UserFilters {
  return Object.fromEntries(
    Object.entries(values)
      .map(([key, value]) => [key, value?.trim()])
      .filter(([, value]) => value),
  );
}

export function profileChanges(original: UserAccount, values: UserProfile) {
  const changes: Partial<UserProfile> = {};
  if (values.username.trim() !== original.username)
    changes.username = values.username.trim();
  if (values.nickname.trim() !== original.nickname)
    changes.nickname = values.nickname.trim();
  if (values.role !== original.role) changes.role = values.role;
  return changes;
}

export function accountTime(timestamp: string) {
  return formatDateTime(`${timestamp.replace(' ', 'T')}Z`);
}

export function errorCode(error: unknown) {
  return (error as { response?: { data?: { code?: number } } })?.response?.data
    ?.code;
}
