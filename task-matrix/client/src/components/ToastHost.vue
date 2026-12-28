<script setup>
import { storeToRefs } from 'pinia';
import { useToastStore } from '../stores/toast';
import AppIcon from './AppIcon.vue';

const store = useToastStore();
const { items } = storeToRefs(store);
const iconFor = { success: 'check', error: 'alert', info: 'info' };
</script>

<template>
  <div class="toasts" role="status" aria-live="polite">
    <TransitionGroup name="toast">
      <div v-for="t in items" :key="t.id" class="toast" :class="`toast-${t.type}`">
        <AppIcon :name="iconFor[t.type]" :size="18" class="toast-icon" />
        <div class="toast-msg">{{ t.message }}</div>
        <button v-if="t.action" class="toast-action" @click="store.runAction(t.id)">{{ t.action.label }}</button>
        <button class="toast-close" @click="store.remove(t.id)" aria-label="Закрыть">
          <AppIcon name="x" :size="14" />
        </button>
        <span class="toast-progress" :style="{ animationDuration: t.duration + 'ms' }"></span>
      </div>
    </TransitionGroup>
  </div>
</template>