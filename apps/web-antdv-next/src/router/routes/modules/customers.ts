import type { RouteRecordRaw } from 'vue-router';

import { $t } from '#/locales';

const routes: RouteRecordRaw[] = [
  {
    name: 'Customers',
    path: '/customers',
    component: () => import('#/views/customers/index.vue'),
    meta: {
      authority: ['super_admin', 'admin', 'user'],
      icon: 'lucide:contact-round',
      title: $t('customers.title'),
    },
  },
];

export default routes;
