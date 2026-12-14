import type { RouteRecordRaw } from 'vue-router';

import { $t } from '#/locales';

const routes: RouteRecordRaw[] = [
  {
    name: 'Users',
    path: '/users',
    component: () => import('#/views/users/index.vue'),
    meta: {
      authority: ['super_admin', 'admin'],
      icon: 'lucide:users',
      title: $t('users.title'),
    },
  },
];

export default routes;
