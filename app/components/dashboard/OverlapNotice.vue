<script setup lang="ts">
defineProps<{
  names: string[]
}>()
</script>

<template>
  <p
    v-if="names.length"
    role="status"
    class="rounded-sm bg-change-soft px-4 py-3 text-highlighted"
  >
    <strong class="text-change-text">Jamnya bertabrakan dengan {{ [...new Set(names)].join(', ') }}.</strong>
    Tetap bisa disimpan.
  </p>
</template>
