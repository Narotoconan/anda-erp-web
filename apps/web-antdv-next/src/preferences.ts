import { defineOverridesPreferences } from '@vben/preferences';

/**
 * @description 项目配置文件
 * 只需要覆盖项目中的一部分配置，不需要的配置不用覆盖，会自动使用默认配置
 * 修改应用默认值后刷新页面，未调整的字段保留用户偏好。
 */
export const overridesPreferences = defineOverridesPreferences({
  app: {
    contentCompactWidth: 1600,
    name: import.meta.env.VITE_APP_TITLE,
  },
  breadcrumb: { showHome: true },
  copyright: { enable: false },
  logo: { source: `${import.meta.env.BASE_URL}logo.svg` },
  shortcutKeys: { enable: false },
  sidebar: { width: 240 },
  theme: {
    builtinType: 'rose',
    colorPrimary: 'hsl(0 75% 42%)',
    mode: 'light',
  },
  transition: { name: 'fade-up' },
  widget: {
    globalSearchButtonPosition: 'none',
    languageToggleButtonPosition: 'none',
    notification: false,
    notificationButtonPosition: 'none',
    timezoneButtonPosition: 'none',
    order: [
      'preferences',
      'themeToggle',
      'fullscreen',
      'refresh',
      'lockScreenBtn',
      'logoutBtn',
      'globalSearch',
      'timezone',
      'notification',
      'languageToggle',
    ],
  },
});
