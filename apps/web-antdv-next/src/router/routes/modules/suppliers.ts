import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    name: 'Suppliers',
    path: '/suppliers',
    component: () => import('#/views/suppliers/index.vue'),
    meta: {
      authority: ['super_admin', 'admin', 'user'],
      icon: 'lucide:truck',
      title: '供应商管理',
    },
  },
];

export default routes;
