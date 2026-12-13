# 上线前检查模板配置

## 百度统计

[应用入口](../../../../apps/web-antdv-next/index.html) 的 `<head>` 内仍有一段上游统计代码。当 `window._VBEN_ADMIN_PRO_APP_CONF_` 已存在时，该脚本会尝试加载 `hm.baidu.com/hm.js`，使用的是模板中的统计 ID。

如果项目不使用该统计服务，移除包含 `_hmt` 的整个内联脚本块。保留页面底部加载 `/src/main.ts` 的模块脚本。重新构建并预览生产产物，在浏览器网络面板按 `hm.baidu.com` 过滤，确认没有发起相关请求。

## 应用和接口

- 在入口文件核对页面描述、作者、关键词和站点图标，检查[应用标题与命名空间](../essentials/settings.md)。
- 核对[登录接口](../in-depth/login.md)的字段映射和权限来源，确认生产网关转发 [`/api`](../essentials/server.md)。
- 参阅[构建与部署](../essentials/build.md)验证生产产物。
