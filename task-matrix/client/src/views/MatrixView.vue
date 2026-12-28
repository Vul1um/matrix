<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { storeToRefs } from 'pinia';
import { useTasksStore } from '../stores/tasks';
import { useToastStore } from '../stores/toast';
import { QUADRANTS } from '../utils/quadrants';
import { apiError } from '../api/http';
import AppHeader from '../components/AppHeader.vue';
import QuadrantCard from '../components/QuadrantCard.vue';
import TaskModal from '../components/TaskModal.vue';
import AppIcon from '../components/AppIcon.vue';

const tasks = useTasksStore();
const toast = useToastStore();
const { quadrants, loading, loaded, total, overdueCount, todayCount, counts, hasFilters } = storeToRefs(tasks);

// Визуальная сетка: строки — важность, столбцы — срочность.
const order = ['q1', 'q3', 'q2', 'q4'];
const orderedQuads = computed(() => order.map((k) => QUADRANTS.find((q) => q.key === k)));

const modalOpen = ref(false);
const editing = ref(null);
const preset = ref(null);
const saving = ref(false);

let syncTimer = null;
onMounted(() => {
  if (!tasks.loaded) tasks.fetch();
  // Раз в минуту сервер проверяет ежедневные задачи и автоперенос к дедлайну.
  syncTimer = setInterval(() => tasks.sync(), 60000);
});
onBeforeUnmount(() => clearInterval(syncTimer));

function openCreate(q = null) { editing.value = null; preset.value = q; modalOpen.value = true; }
function openEdit(t) { editing.value = t; preset.value = null; modalOpen.value = true; }

async function save(payload) {
  saving.value = true;
  try {
    if (editing.value) {
      await tasks.update(editing.value.task_id, payload);
      toast.success('Задача обновлена');
    } else {
      const t = await tasks.create(payload);
      const q = QUADRANTS.find((q) => q.importance_id === t.importance_id && q.urgency_id === t.urgency_id);
      toast.success(`Создано в «${q.title}»`);
    }
    modalOpen.value = false;
  } catch (e) {
    toast.error(apiError(e).message);
  } finally {
    saving.value = false;
  }
}

async function onDrop(id, quad) {
  try { await tasks.move(id, quad.importance_id, quad.urgency_id); } catch { /* тост уже показан */ }
}

const share = (k) => (total.value ? Math.round((counts.value[k] / total.value) * 100) : 0);
</script>

<template>
  <div class="page">
    <AppHeader @new-task="openCreate()" />

    <main class="matrix-wrap">
      <div class="stats">
        <div class="stats-chips">
          <span class="stat"><AppIcon name="inbox" :size="15" /> Всего <b>{{ total }}</b></span>
          <span class="stat stat-danger" :class="{ zero: !overdueCount }">
            <AppIcon name="clock" :size="15" /> Просрочено <b>{{ overdueCount }}</b>
          </span>
          <span class="stat stat-warn"><AppIcon name="bolt" :size="15" /> Сегодня <b>{{ todayCount }}</b></span>
        </div>
        <div v-if="total" class="pulse" title="Распределение задач по квадрантам">
          <span v-for="q in QUADRANTS" :key="q.key" class="pulse-seg" :class="`quad-${q.key}`"
            :style="{ width: share(q.key) + '%' }" :title="`${q.title}: ${counts[q.key]}`"></span>
        </div>
      </div>

      <p class="auto-hint">
        <AppIcon name="bolt" :size="13" />
        За день до плановой даты задача из «Несрочно, но важно» автоматически переходит в «Срочно и важно».
      </p>

      <div v-if="loaded && !total" class="first-run">
        <div>
          <h2>Матрица пуста</h2>
          <p>Создайте первую задачу — и она сразу займёт свой квадрант. Перетаскивайте карточки между квадрантами, а переключатель «ежедневная» вернёт задачу завтра.</p>
        </div>
        <button class="btn btn-primary" @click="openCreate()">
          <AppIcon name="plus" :size="16" /> Создать первую задачу
        </button>
      </div>

      <div class="matrix">
        <div class="axis axis-top axis-col-a"><AppIcon name="bolt" :size="14" /> Срочные</div>
        <div class="axis axis-top axis-col-b"><AppIcon name="clock" :size="14" /> Несрочные</div>
        <div class="axis axis-side axis-row-a"><AppIcon name="star" :size="14" /> Важные</div>
        <div class="axis axis-side axis-row-b">Неважные</div>

        <QuadrantCard v-for="q in orderedQuads" :key="q.key" :quad="q" :tasks="quadrants[q.key]"
          :loading="loading && !loaded" :has-filters="hasFilters" :style="{ gridArea: q.key }"
          @edit="openEdit" @quick-add="openCreate" @drop-task="onDrop" />
      </div>
    </main>

    <TaskModal :open="modalOpen" :task="editing" :preset="preset" :saving="saving"
      @close="modalOpen = false" @save="save" />
  </div>
</template>