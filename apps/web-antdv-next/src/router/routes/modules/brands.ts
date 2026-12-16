import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    name: 'Brands',
    path: '/brands',
    component: () => import('#/views/brands/index.vue'),
    meta: {
      authority: ['super_admin', 'admin', 'user'],
      icon: 'lucide:tags',
      title: '品牌管理',
    },
  },
];

export default routes;
