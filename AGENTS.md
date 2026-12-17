# Anda ERP 前端开发约定

本项目基于 Vue Vben Admin 二次开发，使用 Vue 3、TypeScript 和 antdv-next。唯一前端应用是 `apps/web-antdv-next`。保持单应用结构。

**核心原则**

> **Vben 已有的能力优先复用，项目已有的封装优先调用，确实缺少的能力再进行扩展。**

**原型参考**。工作目录 `ad-test` 存放早期设计原型。仅当用户在当前任务中主动明确提出参考原型时，才可查阅该目录，参考相关页面的布局、视觉风格和交互方式。默认不查阅或沿用原型设计。业务规则和接口契约仍以正式业务文档和 OpenAPI 为准。

## 项目技能

Anda ERP 业务开发、联调、排错和评审先看 [anda-erp-web](.agents/skills/anda-erp-web/SKILL.md)，再按任务选用下表中的技能。仅修改文档或提交说明时无需加载整套 Vue 技能。

| 工作内容 | 技能 | 在本项目中的用法 |
| --- | --- | --- |
| 页面与组件布局 | [frontend-design](.agents/skills/frontend-design/SKILL.md) | **负责布局设计**，确定信息层级、空间分配、组件排列、间距和对齐 |
| 整体视觉与交互 | [apple-design](.agents/skills/apple-design/SKILL.md) | **负责统一 Apple 风格**，把控色彩、排版、圆角、阴影、材质、动效和操作反馈 |
| Vue 组件、响应式和数据流 | [vue-best-practices](.agents/skills/vue-best-practices/SKILL.md) | 沿用 Vue 3、TypeScript 和 `<script setup>`，先查已有组件和适配器 |
| 运行时警告、异步异常、缓存页面 | [vue-debug-guides](.agents/skills/vue-debug-guides/SKILL.md) | 区分 Vue 生命周期、Vben 缓存和请求拦截器的行为 |
| 组件、Store 和路由测试 | [vue-testing-best-practices](.agents/skills/vue-testing-best-practices/SKILL.md) | 沿用 Vitest、happy-dom 和现有测试初始化方式 |

Pinia、Vue Router 和可复用组合函数的注意事项统一维护在项目专属技能中。

