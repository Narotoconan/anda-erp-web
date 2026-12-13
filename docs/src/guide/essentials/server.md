# 请求封装与服务端交互

## 开发环境交互

应用的 `.env.development` 将 `VITE_GLOB_API_URL` 设为 `/api`。[开发代理](../../../../apps/web-antdv-next/vite.config.ts) 把 `http://localhost:5999/api/...` 转发到 `http://localhost:5150/api/...`，保留路径。调用 `requestClient` 时只写 `/api` 后的部分。当前未启用 Mock。

## 生产环境交互

生产环境默认使用同源 `/api`。部署时需由网关转发给后端，Vite 开发代理不会随构建产物部署。参见[运行时配置](settings.md#生产环境动态配置)。

## 接口请求配置

[应用请求入口](../../../../apps/web-antdv-next/src/api/request.ts) 使用 [@vben/request](../../../../packages/effects/request/src/index.ts) 封装 Axios。业务接口放在 `src/api`，可参考[用户信息请求](../../../../apps/web-antdv-next/src/api/core/user.ts)。

- `requestClient` 附加 Bearer 令牌和 `Accept-Language`，默认按 `code === 0` 判断成功并返回 `data`。异常由拦截器统一处理。
- `baseRequestClient` 只配置基础地址，不挂载上述业务拦截器。模板在刷新令牌及退出登录时使用它。
- 当前[登录流程](../in-depth/login.md)读取 `accessToken`，Anda ERP 返回 `data.token`。对接时需统一字段映射和错误处理。下文请求路径均为用法示例。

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
  return requestClient.get<UserInfo>('/user/info');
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

在 [createRequestClient](../../../../apps/web-antdv-next/src/api/request.ts) 内调整请求头、响应解包、认证过期和错误提示。先核对响应结构，再修改 `defaultResponseInterceptor` 的 `codeField`、`dataField` 和 `successCode`。

### 多个接口地址

只需要创建多个 `requestClient` 即可，如：

```ts
const { apiURL, otherApiURL } = useAppConfig(
  import.meta.env,
  import.meta.env.PROD,
);

export const requestClient = createRequestClient(apiURL);

export const otherRequestClient = createRequestClient(otherApiURL);
```

## 刷新Token

当前默认关闭自动刷新。确认后端支持刷新且已适配 `refreshTokenApi` 的请求与返回格式后，再开启以下选项。

- 确保当前启用了刷新 Token 的配置

调整对应应用目录下的`preferences.ts`，确保`enableRefreshToken: true`。

```ts
import { defineOverridesPreferences } from '@vben/preferences';

export const overridesPreferences = defineOverridesPreferences({
  // overrides
  app: {
    enableRefreshToken: true,
  },
});
```

在 `src/api/request.ts` 中配置 `doRefreshToken` 方法即可:

```ts
// 这里调整为你的token格式
function formatToken(token: null | string) {
  return token ? `Bearer ${token}` : null;
}

/**
 * 刷新token逻辑
 */
async function doRefreshToken() {
  const accessStore = useAccessStore();
  // 这里调整为你的刷新token接口
  const resp = await refreshTokenApi();
  const newToken = resp.data;
  accessStore.setAccessToken(newToken);
  return newToken;
}
```
