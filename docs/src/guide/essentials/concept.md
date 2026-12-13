# 基础概念

新版本中，整体工程进行了重构，现在我们将会介绍一些基础概念，以便于你更好的理解整个文档。请务必仔细阅读这一部分。

## 大仓

大仓指的是整个项目的仓库，包含了所有的代码、包、应用、规范、文档、配置等，也就是一整个 `Monorepo` 目录的所有内容。

## 应用

当前工作区只有 `apps/web-antdv-next` 一个前端应用。它通过 pnpm 工作区引用共享包，需要保留仓库根目录的配置与依赖。

## 包

包指的是一个独立的模块，可以是一个组件、一个工具、一个库等。包可以被多个应用引用，也可以被其他包引用。包都被放置在 `packages` 目录下。

对于这些包，你可以把它看作是一个独立的 `npm` 包，使用方式与 `npm` 包一样。

### 包引入

在 `package.json` 中引入包：

```json
{
  "dependencies": {
    "@vben/utils": "workspace:*"
  }
}
```

### 包使用

在代码中引入包：

```ts
import { isString } from '@vben/utils';
```

## 别名

在项目中，你可以看到一些 `#` 开头的路径，例如： `#/api`、`#/views`, 这些路径都是别名，用于快速定位到某个目录。它不是通过 `vite` 的 `alias` 实现的，而是通过 `Node.js` 本身的 [subpath imports](https://nodejs.org/api/packages.html#subpath-imports) 原理。只需要在 `package.json` 中配置 `imports` 字段即可。

```json
{
  "imports": {
    "#/*": "./src/*"
  }
}
```

为了 IDE 能够识别这些别名，我们还需要在`tsconfig.json`内配置：

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "#/*": ["src/*"]
    }
  }
}
```

这样，你就可以在代码中使用别名了。
