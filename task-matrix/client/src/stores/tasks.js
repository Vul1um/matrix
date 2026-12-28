import { defineStore } from 'pinia';
import http, { apiError } from '../api/http';
import { useToastStore } from './toast';
import { quadrantOf, QUADRANTS } from '../utils/quadrants';
import { daysLeft, todayISO } from '../utils/date';

const collator = new Intl.Collator('ru', { sensitivity: 'base' });
const dl = (t) => t.deadline || '9999-12-31'; // задачи без дедлайна — в конец списка
const sorters = {
  'deadline-asc': (a, b) => dl(a).localeCompare(dl(b)) || b.task_id - a.task_id,
  'deadline-desc': (a, b) => dl(b).localeCompare(dl(a)) || b.task_id - a.task_id,
  'name-asc': (a, b) => collator.compare(a.task_name, b.task_name),
  'new-desc': (a, b) => b.task_id - a.task_id,
};

export const SORT_OPTIONS = [
  { value: 'deadline-asc', label: 'Сначала ближний дедлайн' },
  { value: 'deadline-desc', label: 'Сначала дальний дедлайн' },
  { value: 'name-asc', label: 'По названию А–Я' },
  { value: 'new-desc', label: 'Сначала новые' },
];

export const useTasksStore = defineStore('tasks', {
  state: () => ({
    items: [], loading: false, loaded: false,
    query: '', sort: 'deadline-asc', onlyOverdue: false,
  }),
  getters: {
    filtered(s) {
      const q = s.query.trim().toLowerCase();
      return s.items.filter((t) =>
        (!q || t.task_name.toLowerCase().includes(q)) &&
        (!s.onlyOverdue || daysLeft(t.deadline) < 0));
    },
    sorted() { return [...this.filtered].sort(sorters[this.sort] || sorters['deadline-asc']); },
    quadrants() {
      const map = { q1: [], q2: [], q3: [], q4: [] };
      for (const t of this.sorted) map[quadrantOf(t)].push(t);
      return map;
    },
    counts(s) {
      const c = { q1: 0, q2: 0, q3: 0, q4: 0 };
      for (const t of s.items) c[quadrantOf(t)]++;
      return c;
    },
    total: (s) => s.items.length,
    overdueCount: (s) => s.items.filter((t) => daysLeft(t.deadline) < 0).length,
    todayCount: (s) => s.items.filter((t) => daysLeft(t.deadline) === 0).length,
    hasFilters: (s) => !!s.query.trim() || s.onlyOverdue,
  },
  actions: {
    async fetch(silent = false) {
      if (!silent) this.loading = true;
      try {
        const { data } = await http.get('/tasks');
        this.items = data.tasks;
        this.loaded = true;
        const qUrgent = QUADRANTS.find((q) => q.importance_id === 1 && q.urgency_id === 1);
        for (const p of data.promoted || []) {
          useToastStore().info(
            `«${p.task_name}»: дедлайн близко — перенесена в «${qUrgent.title}»`,
            { duration: 7000 });
        }
      } catch (e) {
        if (!silent) useToastStore().error(apiError(e).message);
      } finally {
        if (!silent) this.loading = false;
      }
    },
    sync() { return this.fetch(true); }, // фоновая проверка раз в минуту
    async create(payload) {
      const { data } = await http.post('/tasks', payload);
      this.items.push(data.task);
      if (payload.urgency_id === 2 && data.task.urgency_id === 1) {
        useToastStore().info('Дедлайн уже близко — задача сразу стала срочной');
      }
      return data.task;
    },
    async update(id, payload) {
      const idx = this.items.findIndex((t) => t.task_id === id);
      if (idx === -1) return;
      const snapshot = { ...this.items[idx] };
      this.items[idx] = { ...snapshot, ...payload }; // оптимистично
      try {
        const { data } = await http.put(`/tasks/${id}`, payload);
        const i = this.items.findIndex((t) => t.task_id === id);
        if (i !== -1) this.items[i] = data.task;
        if (payload.urgency_id === 2 && data.task.urgency_id === 1) {
          useToastStore().info('Плановая дата близко — задача стала срочной');
        }
        return data.task;
      } catch (e) {
        const i = this.items.findIndex((t) => t.task_id === id);
        if (i !== -1) this.items[i] = snapshot; // откат
        useToastStore().error(apiError(e).message);
        throw e;
      }
    },
    async move(id, importance_id, urgency_id) {
      const t = this.items.find((t) => t.task_id === id);
      if (!t) return;
      if (t.importance_id === importance_id && t.urgency_id === urgency_id) return;
      let deadline = t.deadline;
      if (urgency_id === 2) deadline = null;        // несрочные — без дедлайна
      else if (!deadline) deadline = todayISO();    // срочным дедлайн необходим
      const q = QUADRANTS.find((q) => q.importance_id === importance_id && q.urgency_id === urgency_id);
      await this.update(id, {
        task_name: t.task_name, deadline, importance_id, urgency_id, is_daily: !!t.is_daily,
      });
      useToastStore().success(`Перенесено в «${q.title}»`);
    },
    async remove(id) {
      const idx = this.items.findIndex((t) => t.task_id === id);
      if (idx === -1) return;
      const snapshot = { ...this.items[idx] };
      this.items.splice(idx, 1); // оптимистично
      const toast = useToastStore();
      try {
        const { data } = await http.delete(`/tasks/${id}`);
        if (data.daily) {
          toast.push({
            type: 'success',
            message: `«${snapshot.task_name}» выполнена — вернётся завтра`,
            duration: 6000,
            action: {
              label: 'Вернуть',
              run: async () => {
                try {
                  const { data } = await http.post(`/tasks/${id}/restore`);
                  this.items.push(data.task);
                  toast.success('Задача возвращена');
                } catch (e) { toast.error(apiError(e).message); }
              },
            },
          });
        } else {
          toast.push({
            type: 'info',
            message: `«${snapshot.task_name}» удалена`,
            duration: 6000,
            action: {
              label: 'Вернуть',
              run: async () => {
                try {
                  const { data } = await http.post('/tasks', {
                    task_name: snapshot.task_name, deadline: snapshot.deadline,
                    importance_id: snapshot.importance_id, urgency_id: snapshot.urgency_id,
                    is_daily: !!snapshot.is_daily,
                  });
                  this.items.push(data.task);
                  toast.success('Задача возвращена');
                } catch (e) { toast.error(apiError(e).message); }
              },
            },
          });
        }
      } catch (e) {
        this.items.splice(Math.min(idx, this.items.length), 0, snapshot); // откат
        toast.error(apiError(e).message);
      }
    },
  },
});