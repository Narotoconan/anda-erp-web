import { requestClient } from '#/api/request';

export namespace AuthApi {
  export interface LoginParams {
    password: string;
    username: string;
  }

  export interface LoginResult {
    id: string;
    nickname: string;
    token: string;
    username: string;
  }
}

export function loginApi({ password, username }: AuthApi.LoginParams) {
  return requestClient.post<AuthApi.LoginResult>('/auth/login', {
    username: username.trim(),
    password,
  });
}
