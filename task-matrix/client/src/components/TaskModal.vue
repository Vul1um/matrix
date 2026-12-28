<script setup>
import { ref, reactive, computed, watch, nextTick, onBeforeUnmount } from 'vue';
import AppIcon from './AppIcon.vue';
import { rules } from '../utils/validate';
import { todayISO } from '../utils/date';
import { QUADRANTS } from '../utils/quadrants';

const props = defineProps({
  open: Boolean,
  task: { type: Object, default: null },
  preset: { type: Object, default: null },
  saving: Boolean,
});
const emit = defineEmits(['close', 'save']);

const form = reactive({ task_name: '', deadline: '', importance_id: 1, urgency_id: 2, is_daily: false });
const errors = reactive({ task_name: '', deadline: '' });
const touched = reactive({ task_name: false, deadline: false });
const nameEl = ref(null);

const target = computed(() =>
  QUADRANTS.find((q) => q.importance_id === form.importance_id && q.urgency_id === form.urgency_id));

// Дата нужна только срочным и (опционально) важным несрочным.
const showDate = computed(() => form.urgency_id === 1 || form.importance_id === 1);
const dateRequired = computed(() => form.urgency_id === 1);

function validateField(f) {
  errors[f] = f === 'task_name'
    ? rules.taskName(form.task_name)
    : rules.deadline(form.deadline, dateRequired.value);
}
function onInput(f) { if (touched[f]) validateField(f); }
function onBlur(f) { touched[f] = true; validateField(f); }
function close() { if (!props.saving) emit('close'); }
function onEsc(e) { if (e.key === 'Escape') close(); }

function setImportance(v) {
  form.importance_id = v;
  if (v === 2 && form.urgency_id === 2) { form.deadline = ''; errors.deadline = ''; }
  if (touched.deadline) validateField('deadline');
}
function setUrgency(v) {
  if (form.urgency_id === v) return;
  form.urgency_id = v;
  if (v === 2) { form.deadline = ''; errors.deadline = ''; touched.deadline = false; }
  else if (!form.deadline) form.deadline = todayISO();
  if (touched.deadline) validateField('deadline');
}

watch(() => props.open, (open) => {
  if (open) {
    const imp = props.task?.importance_id ?? props.preset?.importance_id ?? 1;
    const urg = props.task?.urgency_id ?? props.preset?.urgency_id ?? 2;
    form.task_name = props.task?.task_name ?? '';
    form.importance_id = imp;
    form.urgency_id = urg;
    form.deadline = props.task?.deadline ?? (urg === 1 ? todayISO() : '');
    form.is_daily = props.task ? !!props.task.is_daily : false;
    errors.task_name = ''; errors.deadline = '';
    touched.task_name = false; touched.deadline = false;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onEsc);
    nextTick(() => nameEl.value?.focus());
  } else {
    document.body.style.overflow = '';
    window.removeEventListener('keydown', onEsc);
  }
});

onBeforeUnmount(() => {
  document.body.style.overflow = '';
  window.removeEventListener('keydown', onEsc);
});

function submit() {
  touched.task_name = true; touched.deadline = true;
  validateField('task_name'); validateField('deadline');
  if (errors.task_name || errors.deadline) return;
  const deadline = form.urgency_id === 1
    ? form.deadline
    : (form.importance_id === 1 ? (form.deadline || null) : null);
  emit('save', {
    task_name: form.task_name.trim(),
    deadline,
    importance_id: form.importance_id,
    urgency_id: form.urgency_id,
    is_daily: form.is_daily,
  });
}
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div v-if="open" class="modal-overlay" @mousedown.self="close">
        <div class="modal" role="dialog" aria-modal="true"
          :aria-label="task ? 'Редактирование задачи' : 'Новая задача'">
          <header class="modal-head">
            <h3>{{ task ? 'Редактировать задачу' : 'Новая задача' }}</h3>
            <button class="btn-icon" @click="close" aria-label="Закрыть"><AppIcon name="x" :size="16" /></button>
          </header>

          <form class="modal-body" @submit.prevent="submit" novalidate>
            <div class="field">
              <div class="field-label">
                <label for="t-name">Название</label>
                <span class="counter" :class="{ hot: form.task_name.length > 90 }">{{ form.task_name.length }}/100</span>
              </div>
              <input id="t-name" ref="nameEl" v-model="form.task_name" maxlength="100" type="text"
                placeholder="Например: делать зарядку"
                :class="{ invalid: touched.task_name && errors.task_name }"
                @input="onInput('task_name')" @blur="onBlur('task_name')" />
              <p v-if="touched.task_name && errors.task_name" class="field-error">{{ errors.task_name }}</p>
            </div>

            <div class="seg-row">
              <div class="field">
                <div class="field-label"><span>Важность</span></div>
                <div class="segmented">
                  <button type="button" :class="{ on: form.importance_id === 1 }" @click="setImportance(1)">
                    <AppIcon name="star" :size="14" /> Важная
                  </button>
                  <button type="button" :class="{ on: form.importance_id === 2 }" @click="setImportance(2)">Неважная</button>
                </div>
              </div>
              <div class="field">
                <div class="field-label"><span>Срочность</span></div>
                <div class="segmented">
                  <button type="button" :class="{ on: form.urgency_id === 1 }" @click="setUrgency(1)">
                    <AppIcon name="bolt" :size="14" /> Срочная
                  </button>
                  <button type="button" :class="{ on: form.urgency_id === 2 }" @click="setUrgency(2)">Несрочная</button>
                </div>
              </div>
            </div>

            <div class="field" v-if="showDate">
              <div class="field-label">
                <label for="t-deadline">{{ dateRequired ? 'Дедлайн' : 'Плановая дата (необязательно)' }}</label>
              </div>
              <input id="t-deadline" v-model="form.deadline" type="date"
                :class="{ invalid: touched.deadline && errors.deadline }"
                @input="onInput('deadline')" @blur="onBlur('deadline')" />
              <p v-if="touched.deadline && errors.deadline" class="field-error">{{ errors.deadline }}</p>
              <p v-else-if="!dateRequired" class="hint">
                Не показывается в списке. За день до этой даты задача автоматически перейдёт в «Срочно и важно».
              </p>
            </div>

            <button type="button" class="daily-toggle" :class="{ on: form.is_daily }"
              role="switch" :aria-checked="form.is_daily" @click="form.is_daily = !form.is_daily">
              <span class="dt-icon"><AppIcon name="repeat" :size="16" /></span>
              <span class="dt-text">
                <b>Сделать задачу постоянной (ежедневной)</b>
                <span>Выполненная задача будет снова появляться в списке каждый день</span>
              </span>
              <span class="switch"><span class="knob"></span></span>
            </button>

            <div class="quad-preview" :class="`quad-${target.key}`">
              <span class="qp-icon"><AppIcon :name="target.icon" :size="16" /></span>
              <div>
                <b>{{ target.num }}. {{ target.title }}</b>
                <span>{{ target.strategy }}</span>
              </div>
            </div>

            <footer class="modal-foot">
              <button type="button" class="btn btn-ghost" @click="close">Отмена</button>
              <button type="submit" class="btn btn-primary" :disabled="saving">
                <span v-if="saving" class="spinner"></span>
                <AppIcon v-else :name="task ? 'check' : 'plus'" :size="16" />
                {{ task ? 'Сохранить' : 'Создать задачу' }}
              </button>
            </footer>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>