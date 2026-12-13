# 外部模块

应用已依赖 `antdv-next`，可直接按需导入。给应用添加其他依赖时，在仓库根目录运行 `pnpm --filter @vben/web-antdv-next add <包名>`。共享包用自身包名替换过滤条件，详见[依赖管理](../other/faq.md)。

## 按需使用组件

```vue
<script setup lang="ts">
import { Button } from 'antdv-next';
</script>

<template>
  <Button>text</Button>
</template>
```

**注意**

- 如果组件有依赖样式，则需要再引入样式文件

要让 [Vben Form](../../components/common-ui/vben-form.md) 通过字段配置使用新组件，还需要在[组件适配器](../../../../apps/web-antdv-next/src/adapter/component/index.ts) 中注册，并核对[表单适配器](../../../../apps/web-antdv-next/src/adapter/form.ts) 的双向绑定属性。
