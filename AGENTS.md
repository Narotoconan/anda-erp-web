# Anda ERP 前端开发约定

本项目基于 Vue Vben Admin 二次开发，使用 Vue 3、TypeScript 和 antdv-next。唯一前端应用是 `apps/web-antdv-next`。保持单应用结构，优先复用现有组件和适配器。

## 实现页面或对接接口前

Anda ERP 的业务设计和后端 API 文档位于 **`E:\Code\Rust\anda-erp-api\docs`**。前端仓库的 `docs/` 保存 Vben 使用指南和组件示例。实现业务功能时，先查后端文档目录的 `README.md`，按“按任务查文档”找到模块，再按需查阅下表。首次接入或修改通用逻辑时先读 `frontend.md`。

| 需要确认的内容 | 后端文档目录中的文件 |
| --- | --- |
| 业务范围、角色权限、状态和验收场景 | `prd.md`、`prd/<模块>.md` |
| 页面入口、操作流程、表单校验和反馈 | `interaction/<模块>.md` |
| 数据关系、业务约束与后端实现 | `design/<模块>.md`、`architecture.md` |
| 请求方法、路径、参数、枚举和响应类型 | `openapi.json` |
| 分页、响应结构、HTTP 状态和业务错误码 | `api-response.md` |
| 跨模块关联、历史数据和权限变化 | `prd/module-relations.md` |

例如，开发供应商页面时，分别查阅 `prd/suppliers.md`、`interaction/suppliers.md` 和 `design/suppliers.md`，再到 OpenAPI 核对用到的操作。模块文件名以索引为准。

- 业务规则以对应 PRD 为准，页面交互参考交互稿，接口字段以同版本 OpenAPI 为准。沿 `$ref` 和 `allOf` 核对模型，分别确认列表、详情、新增和编辑的数据结构。
- 若实际响应与文档不一致，先核对服务版本、请求方法和路径，说明差异。缺少契约时不要从数据库字段或 Vben 示例推测接口。前端任务默认只读后端文档。

## 前端实现

以下路径相对于 `apps/web-antdv-next/src/`，`#/` 指向该目录。

- 页面放在 `views/`，业务路由放在 `router/routes/modules/`。结合 `router/guard.ts`、`router/access.ts` 和后端返回的角色、资源状态处理菜单与操作权限。
- 在 `api/` 按模块封装接口，复用 `api/request.ts`。当前基础地址已含 `/api`，例如契约路径 `/api/auth/current` 调用时写 `/auth/current`。不要在日志、URL 或示例中写入真实令牌和密码。
- 表单、表格优先参考 `adapter/form.ts`、`adapter/vxe-table.ts` 和 `adapter/component/`。业务文案同步维护 `locales/langs/zh-CN/` 与 `locales/langs/en-US/`。

## Vben 组件用法与问题排查

1. 遇到组件用法不明确或框架报错时，先查本仓库的[开发指南](docs/src/guide/index.md)、[组件示例](docs/src/components/introduction.md)和相关模块 README。结合应用的 `src/adapter/`、`packages/` 下的源码、类型与测试确认实际行为。保留这些开发资料。
2. 本地资料不足时，主动查阅 [Vben 官方文档](https://doc.vben.pro/) 和 [Vue Vben Admin 源码](https://github.com/vbenjs/vue-vben-admin)，按组件名、版本和脱敏后的报错搜索 [GitHub Issues](https://github.com/vbenjs/vue-vben-admin/issues)。若问题来自底层 UI 组件，查阅 antdv-next 自身的文档，注意区分 ant-design-vue 的同名组件。
3. 用相关包的 `package.json` 和 `pnpm-lock.yaml` 核对版本。上游示例或修复建议与本仓库有差异时，以本地实现为准，在当前应用中验证后再采用。

## Git 提交信息

生成提交信息时遵循 [Git 提交信息生成规则](.github/git-commit-instructions.md)，使用简体中文描述变更，并符合仓库的 Commitlint 配置。

## 验证

在仓库根目录使用 pnpm。通过 `pnpm dev:antdv-next` 启动应用，按改动范围运行 `pnpm check:type`、相关单元测试或 `pnpm build`。对照模块验收场景检查正常流程、权限限制、空数据和请求失败。涉及跨模块操作时核对关联页面。说明已验证的内容及未能联调的部分。
