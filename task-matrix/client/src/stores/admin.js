import { defineStore } from 'pinia';
import http, { apiError } from '../api/http';
import { useToastStore } from './toast';
import { quadrantOf, QUADRANTS } from '../utils/quadrants';
import { daysLeft } from '../utils/date';

const collator = new Intl.Collator('ru', { sensitivity: 'base' });
const dl = (t) => t.deadline || '9999-12-31';

const userSorters = {
  new: (a, b) => b.created_at.localeCompare(a.created_at) || b.user_id - a.user_id,
  old: (a, b) => a.created_at.localeCompare(b.created_at) || a.user_id - b.user_id,
  login: (a, b) => collator.compare(a.login, b.login),
  tasks: (a, b) => b.tasks_total - a.tasks_total || collator.compare(a.login, b.login),
};
const taskSorters = {
  'deadline-asc': (a, b) => dl(a).localeCompare(dl(b)) || b.task_id - a.task_id,
  'deadline-desc': (a, b) => dl(b).localeCompare(dl(a)) || b.task_id - a.task_id,
  'name-asc': (a, b) => collator.compare(a.task_name, b.task_name),
  'new-desc': (a, b) => b.task_id - a.task_id,
};

export const USER_SORT_OPTIONS = [
  { value: 'new', label: 'Сначала новые' },
  { value: 'old', label: 'Сначала старые' },
  { value: 'login', label: 'По логину А–Я' },
  { value: 'tasks', label: 'По числу задач' },
];
export const TASK_SORT_OPTIONS = [
  { value: 'deadline-asc', label: 'Сначала ближний дедлайн' },
  { value: 'deadline-desc', label: 'Сначала дальний дедлайн' },
  { value: 'name-asc', label: 'По названию А–Я' },
  { value: 'new-desc', label: 'Сначала новые' },
];

