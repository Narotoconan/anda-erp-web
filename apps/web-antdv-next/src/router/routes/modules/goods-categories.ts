import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    name: 'GoodsCategories',
    path: '/goods-categories',
    component: () => import('#/views/goods-categories/index.vue'),
    meta: {
      authority: ['super_admin', 'admin', 'user'],
      icon: 'lucide:folder-tree',
      title: '货物类目管理',
    },
  },
];

export default routes;
