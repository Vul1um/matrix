<script setup>
import { ref, reactive, computed } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useToastStore } from '../stores/toast';
import { apiError } from '../api/http';
import { rules } from '../utils/validate';
import AppIcon from '../components/AppIcon.vue';

const router = useRouter();
const auth = useAuthStore();
const toast = useToastStore();

const mode = ref('login');
const form = reactive({ login: '', password: '', confirm: '' });
const errors = reactive({ login: '', password: '', confirm: '' });
const touched = reactive({ login: false, password: false, confirm: false });
const showPass = ref(false);
const loading = ref(false);
const serverError = ref('');
const isRegister = computed(() => mode.value === 'register');

function validateField(f) {
  if (f === 'confirm') {
    errors.confirm = isRegister.value
      ? (form.confirm ? (form.confirm === form.password ? '' : 'Пароли не совпадают') : 'Повторите пароль')
      : '';
    return;
  }
  if (f === 'password' && !isRegister.value) {
    errors.password = form.password ? '' : 'Введите пароль';
    return;
  }
  errors[f] = rules[f](form[f]);
}
function onBlur(f) { touched[f] = true; validateField(f); }
function onInput(f) {
  serverError.value = '';
  if (touched[f]) validateField(f);
  if (f === 'password' && touched.confirm) validateField('confirm');
}
function switchMode(m) {
  mode.value = m;
  serverError.value = '';
  errors.login = errors.password = errors.confirm = '';
  touched.login = touched.password = touched.confirm = false;
}

