<script setup>
import { ref, computed } from 'vue';
import { useTasksStore } from '../stores/tasks';
import { deadlineMeta } from '../utils/date';
import AppIcon from './AppIcon.vue';

const props = defineProps({ task: { type: Object, required: true } });
const emit = defineEmits(['edit']);
const tasks = useTasksStore();
const dragging = ref(false);
const meta = computed(() => deadlineMeta(props.task.deadline));
// Дедлайн показываем только у срочных задач; плановая дата несрочных скрыта.
const showDeadline = computed(() => !!props.task.deadline && props.task.urgency_id === 1);

function onDragStart(e) {
  e.dataTransfer.setData('text/plain', String(props.task.task_id));
  e.dataTransfer.effectAllowed = 'move';
  dragging.value = true;
}
</script>

<template>
  <article class="task" :class="{ dragging, overdue: showDeadline && meta.days < 0 }"
    draggable="true" tabindex="0"
    @dragstart="onDragStart" @dragend="dragging = false"
    @click="emit('edit', task)" @keydown.enter="emit('edit', task)">
    <span class="task-grip" aria-hidden="true"><AppIcon name="grip" :size="14" /></span>
    <div class="task-body">
      <p class="task-name">{{ task.task_name }}</p>
      <div class="task-meta">
        <span v-if="showDeadline" class="task-deadline" :class="`dl-${meta.tone}`">
          <span class="dl-dot"></span>{{ meta.label }}
        </span>
        <span v-if="task.is_daily" class="task-daily" title="Постоянная задача — возвращается каждый день">
          <AppIcon name="repeat" :size="11" /> ежедневно
        </span>
      </div>
    </div>
    <div class="task-actions">
      <button class="btn-icon sm" @click.stop="emit('edit', task)" title="Редактировать" aria-label="Редактировать">
        <AppIcon name="pencil" :size="14" />
      </button>
      <button class="btn-icon sm" :class="task.is_daily ? 'ok' : 'danger'"
        @click.stop="tasks.remove(task.task_id)"
        :title="task.is_daily ? 'Выполнить — вернётся завтра' : 'Удалить'"
        :aria-label="task.is_daily ? 'Выполнить' : 'Удалить'">
        <AppIcon :name="task.is_daily ? 'check' : 'trash'" :size="14" />
      </button>
    </div>
  </article>
</template>