<script setup lang="ts">
defineProps<{
  title: string
  description?: string
}>()
</script>

<template>
  <UPageHeader
    :title="title"
    :description="description"
    :ui="{
      root: 'mb-8 border-b-0 py-0',
      title: 'font-display text-[clamp(2rem,4vw,2.625rem)]/[1.1] font-semibold tracking-tight',
      description: 'mt-2 max-w-[65ch]'
    }"
  >
    <template
      v-if="$slots.default"
      #links
    >
      <slot />
    </template>
  </UPageHeader>
</template>
