<script setup>
import { ref } from 'vue';
import TaskCard from './TaskCard.vue';
import AppIcon from './AppIcon.vue';

const props = defineProps({
  quad: { type: Object, required: true },
  tasks: { type: Array, default: () => [] },
  loading: Boolean,
  hasFilters: Boolean,
});
const emit = defineEmits(['edit', 'quick-add', 'drop-task']);

// dragenter/dragleave срабатывают и на дочерних элементах — считаем глубину.
const depth = ref(0);
const over = ref(false);
function enter(e) { e.preventDefault(); depth.value++; over.value = true; }
function leave() { depth.value = Math.max(0, depth.value - 1); if (!depth.value) over.value = false; }
function drop(e) {
  e.preventDefault();
  depth.value = 0; over.value = false;
  const id = Number(e.dataTransfer.getData('text/plain'));
  if (id) emit('drop-task', id, props.quad);
}
</script>

<template>
  <section class="quad" :class="[`quad-${quad.key}`, { over }]"
    @dragover.prevent="e => e.dataTransfer.dropEffect = 'move'"
    @dragenter="enter" @dragleave="leave" @drop="drop">
    <header class="quad-head">
      <span class="quad-num">{{ quad.num }}</span>
      <span class="quad-icon"><AppIcon :name="quad.icon" :size="17" /></span>
      <div class="quad-titles">
        <h2 class="quad-title">{{ quad.title }}</h2>
        <p class="quad-strategy">{{ quad.strategy }}</p>
      </div>
      <span class="quad-count">{{ tasks.length }}</span>
    </header>

    <div class="quad-list">
      <template v-if="loading">
        <div v-for="i in 2" :key="i" class="skeleton"></div>
      </template>
      <template v-else>
        <TransitionGroup name="tasklist">
          <TaskCard v-for="t in tasks" :key="t.task_id" :task="t" @edit="emit('edit', $event)" />
        </TransitionGroup>
        <div v-if="!tasks.length" class="quad-empty">
          <AppIcon name="inbox" :size="20" />
          <span>{{ hasFilters ? 'Ничего не найдено по фильтрам' : 'Пусто. Перетащите задачу сюда или создайте новую' }}</span>
        </div>
      </template>
    </div>

    <button class="quad-add" @click="emit('quick-add', quad)">
      <AppIcon name="plus" :size="14" /> Добавить в «{{ quad.title }}»
    </button>
  </section>
</template>