**复用边界**。业务行为以对应模块契约为准，页面遵循本项目设计规范，框架调用以本仓库适配层、已安装版本的类型和实现为准。通用技能中的独立应用示例仅供参考。先查[已有封装与常见冲突](.agents/skills/anda-erp-web/SKILL.md#已有封装与常见冲突)，避免重复初始化或另建一套业务基础设施。

设计技能 [apple-design](https://github.com/emilkowalski/skills/tree/main/skills/apple-design) 来自 emilkowalski/skills。[frontend-design](.agents/skills/frontend-design/SKILL.md) 保留[随附许可证](.agents/skills/frontend-design/LICENSE.txt)。三个 Vue 通用技能来自 [vuejs-ai/skills 固定版本](https://github.com/vuejs-ai/skills/tree/198f0cd8f7f9c0a3d9b566ccc16de6677519ee78/skills)，保留[上游许可证](.agents/skills/LICENSE)。

## 实现页面或对接接口前

Anda ERP 的业务设计和后端 API 文档位于 **`E:\Code\Rust\anda-erp-api\docs`**。实现业务功能时，先查后端文档目录的 `README.md`，按“按任务查文档”找到模块，再按需查阅下表。首次接入或修改通用逻辑时先读 `frontend.md`。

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

## UI 开发必读

新建或修改页面、设计或调整组件样式、调整交互及评审界面时，必须配合使用两项设计技能，无需用户点名。由 `frontend-design` 负责布局，由 `apple-design` 统一整体视觉与交互风格。设计时兼顾 ERP 信息密度、操作效率和中老年用户的可读性。动手前阅读[前端设计规范](docs/src/guide/ui-design.md)，按[设计技能协作流程](docs/src/guide/ui-design.md#设计技能协作流程)执行，并按文末清单验收。后续确认的通用设计规则在同一次变更中更新该文档，并同步相关公共实现。模块特例注明适用范围，避免在此处或各页面重复维护规范。

### 字体使用

- 继承[全局字体](apps/web-antdv-next/src/typography.css)。中文使用思源黑体 CN 分包（Anda Han CN），英文、数字、金额、日期和商品编码使用 Inter。禁止页面引入外部字体、重写整棵组件树的字体或覆盖图标字体。
- 字号、行高、字重统一遵循[业务字号与行高](docs/src/guide/ui-design.md#业务字号与行高)。优先使用公共组件，自定义文本复用对应的 `erp-*` 排版类，禁止在业务页面自行定义字号。金额和数量按[数字和金额](docs/src/guide/ui-design.md#数字和金额)使用等宽数字并右对齐。
- 字体更新时保留两份 OFL 许可证、可变字重、按需分包与系统回退。验证生产首屏字体传输量（目标约 500 KB）、缓存复用及动态中文，见[字体维护说明](scripts/fonts/README.md)。

## 前端实现

以下路径相对于 `apps/web-antdv-next/src/`，`#/` 指向该目录。

- 页面放在 `views/`，业务路由放在 `router/routes/modules/`。结合 `router/guard.ts`、`router/access.ts` 和后端返回的角色、资源状态处理菜单与操作权限。
- 在 `api/` 按模块封装接口，复用 `api/request.ts`。当前基础地址已含 `/api`，例如契约路径 `/api/auth/current` 调用时写 `/auth/current`。不要在日志、URL 或示例中写入真实令牌和密码。
- 表单、表格优先参考 `adapter/form.ts`、`adapter/vxe-table.ts` 和 `adapter/component/`。本项目只使用简体中文，不提供语言切换。业务文案按[简体中文文案规范](docs/src/guide/ui-design.md#简体中文文案)直接书写，禁止新增业务翻译键、英文语言包或按语言切换的布局分支。

### 请求、错误处理与模块边界

- 页面和弹窗可直接调用 `#/api` 导出的业务接口函数，负责表单交互、提交状态和操作反馈。请求路径、HTTP 方法、参数及响应类型由 `api/` 下的模块文件维护。业务组件不得直接使用 `requestClient`、Axios 或 fetch 发起业务请求。
- 需要区别处理的业务码先核对后端 `api-response.md`，统一在 `api/error-codes.ts` 定义 `ApiErrorCode`。通过 `getApiErrorCode(error)` 提取业务码，禁止在业务组件中硬编码数字、解析响应内部结构或按错误文案判断。区分 HTTP 状态码与业务码。同类错误跨模块复用业务码，常量按错误类型命名，结合当前操作决定处理方式。多个字段可能触发同一业务码时，在表单内展示服务端原提示并保留输入，不猜测冲突字段。
- 鉴权、响应解包、会话失效和通用错误提示由 `api/request.ts` 处理。字段冲突、目标记录失效和重新加载由对应模块按契约处理，保留用户输入，避免重复弹错。写入结果不确定时先重新查询，避免自动重复提交。
- 模块内的数据转换和业务规则留在本模块。不要从其他业务页面目录导入实现。复用 `#/utils/format-api-time` 处理接口 UTC 时间、`#/composables/use-discard-guard` 确认放弃修改、`#/forms/account` 共享账号表单规则。共享表单文案和枚举标签复用 `#/forms/labels`。

## Vben 组件用法与问题排查

1. 遇到组件用法不明确或框架报错时，先查本仓库的[开发指南](docs/src/guide/index.md)、[组件示例](docs/src/components/introduction.md)和相关模块 README。结合应用的 `src/adapter/`、`packages/` 下的源码、类型与测试确认实际行为。保留这些开发资料。
2. 本地资料不足时，主动查阅 [Vben 官方文档](https://doc.vben.pro/) 和 [Vue Vben Admin 源码](https://github.com/vbenjs/vue-vben-admin)，按组件名、版本和脱敏后的报错搜索 [GitHub Issues](https://github.com/vbenjs/vue-vben-admin/issues)。若问题来自底层 UI 组件，查阅 antdv-next 自身的文档，注意区分 ant-design-vue 的同名组件。
3. 用相关包的 `package.json` 和 `pnpm-lock.yaml` 核对版本。上游示例或修复建议与本仓库有差异时，以本地实现为准，在当前应用中验证后再采用。

## Git 提交信息

生成提交信息时遵循 [Git 提交信息生成规则](.github/git-commit-instructions.md)，使用简体中文描述变更，并符合仓库的 Commitlint 配置。

## 验证

涉及界面或交互的开发和修复，交付前必须按[前端交付检查清单](docs/src/guide/ui-design.md#交付前检查)逐项核对适用场景。在浏览器中验证完整操作流程和实际布局，修复缺陷时复现原操作并回归相邻场景，改动公共组件时检查受影响的业务页面。交付时区分自动化测试、浏览器实测和后端联调，注明模拟数据、未验证项及原因。

在仓库根目录使用 pnpm。通过 `pnpm dev:antdv-next` 启动应用，按改动范围运行 `pnpm check:type`、相关单元测试或 `pnpm build`。对照模块验收场景检查正常流程、权限限制、空数据和请求失败。涉及跨模块操作时核对关联页面。说明已验证的内容及未能联调的部分。
