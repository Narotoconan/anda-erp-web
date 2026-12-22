import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    name: 'Goods',
    path: '/goods',
    component: () => import('#/views/goods/index.vue'),
    meta: {
      authority: ['super_admin', 'admin', 'user'],
      icon: 'lucide:package',
      title: '货物管理',
    },
  },
];

export default routes;
