<script setup>
import { onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useAdminStore } from '../stores/admin';
import { useToastStore } from '../stores/toast';
import AppIcon from '../components/AppIcon.vue';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const admin = useAdminStore();
const toast = useToastStore();

const NAV = [
  { name: 'admin-dashboard', label: 'Обзор', icon: 'chart' },
  { name: 'admin-users', label: 'Пользователи', icon: 'users' },
  { name: 'admin-tasks', label: 'Задачи', icon: 'inbox' },
];

onMounted(() => { admin.ensureStats(); admin.ensureUsers(); admin.ensureTasks(); });

function refresh() { admin.reloadAll(); }
function logout() {
  auth.logout();
  toast.info('Вы вышли из аккаунта');
  router.push({ name: 'auth' });
}
</script>

<template>
  <div class="admin-shell">
    <aside class="adm-side">
      <div class="brand adm-brand">
        <svg class="brand-mark" width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
          <rect x="1" y="1" width="13" height="13" rx="4" fill="var(--q1)" />
          <rect x="16" y="1" width="13" height="13" rx="4" fill="var(--q3)" />
          <rect x="1" y="16" width="13" height="13" rx="4" fill="var(--q2)" />
          <rect x="16" y="16" width="13" height="13" rx="4" fill="var(--paper)" />
        </svg>
        <div class="brand-text">
          <span class="brand-name">МАТРИЦА</span>
          <span class="brand-sub adm-sub"><AppIcon name="shield" :size="11" /> админ-панель</span>
        </div>
      </div>

      <nav class="adm-nav" aria-label="Разделы админ-панели">
        <RouterLink v-for="n in NAV" :key="n.name" :to="{ name: n.name }" class="adm-link"
          :active-class="n.name === 'admin-dashboard' ? '' : 'on'"
          :exact-active-class="n.name === 'admin-dashboard' ? 'on' : ''">
          <AppIcon :name="n.icon" :size="17" /> <span>{{ n.label }}</span>
          <b v-if="n.name === 'admin-users' && admin.usersLoaded">{{ admin.users.length }}</b>
          <b v-if="n.name === 'admin-tasks' && admin.tasksLoaded">{{ admin.tasks.length }}</b>
        </RouterLink>
      </nav>

      <div class="adm-foot">
        <div class="adm-user">
          <span class="avatar">{{ (auth.user?.login || '?')[0].toUpperCase() }}</span>
          <div class="adm-user-text">
            <b>{{ auth.user?.login }}</b>
            <span><AppIcon name="shield" :size="11" /> единственный админ</span>
          </div>
        </div>
        <div class="adm-foot-btns">
          <RouterLink :to="{ name: 'matrix' }" class="adm-ghost-btn" title="Открыть мою матрицу">
            <AppIcon name="matrix" :size="15" /> <span>Моя матрица</span>
          </RouterLink>
          <button class="btn-icon" @click="logout" title="Выйти" aria-label="Выйти">
            <AppIcon name="logout" :size="16" />
          </button>
        </div>
      </div>
    </aside>

    <div class="adm-main">
      <header class="adm-head">
        <h1>{{ route.meta.title?.replace('Админ · ', '') || 'Админ-панель' }}</h1>
        <button class="btn btn-ghost btn-sm" :disabled="admin.anyLoading" @click="refresh">
          <AppIcon name="refresh" :size="14" :class="{ spinning: admin.anyLoading }" /> Обновить
        </button>
      </header>

      <div class="adm-body">
        <RouterView v-slot="{ Component }">
          <Transition name="page" mode="out-in">
            <component :is="Component" />
          </Transition>
        </RouterView>
      </div>
    </div>
  </div>
</template>