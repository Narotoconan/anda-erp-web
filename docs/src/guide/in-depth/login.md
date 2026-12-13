# 登录

[登录页](../../../../apps/web-antdv-next/src/views/_core/authentication/login.vue) 当前显示账号密码和滑块验证。提交后由 [authLogin](../../../../apps/web-antdv-next/src/store/auth.ts) 调用[认证接口](../../../../apps/web-antdv-next/src/api/core/auth.ts)。下文描述 Vben 模板约定，尚未对接 Anda ERP。后端返回的 `data.token` 需映射为模板使用的 `accessToken`，并核对用户信息、角色和权限码来源。

## 登录页面调整

如果你想调整登录页面的标题、描述和图标以及工具栏，你可以通过配置 `AuthPageLayout` 组件的参数来实现。

![login](../../public/guide/login.png)

只需要在应用下的 `src/layouts/auth.vue` 内，配置`AuthPageLayout`的 `props`参数即可：

```vue
<AuthPageLayout
  :copyright="true"
  :toolbar="true"
  :toolbarList="['color', 'language', 'layout', 'theme']"
  :app-name="appName"
  :logo="logo"
  :page-description="$t('authentication.pageDesc')"
  :page-title="$t('authentication.pageTitle')"
>
</AuthPageLayout>
```

## 登录表单调整

如果你想调整登录表单的相关内容，你可以在应用下的 `src/views/_core/authentication/login.vue` 内，配置`AuthenticationLogin` 组件参数即可：

```vue
<AuthenticationLogin
  :loading="authStore.loginLoading"
  @submit="authStore.authLogin"
/>
```

**AuthenticationLogin 组件参数**

```ts
{
  /**
   * @zh_CN 验证码登录路径
   */
  codeLoginPath?: string;
  /**
   * @zh_CN 忘记密码路径
   */
  forgetPasswordPath?: string;

  /**
   * @zh_CN 是否处于加载处理状态
   */
  loading?: boolean;

  /**
   * @zh_CN 二维码登录路径
   */
  qrCodeLoginPath?: string;

  /**
   * @zh_CN 注册路径
   */
  registerPath?: string;

  /**
   * @zh_CN 是否显示验证码登录
   */
  showCodeLogin?: boolean;
  /**
   * @zh_CN 是否显示忘记密码
   */
  showForgetPassword?: boolean;

  /**
   * @zh_CN 是否显示二维码登录
   */
  showQrcodeLogin?: boolean;

  /**
   * @zh_CN 是否显示注册按钮
   */
  showRegister?: boolean;

  /**
   * @zh_CN 是否显示记住账号
   */
  showRememberMe?: boolean;

  /**
   * @zh_CN 是否显示第三方登录
   */
  showThirdPartyLogin?: boolean;

  /**
   * @zh_CN 登录框子标题
   */
  subTitle?: string;

  /**
   * @zh_CN 登录框标题
   */
  title?: string;

}
```

**Note**

如果这些配置不能满足你的需求，你可以自行实现登录表单及相关登录逻辑。

## 接口对接流程

这里将会快速的介绍如何快速对接自己的后端。

### 前置条件

- 首先文档用的后端服务，接口返回的格式统一如下：

```ts
interface HttpResponse<T = any> {
  /**
   * 0 表示成功 其他表示失败
   * 0 means success, others means fail
   */
  code: number;
  data: T;
  message: string;
}
```

如果你不符合这个格式，你需要先阅读 [服务端交互](../essentials/server.md) 文档，改造你的`request.ts`配置。

- 开发服务器已配置 `/api` 代理，参见[请求封装](../essentials/server.md)。

### 登录接口

下列示例对应模板使用的三类数据，可按后端契约合并或调整请求。

- 登录接口

接口地址可在应用下的 `src/api/core/auth` 内修改，以下为默认接口地址：

```ts
/**
 * 登录
 */
export async function loginApi(data: AuthApi.LoginParams) {
  return requestClient.post<AuthApi.LoginResult>('/auth/login', data);
}

/** 只需要保证登录接口返回值有 `accessToken` 字段即可 */
export interface LoginResult {
  accessToken: string;
}
```

- 获取用户信息接口

接口地址可在应用下的 `src/api/core/user` 内修改，以下为默认接口地址：

```ts
export async function getUserInfoApi() {
  return requestClient.get<UserInfo>('/user/info');
}

/** 只需要保证登录接口返回值有以下字段即可，多的字段可以自行使用 */
export interface UserInfo {
  roles: string[];
  realName: string;
}
```

- 获取权限码 (可选)

这个接口用于获取用户的权限码，权限码是用于控制用户的权限的，接口地址可在应用下的 `src/api/core/auth` 内修改，以下为默认接口地址：

```ts
export async function getAccessCodesApi() {
  return requestClient.get<string[]>('/auth/codes');
}
```

如果你不需要这个权限，你只需要把代码改为返回一个空数组即可。

```ts
export async function getAccessCodesApi() {
  // 这里返回一个空数组即可
  return [];
}
```
