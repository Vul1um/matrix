import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import router from './router';
import { setUnauthorizedHandler } from './api/http';
import { useAuthStore } from './stores/auth';
import { useToastStore } from './stores/toast';
import './style.css';
import './admin.css';

const app = createApp(App);
app.use(createPinia());
app.use(router);

setUnauthorizedHandler(() => {
  const auth = useAuthStore();
  if (!auth.token && !auth.user) return;
  auth.logout();
  useToastStore().info('Сессия истекла — войдите снова');
  if (router.currentRoute.value.name !== 'auth') router.push({ name: 'auth' });
});

app.mount('#app');