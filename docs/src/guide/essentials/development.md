# 本地开发

推荐使用 Node.js 24.16.0 和 pnpm 11.16.0。在仓库根目录运行

```sh
pnpm install
pnpm dev:antdv-next
```

`pnpm dev` 启动同一个应用。默认地址为 http://localhost:5999。

开发服务器把 `/api` 原样转发至 `http://localhost:5150`，可在 `apps/web-antdv-next/vite.config.ts` 修改目标地址。生产环境需由网关转发同源的 `/api`。

启动后端后，使用已分配的 Anda ERP 账号登录。前端通过 `/api/auth/login` 获取令牌，再通过 `/api/auth/current` 加载当前账号与角色。Mock 服务不随应用启动。

## 常用命令

| 命令                 | 用途           |
| -------------------- | -------------- |
| `pnpm check:type`    | 检查工作区类型 |
| `pnpm test:unit`     | 运行 Vitest    |
| `pnpm lint`          | 检查代码       |
| `pnpm build`         | 构建应用       |
| `pnpm preview`       | 预览构建产物   |
| `pnpm build:analyze` | 分析打包体积   |

## 区分构建环境

可在应用目录创建 `.env.test`，从仓库根目录执行 `pnpm --filter @vben/web-antdv-next exec vite build --mode test`。详见[环境变量和偏好设置](settings.md)。

## 公共静态资源

项目中需要使用到的公共静态资源，如：图片、静态 HTML 等，需要在开发中通过 `src="/xxx.png"` 直接引入的。

需要将资源放在对应项目的 `public/static` 目录下。引入的路径为：`src="/static/xxx.png"`。

## DevTools

项目内置了 [Vue DevTools](https://github.com/vuejs/devtools-next) 插件，可以在开发过程中使用。默认关闭，可在 `.env.development` 内开启，并重新运行项目即可：

```bash
VITE_DEVTOOLS=true
```

开启后，项目运行会在页面底部显示一个 Vue DevTools 的图标，点击即可打开 DevTools。

![Vue DevTools](../../public/guide/devtools.png)

遇到启动问题可参考[常见问题](../other/faq.md)。
