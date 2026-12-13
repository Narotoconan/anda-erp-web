# 布局

[核心路由](../../../../apps/web-antdv-next/src/router/routes/core.ts) 将根路由交给 [BasicLayout](../../../../apps/web-antdv-next/src/layouts/basic.vue)，登录页面使用 [AuthPageLayout](../../../../apps/web-antdv-next/src/layouts/auth.vue)。业务页面由路由加载，不需要再包一层 BasicLayout。

## 修改入口

- 调整用户菜单、锁屏、登录过期弹窗或水印，修改应用的 `src/layouts/basic.vue`。
- 调整登录页品牌信息，修改 `src/layouts/auth.vue`。
- 修改默认布局、标签页或工具栏，先检查[应用偏好设置](../essentials/settings.md)。
- 页面标题和内容区使用 [Page](../../components/layout-ui/page.md)，可参考[首页](../../../../apps/web-antdv-next/src/views/dashboard/workspace/index.vue)。

共享布局的插槽说明见 [BasicLayout 模块](../../../../packages/effects/layouts/src/basic/README.md)。
