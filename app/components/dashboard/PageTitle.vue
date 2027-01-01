<script setup lang="ts">
defineProps<{
  title: string
  description?: string
}>()
</script>

<template>
  <header class="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
    <div class="min-w-0">
      <h1 class="font-display text-[clamp(2rem,4vw,2.625rem)]/[1.1] font-semibold tracking-tight text-highlighted">
        {{ title }}
      </h1>
      <p
        v-if="description"
        class="mt-2 max-w-[65ch] text-lg text-muted"
      >
        {{ description }}
      </p>
    </div>
    <div
      v-if="$slots.default"
      class="flex flex-wrap gap-2"
    >
      <slot />
    </div>
  </header>
</template>
