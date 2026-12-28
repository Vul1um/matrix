<script setup>
import ToastHost from './components/ToastHost.vue';
</script>

<template>
  <div class="bg" aria-hidden="true">
    <div class="bg-wash"></div>
    <div class="bg-blob blob-a"></div>
    <div class="bg-blob blob-b"></div>
    <div class="bg-blob blob-c"></div>
    <div class="bg-sweep"></div>
    <div class="bg-grain"></div>
    <div class="bg-vignette"></div>
  </div>

  <RouterView v-slot="{ Component }">
    <Transition name="page" mode="out-in">
      <component :is="Component" />
    </Transition>
  </RouterView>

  <ToastHost />
</template>