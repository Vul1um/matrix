<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue';
import { storeToRefs } from 'pinia';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useTasksStore, SORT_OPTIONS } from '../stores/tasks';
import { useToastStore } from '../stores/toast';
import AppIcon from './AppIcon.vue';

const emit = defineEmits(['new-task']);
const auth = useAuthStore();
const tasks = useTasksStore();
const toast = useToastStore();
const router = useRouter();
const { query, sort, onlyOverdue, overdueCount } = storeToRefs(tasks);
const searchEl = ref(null);

function onKey(e) {
  if (e.key === '/' && !e.target.closest('input,textarea,select,[contenteditable]')) {
    e.preventDefault();
    searchEl.value?.focus();
  }
}
onMounted(() => window.addEventListener('keydown', onKey));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));

function logout() {
  auth.logout();
  toast.info('Вы вышли из аккаунта');
  router.push({ name: 'auth' });
}
</script>

<template>
  <header class="topbar">
    <div class="brand">
      <svg class="brand-mark" width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
        <rect x="1" y="1" width="13" height="13" rx="4" fill="var(--q1)" />
        <rect x="16" y="1" width="13" height="13" rx="4" fill="var(--q3)" />
        <rect x="1" y="16" width="13" height="13" rx="4" fill="var(--q2)" />
        <rect x="16" y="16" width="13" height="13" rx="4" fill="var(--ink)" />
      </svg>
      <div class="brand-text">
        <span class="brand-name">МАТРИЦА</span>
        <span class="brand-sub">менеджер задач</span>
      </div>
    </div>

    <div class="topbar-tools">
      <label class="search">
        <AppIcon name="search" :size="16" />
        <input ref="searchEl" v-model="query" type="text" placeholder="Поиск задач…" autocomplete="off" />
        <button v-if="query" class="search-clear" @click="query = ''" aria-label="Очистить поиск">
          <AppIcon name="x" :size="13" />
        </button>
        <kbd v-else>/</kbd>
      </label>
      <label class="sort">
        <select v-model="sort" aria-label="Сортировка">
          <option v-for="o in SORT_OPTIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
      </label>
      <button class="chip-overdue" :class="{ active: onlyOverdue }" @click="onlyOverdue = !onlyOverdue"
        :title="onlyOverdue ? 'Показать все задачи' : 'Показать только просроченные'">
        <AppIcon name="clock" :size="14" /> Просрочено <b>{{ overdueCount }}</b>
      </button>
    </div>

    <div class="topbar-right">
      <RouterLink v-if="auth.isAdmin" :to="{ name: 'admin-dashboard' }" class="btn-admin" title="Админ-панель">
        <AppIcon name="shield" :size="15" /> <span>Админ</span>
      </RouterLink>
      <button class="btn btn-primary" title="Новая задача" @click="emit('new-task')">
        <AppIcon name="plus" :size="16" /> <span>Новая задача</span>
      </button>
      <div class="userchip">
        <span class="avatar">{{ (auth.user?.login || '?')[0].toUpperCase() }}</span>
        <span class="userchip-login">{{ auth.user?.login }}</span>
        <button class="btn-icon" @click="logout" title="Выйти" aria-label="Выйти">
          <AppIcon name="logout" :size="16" />
        </button>
      </div>
    </div>
  </header>
</template>