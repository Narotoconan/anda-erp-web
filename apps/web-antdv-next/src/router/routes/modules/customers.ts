import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    name: 'Customers',
    path: '/customers',
    component: () => import('#/views/customers/index.vue'),
    meta: {
      authority: ['super_admin', 'admin', 'user'],
      icon: 'lucide:contact-round',
      title: '客户管理',
    },
  },
];

export default routes;
