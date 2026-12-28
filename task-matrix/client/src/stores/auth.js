import { defineStore } from 'pinia';
import http, { TOKEN_KEY } from '../api/http';
import { useTasksStore } from './tasks';
import { useAdminStore } from './admin';

export const useAuthStore = defineStore('auth', {
  state: () => ({ token: localStorage.getItem(TOKEN_KEY) || '', user: null }),
  getters: {
    isAuth: (s) => !!s.token,
    isAdmin: (s) => s.user?.role_name === 'admin',
  },
  actions: {
    setSession({ token, user }) {
      this.token = token;
      this.user = user;
      localStorage.setItem(TOKEN_KEY, token);
    },
    async login(payload) {
      const { data } = await http.post('/auth/login', payload);
      this.setSession(data);
      return data.user;
    },
    async register(payload) {
      const { data } = await http.post('/auth/register', payload);
      this.setSession(data);
      return data.user;
    },
    async fetchMe() {
      if (!this.token) return null;
      const { data } = await http.get('/auth/me');
      this.user = data.user;
      return this.user;
    },
    logout() {
      this.token = '';
      this.user = null;
      localStorage.removeItem(TOKEN_KEY);
      useTasksStore().$reset();
      useAdminStore().$reset();
    },
  },
});