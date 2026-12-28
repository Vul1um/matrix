import axios from 'axios';

export const TOKEN_KEY = 'tm_token';

const http = axios.create({ baseURL: '/api', timeout: 15000 });

http.interceptors.request.use((cfg) => {
  const t = localStorage.getItem(TOKEN_KEY);
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

let unauthorizedHandler = null;
export const setUnauthorizedHandler = (fn) => { unauthorizedHandler = fn; };

http.interceptors.response.use(
  (r) => r,
  (err) => {
    const status = err.response?.status;
    const url = err.config?.url || '';
    // 401 на login/register — это «неверный пароль», а не протухшая сессия.
    if (status === 401 && !url.startsWith('/auth/login') && !url.startsWith('/auth/register') && unauthorizedHandler) {
      unauthorizedHandler();
    }
    return Promise.reject(err);
  }
);

export function apiError(err) {
  const data = err.response?.data;
  const fieldErrors = {};
  if (Array.isArray(data?.errors)) {
    for (const e of data.errors) if (e.field && !fieldErrors[e.field]) fieldErrors[e.field] = e.message;
  }
  const fallback = err.code === 'ERR_NETWORK'
    ? 'Сервер недоступен. Проверьте, что backend запущен'
    : err.code === 'ECONNABORTED' ? 'Сервер не отвечает (таймаут)' : 'Что-то пошло не так';
  return { message: data?.message || fallback, fieldErrors, status: err.response?.status };
}

export default http;