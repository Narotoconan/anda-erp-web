# 登录

[登录页](../../../../apps/web-antdv-next/src/views/_core/authentication/login.vue) 使用用户名和密码。提交后由 [authLogin](../../../../apps/web-antdv-next/src/store/auth.ts) 调用[认证接口](../../../../apps/web-antdv-next/src/api/core/auth.ts)。当前仅开放账号密码登录。下文的组件参数包含框架可选功能，未启用注册、忘记密码或第三方登录。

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

1. 表单只提交用户名和密码。用户名去除首尾空白，密码原样传入 `POST /api/auth/login`。失败时保留用户名、清空密码。
2. 使用返回的 `data.token` 作为 Bearer 令牌请求 [当前账号](../../../../apps/web-antdv-next/src/api/core/user.ts)。确认身份后才持久化令牌，将 `id`、`nickname` 和 `role` 转换成 Vben 使用的 `userId`、`realName` 和 `roles`。
3. [路由守卫](../../../../apps/web-antdv-next/src/router/guard.ts) 根据角色生成菜单，默认进入首页，若登录前访问了受保护页面则返回原页面。刷新浏览器时重新查询当前账号。
4. 后端未提供退出、刷新令牌或权限码接口。退出时在本地清空会话及动态路由。账号失效后重新登录，不重放写操作。

更多细节见[请求封装](../essentials/server.md)和[权限](access.md)。
