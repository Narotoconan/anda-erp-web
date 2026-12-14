# Anda ERP 前端开发指南

应用目录为 [apps/web-antdv-next](../../../apps/web-antdv-next)，示例中的 `#/` 指向该应用的 `src/`。截图和示例取自对应版本的 Vben，界面和接口以项目源码为准。

开发或调整 UI 前，先阅读并遵循[前端设计规范](ui-design.md)。新增页面时，可以从 [组件使用指南](../components/introduction.md) 选取组件，在 [views](../../../apps/web-antdv-next/src/views) 创建页面，在 [routes/modules](../../../apps/web-antdv-next/src/router/routes/modules) 声明路由，再补齐中英文标题和权限配置。

## 开始开发

- [本地开发](essentials/development.md)
- [目录说明](project/dir.md)
- [基础概念](essentials/concept.md)
- [配置](essentials/settings.md)
- [外部模块](essentials/external-module.md)
- [常见问题](other/faq.md)

## 页面与接口

- [路由和菜单](essentials/route.md)
- [权限](in-depth/access.md)
- [请求封装与服务端交互](essentials/server.md)
- [登录](in-depth/login.md)
- [国际化](in-depth/locale.md)
- [布局](in-depth/layout.md)
- [常用功能](in-depth/features.md)

## 状态与工具

- [状态管理](essentials/stores.md)
- [缓存](essentials/cache.md)
- [工具](essentials/utils.md)
- [检查更新](in-depth/check-updates.md)

## 样式与组件

- [图标](essentials/icons.md)
- [样式](essentials/styles.md)
- [Tailwind CSS](project/tailwindcss.md)
- [主题](in-depth/theme.md)
- [全局loading](in-depth/loading.md)
- [Zod 4 与 TanStack Form 迁移指南](in-depth/zod-v4-form-migration.md)

## 工程与上线

- [代码与提交规范](project/standard.md)
- [CLI](project/cli.md)
- [Vite Config](project/vite.md)
- [单元测试](project/test.md)
- [构建与部署](essentials/build.md)
- [上线前检查模板配置](other/remove-code.md)
- [更新 Vben 框架代码](other/project-update.md)

## 模块说明

- [apps/web-antdv-next/src/locales](../../../apps/web-antdv-next/src/locales/README.md)
- [apps/web-antdv-next/src/views/_core](../../../apps/web-antdv-next/src/views/_core/README.md)
- [internal/vite-config/src/plugins/inject-app-loading](../../../internal/vite-config/src/plugins/inject-app-loading/README.md)
- [packages/@core](../../../packages/@core/README.md)
- [packages/@core/base](../../../packages/@core/base/README.md)
- [packages/@core/base/shared/src/cache](../../../packages/@core/base/shared/src/cache/README.md)
- [packages/@core/composables/src/use-simple-locale](../../../packages/@core/composables/src/use-simple-locale/README.md)
- [packages/@core/ui-kit](../../../packages/@core/ui-kit/README.md)
- [packages/@core/ui-kit/menu-ui](../../../packages/@core/ui-kit/menu-ui/README.md)
- [packages/constants](../../../packages/constants/README.md)
- [packages/effects](../../../packages/effects/README.md)
- [packages/effects/hooks](../../../packages/effects/hooks/README.md)
- [packages/effects/layouts/src/basic](../../../packages/effects/layouts/src/basic/README.md)
- [packages/effects/plugins](../../../packages/effects/plugins/README.md)
- [packages/effects/plugins/src/echarts](../../../packages/effects/plugins/src/echarts/README.md)
- [packages/effects/plugins/src/motion](../../../packages/effects/plugins/src/motion/README.md)
- [packages/effects/plugins/src/vxe-table](../../../packages/effects/plugins/src/vxe-table/README.md)
- [packages/icons](../../../packages/icons/README.md)
- [packages/styles](../../../packages/styles/README.md)
- [packages/types](../../../packages/types/README.md)
- [packages/utils](../../../packages/utils/README.md)
- [scripts/vsh](../../../scripts/vsh/README.md)
