import { defineStore } from 'pinia';

let seq = 0;

export const useToastStore = defineStore('toast', {
  state: () => ({ items: [] }),
  actions: {
    push({ type = 'info', message, action = null, duration = 4500 }) {
      const id = ++seq;
      const item = { id, type, message, action, duration, _t: null };
      this.items.push(item);
      if (this.items.length > 4) this.remove(this.items[0].id);
      item._t = setTimeout(() => this.remove(id), duration);
      return id;
    },
    success(message, opts = {}) { return this.push({ type: 'success', message, ...opts }); },
    error(message, opts = {}) { return this.push({ type: 'error', message, duration: 6000, ...opts }); },
    info(message, opts = {}) { return this.push({ type: 'info', message, ...opts }); },
    remove(id) {
      const i = this.items.findIndex((t) => t.id === id);
      if (i !== -1) { clearTimeout(this.items[i]._t); this.items.splice(i, 1); }
    },
    async runAction(id) {
      const t = this.items.find((t) => t.id === id);
      if (!t) return;
      this.remove(id);
      try { await t.action?.run(); } catch (e) { console.error(e); }
    },
  },
});