# 请求封装与服务端交互

## 开发环境交互

应用的 `.env.development` 将 `VITE_GLOB_API_URL` 设为 `/api`。[开发代理](../../../../apps/web-antdv-next/vite.config.ts) 把 `http://localhost:5999/api/...` 转发到 `http://localhost:5150/api/...`，保留路径。调用 `requestClient` 时只写 `/api` 后的部分。当前未启用 Mock。

## 生产环境交互

生产环境默认使用同源 `/api`。部署时需由网关转发给后端，Vite 开发代理不会随构建产物部署。参见[运行时配置](settings.md#生产环境动态配置)。

## 接口请求配置

[应用请求入口](../../../../apps/web-antdv-next/src/api/request.ts) 使用 [@vben/request](../../../../packages/effects/request/src/index.ts) 封装 Axios。业务接口放在 `src/api`，可参考[用户信息请求](../../../../apps/web-antdv-next/src/api/core/user.ts)。

- `requestClient` 附加 Bearer 令牌和 `Accept-Language`，默认按 `code === 0` 判断成功并返回 `data`。异常由拦截器统一处理。
- [登录流程](../in-depth/login.md)使用 `data.token` 确认当前账号。登录请求不附加旧令牌。后端没有刷新令牌接口，会话失效后返回登录页。下文业务路径仅为调用示例。

### 扩展的配置

除了基础的Axios配置外，扩展了部分配置。

```ts
type ExtendOptions<T = any> = {
  /**
   * 参数序列化方式。预置了几种针对数组的序列化类型
   * - brackets: ids[]=1&ids[]=2&ids[]=3
   * - comma: ids=1,2,3
   * - indices: ids[0]=1&ids[1]=2&ids[2]=3
   * - repeat: ids=1&ids=2&ids=3
   * @default 'brackets'
   */
  paramsSerializer?:
    | 'brackets'
    | 'comma'
    | 'indices'
    | 'repeat'
    | AxiosRequestConfig<T>['paramsSerializer'];
  /**
   * 响应数据的返回方式。
   * - raw: 原始的AxiosResponse，包括headers、status等，不做是否成功请求的检查。
   * - body: 返回响应数据的BODY部分（只会根据status检查请求是否成功，忽略对code的判断，这种情况下应由调用方检查请求是否成功）。
   * - data: 解构响应的BODY数据，只返回其中的data节点数据（会检查status和code是否为成功状态）。
   */
  responseReturn?: 'body' | 'data' | 'raw';
};
```

### 请求示例

#### GET 请求

```ts
import { requestClient } from '#/api/request';

export async function getUserInfoApi() {
  return requestClient.get<CurrentUser>('/auth/current');
}
```

#### POST/PUT 请求

```ts
import { requestClient } from '#/api/request';

export async function createUserApi(user: UserInfo) {
  return requestClient.post<UserInfo>('/user', user);
}

export async function updateUserApi(user: UserInfo) {
  return requestClient.put<UserInfo>('/user', user);
}

export async function saveUserApi(user: UserInfo) {
  const url = user.id ? `/user/${user.id}` : '/user/';
  return requestClient.request<UserInfo>(url, {
    data: user,
    // 或者 PUT
    method: user.id ? 'PUT' : 'POST',
  });
}
```

#### DELETE 请求

```ts
import { requestClient } from '#/api/request';

export async function deleteUserApi(userId: number) {
  return requestClient.delete<boolean>(`/user/${userId}`);
}
```

### 请求拦截器

在 [requestClient](../../../../apps/web-antdv-next/src/api/request.ts) 内调整请求头、响应解包、认证过期和错误提示。先核对响应结构，再修改 `defaultResponseInterceptor` 的 `codeField`、`dataField` 和 `successCode`。

## 会话过期

登录失败时显示后端消息。已登录账号的受保护请求返回 HTTP 401 时清空会话，跳转到登录页。查询当前账号返回 `40402` 同样视为会话无效。查询其他用户时的 `40402` 仅代表目标用户不存在，不能据此直接登出。不要自动重放写请求。
