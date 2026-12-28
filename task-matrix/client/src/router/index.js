import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth';

const routes = [
  { path: '/', name: 'matrix', component: () => import('../views/MatrixView.vue'),
    meta: { auth: true, title: 'Матрица Эйзенхауэра' } },
  { path: '/auth', name: 'auth', component: () => import('../views/AuthView.vue'),
    meta: { guest: true, title: 'Вход' } },
  {
    path: '/admin',
    component: () => import('../views/AdminView.vue'),
    meta: { admin: true, title: 'Админ-панель' },
    children: [
      { path: '', name: 'admin-dashboard', component: () => import('../views/admin/AdminDashboard.vue'),
        meta: { title: 'Админ · Обзор' } },
      { path: 'users', name: 'admin-users', component: () => import('../views/admin/AdminUsers.vue'),
        meta: { title: 'Админ · Пользователи' } },
      { path: 'tasks', name: 'admin-tasks', component: () => import('../views/admin/AdminTasks.vue'),
        meta: { title: 'Админ · Задачи' } },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
];

const router = createRouter({ history: createWebHistory(), routes });

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  if (auth.token && !auth.user) {
    try { await auth.fetchMe(); } catch { auth.logout(); }
  }
  if (to.meta.admin) {
    if (!auth.isAuth) return { name: 'auth' };
    if (!auth.isAdmin) return { name: 'matrix' };
    return true;
  }
  if (to.meta.auth && !auth.isAuth) return { name: 'auth' };
  if (to.meta.guest && auth.isAuth) {
    return { name: auth.isAdmin ? 'admin-dashboard' : 'matrix' };
  }
  return true;
});

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · Матрица` : 'Матрица';
});

export default router;