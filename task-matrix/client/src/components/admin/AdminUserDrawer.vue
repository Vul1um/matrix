<script setup>
import { computed, watch, onBeforeUnmount } from 'vue';
import { useAdminStore } from '../../stores/admin';
import { QUADRANTS } from '../../utils/quadrants';
import { formatDate, deadlineMeta } from '../../utils/date';
import AppIcon from '../AppIcon.vue';

const props = defineProps({ user: { type: Object, default: null } });
const emit = defineEmits(['close', 'goto-tasks', 'delete']);
const admin = useAdminStore();

const tasks = computed(() => props.user ? admin.userTasks(props.user.user_id) : []);
const quadOf = (t) => QUADRANTS.find((q) => q.importance_id === t.importance_id && q.urgency_id === t.urgency_id);
const meta = (t) => deadlineMeta(t.deadline);

function close() { emit('close'); }
function onEsc(e) { if (e.key === 'Escape') close(); }

watch(() => props.user, (u) => {
  if (u) {
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onEsc);
  } else {
    document.body.style.overflow = '';
    window.removeEventListener('keydown', onEsc);
  }
});
onBeforeUnmount(() => {
  document.body.style.overflow = '';
  window.removeEventListener('keydown', onEsc);
});
</script>

<template>
  <Teleport to="body">
    <Transition name="drawer">
      <div v-if="user" class="drawer-overlay" @mousedown.self="close">
        <aside class="drawer" role="dialog" aria-modal="true" :aria-label="`Пользователь ${user.login}`">
          <header class="drawer-head">
            <span class="avatar lg">{{ user.login[0].toUpperCase() }}</span>
            <div class="drawer-title">
              <h3>{{ user.login }}</h3>
              <span v-if="user.role_name === 'admin'" class="role-chip admin"><AppIcon name="shield" :size="11" /> администратор</span>
              <span v-else class="role-chip user">пользователь</span>
            </div>
            <button class="btn-icon" @click="close" aria-label="Закрыть"><AppIcon name="x" :size="16" /></button>
          </header>

          <div class="drawer-meta">
            <span><AppIcon name="calendar" :size="14" /> с {{ formatDate(user.created_at) }}</span>
            <span><AppIcon name="inbox" :size="14" /> задач: {{ user.tasks_total }}</span>
            <span><AppIcon name="repeat" :size="14" /> ежедневных: {{ user.tasks_daily }}</span>
          </div>

          <div class="drawer-list">
            <p class="drawer-caption">Задачи пользователя</p>
            <div v-if="!tasks.length" class="panel-empty">Задач нет</div>
            <div v-for="t in tasks" :key="t.task_id" class="drawer-task" :class="`quad-${quadOf(t).key}`">
              <span class="dtk-dot" :title="quadOf(t).title"></span>
              <div class="dtk-body">
                <p>{{ t.task_name }}</p>
                <span v-if="t.deadline && t.urgency_id === 1" class="dtk-meta" :class="`dl-${meta(t).tone}`">{{ meta(t).label }}</span>
                <span v-if="t.is_daily" class="dtk-meta daily">
                  <AppIcon name="repeat" :size="10" /> ежедневно<template v-if="t.done_today"> · выполнена сегодня</template>
                </span>
              </div>
            </div>
          </div>

          <footer class="drawer-foot">
            <button class="btn btn-ghost" @click="emit('goto-tasks', user)">
              <AppIcon name="inbox" :size="15" /> Все задачи
            </button>
            <button v-if="user.role_name !== 'admin'" class="btn btn-danger" @click="emit('delete', user)">
              <AppIcon name="trash" :size="15" /> Удалить
            </button>
            <p v-else class="hint" style="margin:0">Администратора удалить нельзя — он в системе один.</p>
          </footer>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>