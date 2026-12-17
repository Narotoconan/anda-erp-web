import type { EntityStatus } from '#/api/types';

import { preferences } from '@vben/preferences';

import { requestClient } from '#/api/request';

export interface UserAccount {
  created_at: string;
  id: string;
  nickname: string;
  role: 'admin' | 'super_admin' | 'user';
  status: EntityStatus;
  updated_at: string;
  username: string;
}

/** 首次登录时用临时令牌确认身份，成功后才持久化会话。 */
export async function getUserInfoApi(token: string) {
  const user = await requestClient.get<UserAccount>('/auth/current', {
    headers: { Authorization: `Bearer ${token}` },
  });

  return {
    ...user,
    avatar: preferences.app.defaultAvatar,
    realName: user.nickname || user.username,
    roles: [user.role],
    userId: user.id,
  };
}
