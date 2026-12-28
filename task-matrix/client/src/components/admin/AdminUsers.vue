<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import { useAdminStore, USER_SORT_OPTIONS } from '../../stores/admin';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';
import { apiError } from '../../api/http';
import { formatDate } from '../../utils/date';
import AppIcon from '../../components/AppIcon.vue';
import AdminUserModal from '../../components/admin/AdminUserModal.vue';
import AdminUserDrawer from '../../components/admin/AdminUserDrawer.vue';

const admin = useAdminStore();
const auth = useAuthStore();
const toast = useToastStore();
const router = useRouter();
const { filteredUsers, usersLoading, usersLoaded, usersQuery, usersSort } = storeToRefs(admin);

const modalOpen = ref(false);
const editing = ref(null);
const saving = ref(false);
const modalFieldErrors = ref({});
const drawerUser = ref(null);

onMounted(() => { admin.ensureUsers(); admin.ensureTasks(); });

function openCreate() { editing.value = null; modalFieldErrors.value = {}; modalOpen.value = true; }
function openEdit(u) { editing.value = u; modalFieldErrors.value = {}; modalOpen.value = true; }

async function save(payload) {
  saving.value = true;
  modalFieldErrors.value = {};
  try {
    if (editing.value) {
      const row = await admin.updateUser(editing.value.user_id, payload);
      if (auth.user && editing.value.user_id === auth.user.user_id) {
        auth.user = { ...auth.user, login: row.login };
      }
      toast.success('Пользователь обновлён');
    } else {
      await admin.createUser(payload);
      toast.success(`Пользователь «${payload.login}» создан`);
    }
    modalOpen.value = false;
  } catch (e) {
    const { message, fieldErrors } = apiError(e);
    if (Object.keys(fieldErrors).length) modalFieldErrors.value = fieldErrors;
    else toast.error(message);
  } finally {
    saving.value = false;
  }
}

function remove(u) { drawerUser.value = null; admin.deleteUser(u.user_id); }
function gotoTasks(u) {
  drawerUser.value = null;
  admin.resetTaskFilters();
  admin.tasksUser = u.user_id;
  router.push({ name: 'admin-tasks' });
}
</script>

<template>
  <section class="adm-section">
    <div class="adm-toolbar">
      <label class="search adm-search">
        <AppIcon name="search" :size="16" />
        <input v-model="usersQuery" type="text" placeholder="Поиск по логину…" autocomplete="off" />
        <button v-if="usersQuery" class="search-clear" @click="usersQuery = ''" aria-label="Очистить">
          <AppIcon name="x" :size="13" />
        </button>
      </label>
      <label class="sort adm-sort">
        <select v-model="usersSort" aria-label="Сортировка пользователей">
          <option v-for="o in USER_SORT_OPTIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
      </label>
      <button class="btn btn-primary" @click="openCreate">
        <AppIcon name="plus" :size="16" /> <span>Новый пользователь</span>
      </button>
    </div>

    <div class="adm-table-wrap">
      <table class="adm-table">
        <thead>
          <tr>
            <th>Пользователь</th>
            <th class="col-role">Роль</th>
            <th class="col-date">Регистрация</th>
            <th class="col-num">Задачи</th>
            <th class="col-act">Действия</th>
          </tr>
        </thead>
        <tbody>
          <template v-if="usersLoading && !usersLoaded">
            <tr v-for="i in 4" :key="i"><td colspan="5"><div class="skeleton row-skeleton"></div></td></tr>
          </template>
          <template v-else>
            <tr v-for="u in filteredUsers" :key="u.user_id" class="row-click" tabindex="0"
              @click="drawerUser = u" @keydown.enter="drawerUser = u">
              <td>
                <span class="cell-user">
                  <span class="avatar sm">{{ u.login[0].toUpperCase() }}</span>
                  <b>{{ u.login }}</b>
                  <span v-if="auth.user && u.user_id === auth.user.user_id" class="you-chip">вы</span>
                </span>
              </td>
              <td class="col-role">
                <span v-if="u.role_name === 'admin'" class="role-chip admin"><AppIcon name="shield" :size="11" /> админ</span>
                <span v-else class="role-chip user">пользователь</span>
              </td>
              <td class="col-date mono">{{ formatDate(u.created_at) }}</td>
              <td class="col-num">
                <b class="mono">{{ u.tasks_total }}</b>
                <span v-if="u.tasks_daily" class="num-sub"><AppIcon name="repeat" :size="10" /> {{ u.tasks_daily }}</span>
              </td>
              <td class="col-act">
                <span class="row-actions">
                  <button class="btn-icon sm" @click.stop="openEdit(u)" title="Редактировать" aria-label="Редактировать">
                    <AppIcon name="pencil" :size="14" />
                  </button>
                  <button class="btn-icon sm danger" :disabled="u.role_name === 'admin'"
                    @click.stop="remove(u)"
                    :title="u.role_name === 'admin' ? 'Администратора удалить нельзя' : 'Удалить'"
                    aria-label="Удалить">
                    <AppIcon name="trash" :size="14" />
                  </button>
                </span>
              </td>
            </tr>
            <tr v-if="!filteredUsers.length">
              <td colspan="5" class="table-empty">
                {{ usersQuery ? 'Никого не найдено по запросу' : 'Пользователей пока нет' }}
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>

    <AdminUserModal :open="modalOpen" :user="editing" :saving="saving" :field-errors="modalFieldErrors"
      @close="modalOpen = false" @save="save" />
    <AdminUserDrawer :user="drawerUser" @close="drawerUser = null" @goto-tasks="gotoTasks" @delete="remove" />
  </section>
</template>