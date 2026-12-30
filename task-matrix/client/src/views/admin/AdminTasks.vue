<script setup>
import { ref, onMounted } from 'vue';
import { storeToRefs } from 'pinia';
import { useAdminStore, TASK_SORT_OPTIONS } from '../../stores/admin';
import { useToastStore } from '../../stores/toast';
import { apiError } from '../../api/http';
import { QUADRANTS } from '../../utils/quadrants';
import { formatDate, deadlineMeta } from '../../utils/date';
import AppIcon from '../../components/AppIcon.vue';
import TaskModal from '../../components/TaskModal.vue';

const admin = useAdminStore();
const toast = useToastStore();
const {
  filteredTasks, tasksLoading, tasksLoaded, users,
  tasksQuery, tasksUser, tasksQuad, tasksSort, hideDone,
  selection, selectedCount, allSelected, someSelected, hasTaskFilters,
} = storeToRefs(admin);

const modalOpen = ref(false);
const editing = ref(null);
const saving = ref(false);

onMounted(() => { admin.ensureTasks(); admin.ensureUsers(); });

const quadOf = (t) => QUADRANTS.find((q) => q.importance_id === t.importance_id && q.urgency_id === t.urgency_id);
const meta = (t) => deadlineMeta(t.deadline);
const isOverdue = (t) => t.deadline && t.urgency_id === 1 && !t.done_today && meta(t).days < 0;

function openEdit(t) { editing.value = t; modalOpen.value = true; }
async function save(payload) {
  saving.value = true;
  try {
    await admin.updateTask(editing.value.task_id, payload);
    toast.success('Задача обновлена');
    modalOpen.value = false;
  } catch (e) {
    toast.error(apiError(e).message);
  } finally {
    saving.value = false;
  }
}
function removeOne(t) { admin.deleteTasks([t.task_id]); }
function removeSelected() { admin.deleteTasks([...selection.value]); }
function filterOwner(t) { tasksUser.value = t.owner_id; }
</script>

