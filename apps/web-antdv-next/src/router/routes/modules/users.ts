import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    name: 'Users',
    path: '/users',
    component: () => import('#/views/users/index.vue'),
    meta: {
      authority: ['super_admin', 'admin'],
      icon: 'lucide:users',
      title: '用户管理',
    },
  },
];

export default routes;
