<script setup>
import { computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAdminStore } from '../../stores/admin';
import { QUADRANTS } from '../../utils/quadrants';
import { formatDate, toISO } from '../../utils/date';
import AppIcon from '../../components/AppIcon.vue';

const admin = useAdminStore();
const router = useRouter();

onMounted(() => { admin.ensureStats(); admin.ensureUsers(); });

const cards = computed(() => {
  const s = admin.stats;
  if (!s) return [];
  return [
    { label: 'Пользователи', value: s.users, icon: 'users', tone: 'q3' },
    { label: 'Задачи всего', value: s.tasks, icon: 'inbox', tone: 'q4' },
    { label: 'Ежедневные', value: s.daily, icon: 'repeat', tone: 'q3', sub: `выполнено сегодня: ${s.dailyDone}` },
    { label: 'Просрочено', value: s.overdue, icon: 'clock', tone: 'q1', sub: `дедлайн сегодня: ${s.today}` },
  ];
});

const quadRows = computed(() => {
  const s = admin.stats;
  if (!s) return [];
  const total = s.quadrants.reduce((a, q) => a + q.c, 0) || 1;
  return QUADRANTS.map((q) => {
    const found = s.quadrants.find((x) => x.importance_id === q.importance_id && x.urgency_id === q.urgency_id);
    const c = found ? found.c : 0;
    return { ...q, count: c, pct: Math.round((c / total) * 100) };
  });
});

const regBars = computed(() => {
  const s = admin.stats;
  if (!s) return [];
  const map = new Map(s.registrations.map((r) => [r.d, r.c]));
  const days = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const iso = toISO(d);
    days.push({ iso, count: map.get(iso) || 0, today: i === 0 });
  }
  const max = Math.max(1, ...days.map((d) => d.count));
  return days.map((d) => ({ ...d, h: Math.max(4, Math.round((d.count / max) * 100)) }));
});
const regTotal = computed(() => regBars.value.reduce((a, b) => a + b.count, 0));

function openUser(u) {
  admin.usersQuery = u.login;
  router.push({ name: 'admin-users' });
}
</script>

<template>
  <section class="adm-dash">
    <div v-if="admin.statsError" class="banner-error">
      <AppIcon name="alert" :size="16" /> {{ admin.statsError }}
      <button class="btn btn-ghost btn-sm" style="margin-left:auto" @click="admin.loadStats()">Повторить</button>
    </div>

    <div class="stat-grid">
      <template v-if="admin.stats">
        <article v-for="c in cards" :key="c.label" class="stat-card" :class="`quad-${c.tone}`">
          <span class="sc-icon"><AppIcon :name="c.icon" :size="18" /></span>
          <div class="sc-text">
            <b class="sc-value">{{ c.value }}</b>
            <span class="sc-label">{{ c.label }}</span>
            <span v-if="c.sub" class="sc-sub">{{ c.sub }}</span>
          </div>
        </article>
      </template>
      <template v-else>
        <div v-for="i in 4" :key="i" class="skeleton stat-skeleton"></div>
      </template>
    </div>

    <div class="dash-cols" v-if="admin.stats">
      <article class="panel">
        <header class="panel-head">
          <AppIcon name="matrix" :size="16" />
          <h2>Задачи по квадрантам</h2>
          <span class="panel-note">без выполненных сегодня</span>
        </header>
        <div class="quad-bars">
          <div v-for="q in quadRows" :key="q.key" class="qb-row" :class="`quad-${q.key}`">
            <span class="qb-title"><AppIcon :name="q.icon" :size="14" /> {{ q.num }} · {{ q.title }}</span>
            <div class="qb-track"><span class="qb-fill" :style="{ width: q.pct + '%' }"></span></div>
            <span class="qb-num">{{ q.count }} <em>{{ q.pct }}%</em></span>
          </div>
        </div>
      </article>

      <article class="panel">
        <header class="panel-head">
          <AppIcon name="chart" :size="16" />
          <h2>Регистрации · 14 дней</h2>
          <span class="panel-note">всего: {{ regTotal }}</span>
        </header>
        <div class="reg-chart" role="img" :aria-label="`Регистрации за 14 дней: ${regTotal}`">
          <div v-for="b in regBars" :key="b.iso" class="reg-col" :class="{ today: b.today }"
            :title="`${formatDate(b.iso)} — ${b.count}`">
            <span class="reg-bar" :style="{ height: b.h + '%' }"><i v-if="b.count">{{ b.count }}</i></span>
          </div>
        </div>
        <div class="reg-axis">
          <span>{{ formatDate(regBars[0].iso) }}</span>
          <span>сегодня</span>
        </div>
      </article>
    </div>

    <article class="panel" v-if="admin.stats">
      <header class="panel-head">
        <AppIcon name="users" :size="16" />
        <h2>Новые пользователи</h2>
        <RouterLink class="panel-link" :to="{ name: 'admin-users' }">все →</RouterLink>
      </header>
      <div v-if="!admin.stats.recent.length" class="panel-empty">Пока никого нет</div>
      <button v-for="u in admin.stats.recent" :key="u.user_id" class="recent-row" @click="openUser(u)">
        <span class="avatar sm">{{ u.login[0].toUpperCase() }}</span>
        <span class="rr-login">{{ u.login }}
          <span v-if="u.role_name === 'admin'" class="role-chip admin"><AppIcon name="shield" :size="11" /> админ</span>
        </span>
        <span class="rr-date">{{ formatDate(u.created_at) }}</span>
        <span class="rr-tasks"><AppIcon name="inbox" :size="13" /> {{ u.tasks_total }}</span>
      </button>
    </article>
  </section>
</template>