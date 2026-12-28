<script setup>
import { ref, reactive, watch, nextTick, onBeforeUnmount } from 'vue';
import AppIcon from '../AppIcon.vue';
import { rules } from '../../utils/validate';

const props = defineProps({
  open: Boolean,
  user: { type: Object, default: null },
  saving: Boolean,
  fieldErrors: { type: Object, default: () => ({}) },
});
const emit = defineEmits(['close', 'save']);

const form = reactive({ login: '', password: '' });
const errors = reactive({ login: '', password: '' });
const touched = reactive({ login: false, password: false });
const showPass = ref(false);
const loginEl = ref(null);

function validateField(f) {
  if (f === 'login') { errors.login = rules.login(form.login); return; }
  // При редактировании пустой пароль = не менять
  errors.password = !props.user && !form.password ? 'Введите пароль'
    : form.password ? rules.password(form.password) : '';
}
function onInput(f) { if (touched[f]) validateField(f); }
function onBlur(f) { touched[f] = true; validateField(f); }
function close() { if (!props.saving) emit('close'); }
function onEsc(e) { if (e.key === 'Escape') close(); }

watch(() => props.open, (open) => {
  if (open) {
    form.login = props.user?.login ?? '';
    form.password = '';
    errors.login = ''; errors.password = '';
    touched.login = false; touched.password = false;
    showPass.value = false;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onEsc);
    nextTick(() => loginEl.value?.focus());
  } else {
    document.body.style.overflow = '';
    window.removeEventListener('keydown', onEsc);
  }
});
watch(() => props.fieldErrors, (fe) => {
  for (const [f, msg] of Object.entries(fe || {})) {
    if (f in errors) { errors[f] = msg; touched[f] = true; }
  }
}, { deep: true });

onBeforeUnmount(() => {
  document.body.style.overflow = '';
  window.removeEventListener('keydown', onEsc);
});

function submit() {
  touched.login = true; touched.password = true;
  validateField('login'); validateField('password');
  if (errors.login || errors.password) return;
  const payload = { login: form.login.trim() };
  if (form.password) payload.password = form.password;
  emit('save', payload);
}
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div v-if="open" class="modal-overlay" @mousedown.self="close">
        <div class="modal" role="dialog" aria-modal="true"
          :aria-label="user ? 'Редактирование пользователя' : 'Новый пользователь'">
          <header class="modal-head">
            <h3>{{ user ? 'Редактировать пользователя' : 'Новый пользователь' }}</h3>
            <button class="btn-icon" @click="close" aria-label="Закрыть"><AppIcon name="x" :size="16" /></button>
          </header>

          <form @submit.prevent="submit" novalidate>
            <div class="field">
              <div class="field-label"><label for="u-login">Логин</label></div>
              <input id="u-login" ref="loginEl" v-model="form.login" type="text" maxlength="50"
                autocomplete="off" placeholder="например, maria_k"
                :class="{ invalid: touched.login && errors.login }"
                @input="onInput('login')" @blur="onBlur('login')" />
              <p v-if="touched.login && errors.login" class="field-error">{{ errors.login }}</p>
            </div>

            <div class="field">
              <div class="field-label">
                <label for="u-pass">{{ user ? 'Новый пароль' : 'Пароль' }}</label>
                <span v-if="user" class="counter"><AppIcon name="key" :size="12" /></span>
              </div>
              <div class="pass-wrap">
                <input id="u-pass" v-model="form.password" :type="showPass ? 'text' : 'password'" maxlength="72"
                  autocomplete="new-password"
                  :placeholder="user ? 'Оставьте пустым, чтобы не менять' : '••••••••'"
                  :class="{ invalid: touched.password && errors.password }"
                  @input="onInput('password')" @blur="onBlur('password')" />
                <button type="button" class="btn-icon pass-eye" @click="showPass = !showPass"
                  :aria-label="showPass ? 'Скрыть пароль' : 'Показать пароль'">
                  <AppIcon :name="showPass ? 'eye-off' : 'eye'" :size="16" />
                </button>
              </div>
              <p v-if="touched.password && errors.password" class="field-error">{{ errors.password }}</p>
              <p v-else class="hint">8–72 символа, минимум одна буква и одна цифра. Роль — всегда «пользователь»: админ в системе один.</p>
            </div>

            <footer class="modal-foot">
              <button type="button" class="btn btn-ghost" @click="close">Отмена</button>
              <button type="submit" class="btn btn-primary" :disabled="saving">
                <span v-if="saving" class="spinner"></span>
                <AppIcon v-else :name="user ? 'check' : 'plus'" :size="16" />
                {{ user ? 'Сохранить' : 'Создать' }}
              </button>
            </footer>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>