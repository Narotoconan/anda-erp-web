---
name: anda-erp-web
description: 在 Anda ERP 的 Vben 单应用内开发、联调、排查或评审业务页面与 API。适用于列表、表单、权限、登录会话、跨模块关联及公共 UI 适配，按项目契约和设计规范验收。
---

# Anda ERP 前端开发

先读仓库根目录的 [AGENTS.md](../../../AGENTS.md)。以下源码路径相对 [apps/web-antdv-next/src](../../../apps/web-antdv-next/src)，导入别名为 `#/`。结合任务选择下列步骤，单点修复保持原有模块边界。

## 确认范围与契约

- 新建或修改页面、设计或调整组件样式、调整交互或评审界面时，必须配合使用 [frontend-design](../frontend-design/SKILL.md) 和 [apple-design](../apple-design/SKILL.md)。前者负责布局、信息层级和空间分配，后者负责统一 Apple 视觉风格与交互反馈。按[设计技能协作流程](../../../docs/src/guide/ui-design.md#设计技能协作流程)控制改动范围并复核实际效果。组件用法查[本地示例](../../../docs/src/components/introduction.md)和适配层类型，注意区分 antdv-next 与 ant-design-vue。
- 对接业务前从 AGENTS.md 指定的后端文档目录读取 README.md，按索引查模块 PRD、交互稿和设计。首次接入或调整通用流程读 frontend.md。该目录只读。若本机缺少文档，说明无法核实的部分，继续可独立完成的工作。
- 在 openapi.json 逐项核对方法、路径、筛选参数、请求体与响应，解析 `$ref`、`allOf`。分别确认列表项、详情和写入字段。区分 UUID、带前导零的业务编号和外层响应码。涉及停用、删除或引用时查 prd/module-relations.md，明确历史回显和新选项的区别。

## 已有封装与常见冲突

下列路径相对应用的 `src/`。先确认现有封装能否满足需求。缺少跨模块能力时优先补适配层，单一页面的特例留在模块内。

| 场景 | 项目入口与处理原则 |
| --- | --- |
| 应用初始化和状态 | `bootstrap.ts` 已初始化组件、表单、`initStores` 和路由。业务代码不再调用 `createPinia`。复用 `@vben/stores` 和 `#/store`，避免把令牌、角色另存到单例或 localStorage。筛选条件和弹窗状态默认留在页面内，跨页面共享时再考虑 Store。仅在需要持续响应的解构处使用 `storeToRefs`，保留请求发起时用于校验账号切换的快照。 |
| 路由和权限 | 在 `router/routes/modules/` 声明业务路由。保留 `router/index.ts` 的环境路由模式、`router/guard.ts` 的会话恢复及 `router/access.ts` 的动态授权。勿照搬新建 Router、固定 history 模式或再注册全局登录守卫的示例。按本项目 Vue Router 5 的类型核对守卫签名。同一路由仅参数变化时，监听相关参数或使用 onBeforeRouteUpdate；缓存页面还需核对激活和清理时机。 |
| 接口与异常 | 技能示例中的 fetch 或独立 Axios 客户端换成本项目的模块 API。先查 `api/request.ts` 的鉴权、解包和提示逻辑，避免重复拼接路径、读取 data、跳登录或弹出同一错误。 |
| 表单和弹窗 | 从 `#/adapter/form` 导入 `useVbenForm`。字段绑定由 `adapter/form.ts` 和 `adapter/component/index.ts` 管理，默认 value，Switch 等使用 checked，Upload 使用 fileList，部分自定义控件使用 modelValue。避免再用独立 v-model 镜像整个表单。弹窗使用 `@vben/common-ui` 的 `useVbenModal`，保留返回的组件和 API 配对。 |
| VXE 列表 | 从 `#/adapter/vxe-table` 导入 `useVbenVxeGrid`，保留用户维度的列配置、数值对齐和分页契约。根据模块选择代理查询或手动加载，同一次刷新只保留一个请求入口。使用代理查询时检查 autoLoad，避免额外的 onMounted 或立即执行的 watch 重复请求。 |
| 响应式与组合函数 | 按更新方式选择 ref 和 shallowRef，避免按通用性能建议批量替换。需要跟踪嵌套变更时保留深层响应性。只有调用方确实需要同时传入普通值、ref 和 getter 时才使用 MaybeRefOrGetter，在响应式副作用中通过 toValue 读取输入。不要对事件处理器、渲染函数和提交回调直接使用 toValue，它会调用函数。 |
| 测试与调试 | 参考 `store/auth.test.ts` 和 `views/_core/authentication/login.test.ts`。测试可创建隔离的内存路由，验证鉴权时保留真实守卫和 Store 初始化。复用根目录 Vitest 配置，按需用 pnpm 管理依赖，避免照抄 npm 初始化命令。实际字体、布局和 Teleport 弹层交互用浏览器复核。 |

## 实现与排错

- **请求**。参考 [api/users.ts](../../../apps/web-antdv-next/src/api/users.ts)。统一使用 `#/api/request` 的 requestClient，基础路径已有 `/api`，成功时已提取 data。允许契约中的空数据成功响应。先检查拦截器的提示和会话处理，页面避免重复弹错。按 api-response.md 中的业务码决定重读、定位字段或保留输入。写入结果不确定时先核实状态，避免重复提交。
- **权限**。沿 `router/routes/modules`、`router/guard.ts`、`router/access.ts` 和 `store/auth.ts` 检查角色来源。分别核对可访问路由、可见操作、资源状态与后端拒绝时的处理。普通目标记录不存在与当前账号失效分开处理。
- **列表**。参考 [用户管理](../../../apps/web-antdv-next/src/views/users/index.vue) 中的搜索、加载和分页逻辑。复用 `#/adapter/vxe-table`，保证 gridOptions.id 稳定唯一，列 field 稳定，操作列使用 actions。核对金额和数量的对齐。筛选变化时重置页码，防止旧请求覆盖新结果。区分加载失败、空列表和无匹配结果。
- **表单**。参考同模块 schema.ts、user-dialog.vue 和 use-discard-guard.ts，按业务选择公共弹窗或独立编辑页。复用 `#/adapter/form` 和 useVbenModal。核对保存期间防重、失败保留输入、未保存离开确认、成功后刷新关联视图。按[简体中文文案规范](../../../docs/src/guide/ui-design.md#简体中文文案)直接书写业务文案。
- **定位问题**。先复现并区分接口、状态、适配层和页面问题。通用修复放在最小共享范围内，避免从单一模块推导全局业务规则。涉及设计规范变更时同步维护设计文档。

## 验收

在仓库根目录按改动范围运行 `pnpm --filter @vben/web-antdv-next typecheck`、`pnpm exec vitest run apps/web-antdv-next`。共享包变更补跑对应测试，构建相关变更运行 `pnpm --filter @vben/web-antdv-next build`。使用 `pnpm dev:antdv-next` 验证交互时，对照设计清单和模块验收场景，重点检查角色差异、异常恢复、窄屏、明暗主题与跨模块更新。交付时区分模拟测试、真实联调及未验证项。