export const useAdminStore = defineStore('admin', {
  state: () => ({
    stats: null, statsLoading: false, statsLoaded: false, statsError: '',
    users: [], usersLoading: false, usersLoaded: false,
    usersQuery: '', usersSort: 'new',
    tasks: [], tasksLoading: false, tasksLoaded: false,
    tasksQuery: '', tasksUser: '', tasksQuad: '', tasksSort: 'deadline-asc', hideDone: false,
    selection: [],
  }),
  getters: {
    anyLoading: (s) => s.statsLoading || s.usersLoading || s.tasksLoading,
    filteredUsers(s) {
      const q = s.usersQuery.trim().toLowerCase();
      const rows = s.users.filter((u) => !q || u.login.toLowerCase().includes(q));
      return [...rows].sort(userSorters[s.usersSort] || userSorters.new);
    },
    filteredTasks(s) {
      const q = s.tasksQuery.trim().toLowerCase();
      const quad = QUADRANTS.find((x) => x.key === s.tasksQuad);
      const rows = s.tasks.filter((t) =>
        (!q || t.task_name.toLowerCase().includes(q) || t.owner_login.toLowerCase().includes(q)) &&
        (s.tasksUser === '' || t.owner_id === s.tasksUser) &&
        (!quad || (t.importance_id === quad.importance_id && t.urgency_id === quad.urgency_id)) &&
        (!s.hideDone || !t.done_today));
      return [...rows].sort(taskSorters[s.tasksSort] || taskSorters['deadline-asc']);
    },
    selectedCount: (s) => s.selection.length,
    allSelected() {
      const ids = this.filteredTasks.map((t) => t.task_id);
      return ids.length > 0 && ids.every((id) => this.selection.includes(id));
    },
    someSelected() { return this.selection.length > 0 && !this.allSelected; },
    hasTaskFilters: (s) =>
      !!s.tasksQuery.trim() || s.tasksUser !== '' || s.tasksQuad !== '' || s.hideDone,
    userTasks: (s) => (userId) => s.tasks.filter((t) => t.owner_id === userId),
  },
  actions: {
    async loadStats(silent = false) {
      if (!silent) this.statsLoading = true;
      this.statsError = '';
      try {
        const { data } = await http.get('/admin/stats');
        this.stats = data;
        this.statsLoaded = true;
      } catch (e) {
        this.statsError = apiError(e).message;
        if (!silent) useToastStore().error(this.statsError);
      } finally { this.statsLoading = false; }
    },
    async loadUsers(silent = false) {
      if (!silent) this.usersLoading = true;
      try {
        const { data } = await http.get('/admin/users');
        this.users = data.users;
        this.usersLoaded = true;
      } catch (e) { if (!silent) useToastStore().error(apiError(e).message); }
      finally { this.usersLoading = false; }
    },
    async loadTasks(silent = false) {
      if (!silent) this.tasksLoading = true;
      try {
        const { data } = await http.get('/admin/tasks');
        this.tasks = data.tasks;
        this.tasksLoaded = true;
        const alive = new Set(this.tasks.map((t) => t.task_id));
        this.selection = this.selection.filter((id) => alive.has(id));
      } catch (e) { if (!silent) useToastStore().error(apiError(e).message); }
      finally { this.tasksLoading = false; }
    },
    ensureStats() { if (!this.statsLoaded && !this.statsLoading) this.loadStats(); },
    ensureUsers() { if (!this.usersLoaded && !this.usersLoading) this.loadUsers(); },
    ensureTasks() { if (!this.tasksLoaded && !this.tasksLoading) this.loadTasks(); },
    reloadAll() { return Promise.all([this.loadStats(), this.loadUsers(), this.loadTasks()]); },

    async createUser(payload) {
      const { data } = await http.post('/admin/users', payload);
      this.users.unshift(data.user);
      this.loadStats(true);
      return data.user;
    },
    async updateUser(id, payload) {
      const idx = this.users.findIndex((u) => u.user_id === id);
      if (idx === -1) return;
      const snapshot = { ...this.users[idx] };
      this.users[idx] = { ...snapshot, login: payload.login }; // оптимистично
      try {
        const { data } = await http.put(`/admin/users/${id}`, payload);
        const i = this.users.findIndex((u) => u.user_id === id);
        if (i !== -1) this.users[i] = data.user;
        return data.user;
      } catch (e) {
        const i = this.users.findIndex((u) => u.user_id === id);
        if (i !== -1) this.users[i] = snapshot;
        throw e;
      }
    },
    async deleteUser(id) {
      const idx = this.users.findIndex((u) => u.user_id === id);
      if (idx === -1) return;
      const snapshot = { ...this.users[idx] };
      this.users.splice(idx, 1); // оптимистично
      const toast = useToastStore();
      try {
        const { data } = await http.delete(`/admin/users/${id}`);
        this.loadStats(true);
        this.loadTasks(true);
        toast.push({
          type: 'info',
          message: `«${snapshot.login}» удалён${data.tasksCount ? ` вместе с задачами (${data.tasksCount})` : ''}`,
          duration: 6000,
          action: {
            label: 'Вернуть',
            run: async () => {
              try {
                await http.post('/admin/users/restore', { undoToken: data.undoToken });
                await Promise.all([this.loadUsers(true), this.loadTasks(true), this.loadStats(true)]);
                toast.success('Пользователь восстановлен');
              } catch (e) { toast.error(apiError(e).message); }
            },
          },
        });
      } catch (e) {
        this.users.splice(Math.min(idx, this.users.length), 0, snapshot);
        toast.error(apiError(e).message);
      }
    },

    async updateTask(id, payload) {
      const idx = this.tasks.findIndex((t) => t.task_id === id);
      if (idx === -1) return;
      const snapshot = { ...this.tasks[idx] };
      this.tasks[idx] = { ...snapshot, ...payload }; // оптимистично
      try {
        const { data } = await http.put(`/admin/tasks/${id}`, payload);
        const i = this.tasks.findIndex((t) => t.task_id === id);
        if (i !== -1) this.tasks[i] = data.task;
        this.loadStats(true);
        return data.task;
      } catch (e) {
        const i = this.tasks.findIndex((t) => t.task_id === id);
        if (i !== -1) this.tasks[i] = snapshot;
        throw e;
      }
    },
    async deleteTasks(ids) {
      const set = new Set(ids);
      const snapshot = this.tasks.filter((t) => set.has(t.task_id));
      if (!snapshot.length) return;
      this.tasks = this.tasks.filter((t) => !set.has(t.task_id)); // оптимистично
      this.selection = this.selection.filter((id) => !set.has(id));
      const toast = useToastStore();
      try {
        const { data } = await http.post('/admin/tasks/bulk-delete', { ids });
        this.loadStats(true);
        toast.push({
          type: 'info',
          message: ids.length === 1 ? `«${snapshot[0].task_name}» удалена` : `Удалено задач: ${ids.length}`,
          duration: 6000,
          action: {
            label: 'Вернуть',
            run: async () => {
              try {
                const { data: r } = await http.post('/admin/tasks/restore', { tasks: data.deleted });
                await Promise.all([this.loadTasks(true), this.loadStats(true)]);
                toast.success(r.restored ? 'Задачи восстановлены' : 'Владельцы удалены — возвращать нечего');
              } catch (e) { toast.error(apiError(e).message); }
            },
          },
        });
      } catch (e) {
        this.tasks.push(...snapshot);
        toast.error(apiError(e).message);
      }
    },
    toggleSelect(id) {
      const i = this.selection.indexOf(id);
      if (i === -1) this.selection.push(id); else this.selection.splice(i, 1);
    },
    toggleSelectAll() {
      const ids = this.filteredTasks.map((t) => t.task_id);
      if (this.allSelected) this.selection = this.selection.filter((id) => !ids.includes(id));
      else this.selection = [...new Set([...this.selection, ...ids])];
    },
    clearSelection() { this.selection = []; },
    resetTaskFilters() {
      this.tasksQuery = ''; this.tasksUser = ''; this.tasksQuad = ''; this.hideDone = false;
    },
  },
});