async function submit() {
  serverError.value = '';
  touched.login = true; touched.password = true;
  validateField('login'); validateField('password');
  if (isRegister.value) { touched.confirm = true; validateField('confirm'); }
  if (errors.login || errors.password || (isRegister.value && errors.confirm)) return;

  loading.value = true;
  try {
    const payload = { login: form.login.trim(), password: form.password };
    const user = isRegister.value ? await auth.register(payload) : await auth.login(payload);
    toast.success(isRegister.value
      ? `Аккаунт создан. Добро пожаловать, ${user.login}!`
      : `С возвращением, ${user.login}!`);
    router.push({ name: user.role_name === 'admin' ? 'admin-dashboard' : 'matrix' });
  } catch (e) {
    const { message, fieldErrors } = apiError(e);
    serverError.value = message;
    for (const [f, msg] of Object.entries(fieldErrors)) { errors[f] = msg; touched[f] = true; }
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="auth">
    <section class="auth-hero">
      <div class="brand">
        <svg class="brand-mark" width="34" height="34" viewBox="0 0 30 30" aria-hidden="true">
          <rect x="1" y="1" width="13" height="13" rx="4" fill="var(--q1)" />
          <rect x="16" y="1" width="13" height="13" rx="4" fill="var(--q3)" />
          <rect x="1" y="16" width="13" height="13" rx="4" fill="var(--q2)" />
          <rect x="16" y="16" width="13" height="13" rx="4" fill="var(--ink)" />
        </svg>
        <div class="brand-text">
          <span class="brand-name" style="color: var(--ink)">МАТРИЦА</span>
          <span class="brand-sub" style="color: var(--muted)">менеджер задач</span>
        </div>
      </div>

      <h1>Разложите хаос<br /><em>по четырём квадрантам</em></h1>
      <p class="auth-lead">
        Матрица Эйзенхауэра сортирует задачи по важности и срочности — вы всегда видите,
        что делать сейчас, что запланировать, что делегировать и что отпустить.
      </p>

      <div class="demo-matrix" aria-hidden="true">
        <div class="demo-tile quad-q1">
          <span class="dt-label"><AppIcon name="flame" :size="12" /> 1 · Срочно и важно</span>
          <span class="dt-chip" style="animation-delay:.2s">Отчёт · сегодня</span>
          <span class="dt-chip" style="animation-delay:1.4s">Письмо клиенту · завтра</span>
        </div>
        <div class="demo-tile quad-q3">
          <span class="dt-label"><AppIcon name="calendar" :size="12" /> 3 · Несрочно, но важно</span>
          <span class="dt-chip" style="animation-delay:.8s">Курс по Vue · через 2 недели</span>
          <span class="dt-chip" style="animation-delay:2s">Записаться к врачу</span>
        </div>
        <div class="demo-tile quad-q2">
          <span class="dt-label"><AppIcon name="send" :size="12" /> 2 · Срочно, но неважно</span>
          <span class="dt-chip" style="animation-delay:1.1s">Делать зарядку · ежедневно</span>
        </div>
        <div class="demo-tile quad-q4">
          <span class="dt-label"><AppIcon name="archive" :size="12" /> 4 · Несрочно и неважно</span>
          <span class="dt-chip" style="animation-delay:.5s">Папка «Загрузки»</span>
        </div>
      </div>

      <blockquote>
        «Что важно — редко срочно, что срочно — редко важно.»
        <cite>— принцип Дуайта Эйзенхауэра</cite>
      </blockquote>
    </section>

    <section class="auth-panel">
      <div class="auth-card">
        <div class="tabs">
          <button :class="{ on: mode === 'login' }" @click="switchMode('login')">Вход</button>
          <button :class="{ on: mode === 'register' }" @click="switchMode('register')">Регистрация</button>
        </div>

        <h2>{{ isRegister ? 'Создать аккаунт' : 'С возвращением' }}</h2>
        <p class="auth-sub">{{ isRegister ? 'Пара полей — и матрица ваша, со стартовыми задачами' : 'Войдите, чтобы продолжить работу с матрицей' }}</p>

        <div v-if="serverError" class="banner-error">
          <AppIcon name="alert" :size="16" /> {{ serverError }}
        </div>

        <form @submit.prevent="submit" novalidate>
          <div class="field">
            <div class="field-label"><label for="a-login">Логин</label></div>
            <input id="a-login" v-model="form.login" type="text" maxlength="50" autocomplete="username"
              placeholder="например, alex_92" :class="{ invalid: touched.login && errors.login }"
              @input="onInput('login')" @blur="onBlur('login')" />
            <p v-if="touched.login && errors.login" class="field-error">{{ errors.login }}</p>
          </div>

          <div class="field">
            <div class="field-label"><label for="a-pass">Пароль</label></div>
            <div class="pass-wrap">
              <input id="a-pass" v-model="form.password" :type="showPass ? 'text' : 'password'" maxlength="72"
                :autocomplete="isRegister ? 'new-password' : 'current-password'" placeholder="••••••••"
                :class="{ invalid: touched.password && errors.password }"
                @input="onInput('password')" @blur="onBlur('password')" />
              <button type="button" class="btn-icon pass-eye" @click="showPass = !showPass"
                :aria-label="showPass ? 'Скрыть пароль' : 'Показать пароль'">
                <AppIcon :name="showPass ? 'eye-off' : 'eye'" :size="16" />
              </button>
            </div>
            <p v-if="touched.password && errors.password" class="field-error">{{ errors.password }}</p>
            <p v-else-if="isRegister" class="hint">8–72 символа, минимум одна буква и одна цифра</p>
          </div>

          <div v-if="isRegister" class="field">
            <div class="field-label"><label for="a-confirm">Повторите пароль</label></div>
            <input id="a-confirm" v-model="form.confirm" :type="showPass ? 'text' : 'password'" maxlength="72"
              autocomplete="new-password" placeholder="••••••••"
              :class="{ invalid: touched.confirm && errors.confirm }"
              @input="onInput('confirm')" @blur="onBlur('confirm')" />
            <p v-if="touched.confirm && errors.confirm" class="field-error">{{ errors.confirm }}</p>
          </div>

          <button type="submit" class="btn btn-primary btn-block" :disabled="loading">
            <span v-if="loading" class="spinner"></span>
            <AppIcon v-else :name="isRegister ? 'plus' : 'logout'" :size="16" />
            {{ isRegister ? 'Создать аккаунт' : 'Войти' }}
          </button>
        </form>
      </div>
    </section>
  </div>
</template>