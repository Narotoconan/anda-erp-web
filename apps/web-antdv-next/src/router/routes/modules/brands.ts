import type { RouteRecordRaw } from 'vue-router';

import { $t } from '#/locales';

const routes: RouteRecordRaw[] = [
  {
    name: 'Brands',
    path: '/brands',
    component: () => import('#/views/brands/index.vue'),
    meta: {
      authority: ['super_admin', 'admin', 'user'],
      icon: 'lucide:tags',
      title: $t('brands.title'),
    },
  },
];

export default routes;
