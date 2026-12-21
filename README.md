# Anda ERP Web

基于 Vue 3、Vben Admin 和 antdv-next。唯一前端应用位于 `apps/web-antdv-next`，共享组件和工具位于 `packages`，构建配置位于 `internal`。

## 本地开发

推荐使用 Node.js 24.16.0 和 pnpm 11.16.0。在仓库根目录运行

```sh
pnpm install
pnpm dev:antdv-next
```

`pnpm dev` 启动同一个应用。默认地址为 http://localhost:5999。

开发服务器把 `/api` 原样转发至 `http://localhost:5150`，可在 `apps/web-antdv-next/vite.config.ts` 修改目标地址。生产环境需由网关转发同源的 `/api`。

启动后端后，使用已分配的 Anda ERP 账号登录。前端通过 `/api/auth/login` 获取令牌，再通过 `/api/auth/current` 加载当前账号与角色。Mock 服务不随应用启动。

## 开发入口

开发或调整 UI 前，请先阅读[前端设计规范](docs/src/guide/ui-design.md)，按其中的公共默认值和验收清单实施。

[开发指南与模块索引](docs/src/guide/index.md) · [路由和菜单](docs/src/guide/essentials/route.md) · [权限](docs/src/guide/in-depth/access.md) · [请求封装](docs/src/guide/essentials/server.md) · [登录](docs/src/guide/in-depth/login.md) · [国际化](docs/src/guide/in-depth/locale.md)

[组件使用指南与示例](docs/src/components/introduction.md) · [表单](docs/src/components/common-ui/vben-form.md) · [表格](docs/src/components/common-ui/vben-vxe-table.md) · [弹窗](docs/src/components/common-ui/vben-modal.md) · [抽屉](docs/src/components/common-ui/vben-drawer.md)

- 在 `apps/web-antdv-next/src/views` 添加页面，在 `src/router/routes/modules` 注册路由。
- 请求封装和接口定义位于应用的 `src/api`。
- 运行 `pnpm check:type` 检查类型，运行 `pnpm build` 构建到 `apps/web-antdv-next/dist`。

## 开源许可

本项目基于 [Apache License 2.0](LICENSE) 开源（Copyright 2026 Narotoconan）。

本项目基于 [Vue Vben Admin](https://github.com/vbenjs/vue-vben-admin)（MIT License）二次开发，上游许可及第三方声明见 [NOTICE](NOTICE) 与 [THIRD_PARTY_LICENSES/VBEN-MIT.txt](THIRD_PARTY_LICENSES/VBEN-MIT.txt)。
