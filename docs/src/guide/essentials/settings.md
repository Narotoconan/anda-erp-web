# 配置

## 环境变量配置

项目的环境变量配置位于应用目录下的 `.env`、`.env.development`、`.env.production`。

规则与 [Vite Env Variables and Modes](https://vitejs.dev/guide/env-and-mode.html) 一致。格式如下：

```bash
.env                # 在所有的环境中被载入
.env.local          # 在所有的环境中被载入，但会被 git 忽略
.env.[mode]         # 只在指定的模式中被载入
.env.[mode].local   # 只在指定的模式中被载入，但会被 git 忽略
```

**提示**

- 只有以 `VITE_` 开头的变量会被嵌入到客户端侧的包中，你可以在项目代码中这样访问它们：

  ```ts
  console.log(import.meta.env.VITE_PORT);
  ```

- 以 `VITE_GLOB_*` 开头的的变量，在打包的时候，会被加入 `_app-config-{version}-{hash}.js`配置文件当中.

## 环境配置说明

| 配置文件 | 当前应用设置 |
| --- | --- |
| [.env](../../../../apps/web-antdv-next/.env) | 标题 Anda ERP，缓存命名空间 `anda-erp` |
| [.env.development](../../../../apps/web-antdv-next/.env.development) | 端口 5999，接口前缀 `/api`，关闭 Nitro Mock 和 DevTools |
| [.env.production](../../../../apps/web-antdv-next/.env.production) | 同源 `/api`、Hash 路由，生成 dist.zip |

## 生产环境动态配置

当在大仓根目录下，执行 `pnpm build`构建项目之后，会自动在对应的应用下生成 `dist/_app-config-{version}-{hash}.js`文件并插入 `index.html`。

`_app-config-{version}-{hash}.js` 是一个动态配置文件，可以在项目构建之后，根据不同的环境动态修改配置。内容如下：

```ts
window._VBEN_ADMIN_PRO_APP_CONF_ = {
  VITE_GLOB_API_URL: '/api',
};
Object.freeze(window._VBEN_ADMIN_PRO_APP_CONF_);
Object.defineProperty(window, '_VBEN_ADMIN_PRO_APP_CONF_', {
  configurable: false,
  writable: false,
});
```

### 作用

`_app-config-{version}-{hash}.js` 用于项目在打包后，需要动态修改配置的需求，如接口地址。不用重新进行打包，可在打包后修改 /`dist/_app-config-{version}-{hash}.js` 内的变量，刷新即可更新代码内的局部变量。这里使用`js`文件，是为了确保配置文件加载顺序保持在前面。

### 使用

想要获取 `_app-config-{version}-{hash}.js` 内的变量，需要使用`@vben/hooks`提供的 `useAppConfig`方法。

```ts
const { apiURL } = useAppConfig(import.meta.env, import.meta.env.PROD);
```

### 新增

新增一个可动态修改的配置项，只需要按照如下步骤即可：

- 首先在 `.env` 或者对应的开发环境配置文件内，新增需要可动态配置的变量，需要以 `VITE_GLOB_*` 开头的变量，如：

  ```bash
  VITE_GLOB_OTHER_API_URL=/other-api
  ```

- 在 `packages/types/global.d.ts`,新增对应的类型定义，如：

  ```ts
  export interface VbenAdminProAppConfigRaw {
    VITE_GLOB_API_URL: string;
    VITE_GLOB_OTHER_API_URL: string;
  }

  export interface ApplicationConfig {
    apiURL: string;
    otherApiURL: string;
  }
  ```

- 在 `packages/effects/hooks/src/use-app-config.ts` 中，新增对应的配置项，如：

  ```ts
  export function useAppConfig(
    env: Record<string, any>,
    isProduction: boolean,
  ): ApplicationConfig {
    // 生产环境下，直接使用 window._VBEN_ADMIN_PRO_APP_CONF_ 全局变量
    const config = isProduction
      ? window._VBEN_ADMIN_PRO_APP_CONF_
      : (env as VbenAdminProAppConfigRaw);

    const { VITE_GLOB_API_URL, VITE_GLOB_OTHER_API_URL } = config;

    return {
      apiURL: VITE_GLOB_API_URL,
      otherApiURL: VITE_GLOB_OTHER_API_URL,
    };
  }
  ```

到这里，就可以在项目内使用 `useAppConfig`方法获取到新增的配置项了。

```ts
const { otherApiURL } = useAppConfig(import.meta.env, import.meta.env.PROD);
```

**注意**

`useAppConfig`方法只能在应用内使用，不要耦合到包内部去使用。这里传入 `import.meta.env`和`import.meta.env.PROD`是为了避免这种情况，一个纯粹的包，应避免使用特定构建工具的变量。

## 偏好设置

项目提供了非常丰富的偏好设置，用于动态配置项目的各种功能：

![](../../public/guide/preferences.png)

如果你找不到文档说明，可以尝试自己配置好以后，点击`复制偏好设置`，覆盖项目默认即可。配置文件位于应用目录下的`preferences.ts`，在这里，你可以覆盖框架默认的配置，实现自定义配置。

```ts
import { useAppConfig } from '@vben/hooks';
import { defineOverridesPreferences } from '@vben/preferences';

/**
 * @description 项目配置文件
 * 只需要覆盖项目中的一部分配置，不需要的配置不用覆盖，会自动使用默认配置
 * 修改应用默认值后刷新页面，未调整的字段保留用户偏好。
 */
export const overridesPreferences = defineOverridesPreferences({
  // overrides
});
```

### 扩展项目级偏好

除了覆盖框架内置偏好外，还可以为每个应用追加一组“业务偏好”。配置后，偏好设置抽屉会新增一个独立标签页，并且这组数据会跟随当前应用的 `namespace` 一起存储，适合放租户模式、业务标题、默认分页条数等项目字段。

#### 1. 在应用的 `src/preferences.ts` 中定义扩展

```ts
import {
  defineOverridesPreferences,
  definePreferencesExtension,
} from '@vben/preferences';

interface ProjectPreferencesExtension {
  defaultTableSize: number;
  enableFormFullscreen: boolean;
  reportTitle: string;
  tenantMode: 'multi' | 'single';
}

export const overridesPreferences = defineOverridesPreferences({
  app: {
    name: import.meta.env.VITE_APP_TITLE,
  },
});

export const preferencesExtension =
  definePreferencesExtension<ProjectPreferencesExtension>({
    tabLabel: 'preferences.antd.tabLabel',
    title: 'preferences.antd.title',
    fields: [
      {
        component: 'switch',
        defaultValue: true,
        key: 'enableFormFullscreen',
        label: 'preferences.antd.fields.enableFormFullscreen.label',
        tip: 'preferences.antd.fields.enableFormFullscreen.tip',
      },
      {
        component: 'select',
        defaultValue: 'single',
        key: 'tenantMode',
        label: 'preferences.antd.fields.tenantMode.label',
        options: [
          {
            label: 'preferences.antd.fields.tenantMode.options.single.label',
            value: 'single',
          },
          {
            label: 'preferences.antd.fields.tenantMode.options.multi.label',
            value: 'multi',
          },
        ],
      },
      {
        component: 'number',
        componentProps: {
          max: 200,
          min: 10,
          step: 10,
        },
        defaultValue: 20,
        key: 'defaultTableSize',
        label: 'preferences.antd.fields.defaultTableSize.label',
      },
      {
        component: 'input',
        defaultValue: '',
        key: 'reportTitle',
        label: 'preferences.antd.fields.reportTitle.label',
        placeholder: 'preferences.antd.fields.reportTitle.placeholder',
      },
    ],
  });
```

- `tabLabel` 是标签名称，`title` 是该标签页标题；如果不传 `title`，会回退使用 `tabLabel`。
- `fields` 目前支持 `input`、`number`、`select`、`switch` 四种组件。
- `label`、`placeholder`、`tip`、`options[].label` 可以直接写 i18n key，偏好设置面板会自动调用 `$t` 渲染。

#### 2. 初始化偏好设置时传入 `extension`

```ts
import { initPreferences } from '@vben/preferences';

import { overridesPreferences, preferencesExtension } from './preferences';

await initPreferences({
  namespace,
  overrides: overridesPreferences,
  extension: preferencesExtension,
});
```

这里的 `namespace` 会同时隔离框架偏好和扩展偏好。因此同一浏览器中即使运行多个子项目，它们的业务偏好也不会互相污染。

#### 3. 在业务页面中读取或更新扩展偏好

```ts
import {
  getCustomPreferences,
  updateCustomPreferences,
  usePreferences,
} from '@vben/preferences';

interface ProjectPreferencesExtension {
  defaultTableSize: number;
  enableFormFullscreen: boolean;
  reportTitle: string;
  tenantMode: 'multi' | 'single';
}

const projectPreferences = getCustomPreferences<ProjectPreferencesExtension>();

const { customPreferences, preferencesExtension } = usePreferences();

updateCustomPreferences<ProjectPreferencesExtension>({
  defaultTableSize: 50,
  tenantMode: 'multi',
});
```

- `getCustomPreferences` 返回当前应用扩展偏好的响应式对象，适合直接在页面中读取。
- `usePreferences` 中的 `customPreferences` 和 `preferencesExtension` 适合在组合式逻辑里统一使用。
- 调用 `resetPreferences()` 时，扩展偏好也会一起重置到默认值。

#### 4. 数字字段会自动校验 `min` / `max` / `step`

为 `number` 字段设置 `componentProps.min`、`componentProps.max`、`componentProps.step` 后，运行时保存也会遵守同样的规则。例如下面的配置：

```ts
{
  component: 'number',
  componentProps: {
    min: 10,
    max: 200,
    step: 10,
  },
  defaultValue: 20,
  key: 'defaultTableSize',
  label: 'preferences.antd.fields.defaultTableSize.label',
}
```

此时只有 `10 ~ 200` 且按 `10` 递增的值会被保存；像 `15`、`205`，或者旧缓存里不满足约束的值，都会被自动忽略。

### 框架默认配置

参阅[框架默认配置](../../../../packages/@core/preferences/src/config.ts)和[应用覆盖项](../../../../apps/web-antdv-next/src/preferences.ts)。

**注意**

- `overridesPreferences`方法只需要覆盖项目中的一部分配置，不需要的配置不用覆盖，会自动使用默认配置。
- 任何配置项都可以覆盖，只需要在`overridesPreferences`方法内覆盖即可，不要修改默认配置文件。
- 应用启动时首次同步覆盖项，此后仅同步已改变的默认值。刷新页面即可生效，未调整的字段保留用户偏好。
