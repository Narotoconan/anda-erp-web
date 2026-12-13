# 更新 Vben 框架代码

Vben 的共享包和构建配置以源码保存在本仓库中。升级 npm 依赖不会自动同步上游对这些文件的修改。

1. 对比上游变更与本地 `packages`、`internal`，确认是否有配套的依赖版本、配置或类型变更。
2. 按需移植改动和对应测试。保留 `apps/web-antdv-next` 的接口、路由、偏好设置和语言资源，检查上游新增的示例应用、部署任务与统计脚本。
3. 如果依赖声明发生变化，在根目录更新依赖并审查 `pnpm-lock.yaml`。运行 `pnpm check:type`、`pnpm test:unit` 和 `pnpm build`。
4. 在开发环境复核登录、路由权限、语言切换和受影响的业务页面。涉及表单时参考[表单迁移指南](../in-depth/zod-v4-form-migration.md)。