<template>
  <section class="adm-section">
    <div class="adm-toolbar wrap">
      <label class="search adm-search">
        <AppIcon name="search" :size="16" />
        <input v-model="tasksQuery" type="text" placeholder="Задача или владелец…" autocomplete="off" />
        <button v-if="tasksQuery" class="search-clear" @click="tasksQuery = ''" aria-label="Очистить">
          <AppIcon name="x" :size="13" />
        </button>
      </label>
      <label class="sort adm-sort">
        <select v-model="tasksUser" aria-label="Фильтр по владельцу">
          <option value="">Все владельцы</option>
          <option v-for="u in users" :key="u.user_id" :value="u.user_id">{{ u.login }}</option>
        </select>
      </label>
      <label class="sort adm-sort">
        <select v-model="tasksQuad" aria-label="Фильтр по квадранту">
          <option value="">Все квадранты</option>
          <option v-for="q in QUADRANTS" :key="q.key" :value="q.key">{{ q.num }} · {{ q.title }}</option>
        </select>
      </label>
      <label class="sort adm-sort">
        <select v-model="tasksSort" aria-label="Сортировка задач">
          <option v-for="o in TASK_SORT_OPTIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
      </label>
      <button class="chip-toggle" :class="{ active: hideDone }" @click="hideDone = !hideDone"
        title="Скрыть ежедневные, выполненные сегодня">
        <AppIcon name="check" :size="14" /> Скрыть выполненные
      </button>
      <button v-if="hasTaskFilters" class="btn btn-ghost btn-sm" @click="admin.resetTaskFilters()">
        <AppIcon name="x" :size="13" /> Сбросить
      </button>
    </div>

    <Transition name="bulk">
      <div v-if="selectedCount" class="bulk-bar">
        <b>Выбрано: {{ selectedCount }}</b>
        <button class="btn btn-danger btn-sm" @click="removeSelected">
          <AppIcon name="trash" :size="14" /> Удалить выбранные
        </button>
        <button class="btn btn-ghost btn-sm" @click="admin.clearSelection()">Снять выделение</button>
      </div>
    </Transition>

    <div class="adm-table-wrap">
      <table class="adm-table">
        <thead>
          <tr>
            <th class="col-check">
              <input type="checkbox" :checked="allSelected" :indeterminate="someSelected"
                @change="admin.toggleSelectAll()" aria-label="Выбрать все" />
            </th>
            <th>Задача</th>
            <th class="col-owner">Владелец</th>
            <th class="col-quad">Квадрант</th>
            <th class="col-date">Дедлайн</th>
            <th class="col-act">Действия</th>
          </tr>
        </thead>
        <tbody>
          <template v-if="tasksLoading && !tasksLoaded">
            <tr v-for="i in 5" :key="i"><td colspan="6"><div class="skeleton row-skeleton"></div></td></tr>
          </template>
          <template v-else>
            <tr v-for="t in filteredTasks" :key="t.task_id" :class="{ selected: selection.includes(t.task_id) }">
              <td class="col-check">
                <input type="checkbox" :checked="selection.includes(t.task_id)"
                  @change="admin.toggleSelect(t.task_id)" :aria-label="`Выбрать «${t.task_name}»`" />
              </td>
              <td>
                <div class="cell-task">
                  <b>{{ t.task_name }}</b>
                  <span class="task-badges">
                    <span v-if="t.is_daily" class="mini-chip daily"><AppIcon name="repeat" :size="10" /> ежедневно</span>
                    <span v-if="t.done_today" class="mini-chip done"><AppIcon name="check" :size="10" /> выполнена · вернётся завтра</span>
                    <span v-if="isOverdue(t)" class="mini-chip overdue"><AppIcon name="clock" :size="10" /> {{ meta(t).label }}</span>
                  </span>
                  <!-- мобильная версия: квадрант и владелец чипами, когда колонки скрыты -->
                  <span class="task-badges mobile-extra">
                    <span class="quad-chip" :class="`quad-${quadOf(t).key}`">
                      <AppIcon :name="quadOf(t).icon" :size="11" /> {{ quadOf(t).title }}
                    </span>
                    <button class="owner-chip owner-inline" @click="filterOwner(t)"
                      :title="`Показать только задачи «${t.owner_login}»`">
                      <span class="avatar xs">{{ t.owner_login[0].toUpperCase() }}</span> {{ t.owner_login }}
                    </button>
                  </span>
                </div>
              </td>
              <td class="col-owner">
                <button class="owner-chip" @click="filterOwner(t)" :title="`Показать только задачи «${t.owner_login}»`">
                  <span class="avatar xs">{{ t.owner_login[0].toUpperCase() }}</span> {{ t.owner_login }}
                </button>
              </td>
              <td class="col-quad">
                <span class="quad-chip" :class="`quad-${quadOf(t).key}`">
                  <AppIcon :name="quadOf(t).icon" :size="11" /> {{ quadOf(t).title }}
                </span>
              </td>
              <td class="col-date mono">
                <template v-if="t.deadline && t.urgency_id === 1">{{ formatDate(t.deadline) }}</template>
                <template v-else-if="t.deadline && t.importance_id === 1">
                  <span class="plan-date" title="Плановая дата: за день до неё задача станет срочной">план · {{ formatDate(t.deadline) }}</span>
                </template>
                <template v-else>—</template>
              </td>
              <td class="col-act">
                <span class="row-actions">
                  <button class="btn-icon sm" @click="openEdit(t)" title="Редактировать" aria-label="Редактировать">
                    <AppIcon name="pencil" :size="14" />
                  </button>
                  <button class="btn-icon sm danger" @click="removeOne(t)" title="Удалить" aria-label="Удалить">
                    <AppIcon name="trash" :size="14" />
                  </button>
                </span>
              </td>
            </tr>
            <tr v-if="!filteredTasks.length">
              <td colspan="6" class="table-empty">
                {{ hasTaskFilters ? 'Ничего не найдено по фильтрам' : 'Задач пока нет' }}
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>

    <TaskModal :open="modalOpen" :task="editing" :saving="saving"
      @close="modalOpen = false" @save="save" />
  </section>
</template>