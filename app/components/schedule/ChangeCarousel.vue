<script setup lang="ts">
import { usePreferredReducedMotion } from '@vueuse/core'

defineProps<{
  notices: { key: string, title: string, detail: string }[]
}>()

const autoplay = { delay: 6000, stopOnInteraction: false, stopOnMouseEnter: true }
const reducedMotion = usePreferredReducedMotion()
const paused = ref(reducedMotion.value === 'reduce')
</script>

<template>
  <section
    v-if="notices.length"
    aria-label="Perubahan jadwal"
  >
    <UCarousel
      v-slot="{ item }"
      :items="notices"
      :autoplay="paused ? false : autoplay"
      :arrows="notices.length > 1"
      :dots="notices.length > 1"
      :prev="{ variant: 'ghost', size: 'lg', icon: 'i-lucide-chevron-left' }"
      :next="{ variant: 'ghost', size: 'lg', icon: 'i-lucide-chevron-right' }"
      align="start"
      loop
      :ui="{
        container: 'items-stretch -ms-2',
        item: 'ps-2 md:basis-1/2',
        controls: `mt-1 flex flex-row-reverse items-center justify-between pe-11 ${notices.length <= 2 ? 'md:hidden' : ''}`,
        arrows: 'flex',
        prev: 'static translate-y-0 rounded-sm',
        next: 'static translate-y-0 rounded-sm',
        dots: 'static justify-start gap-2.5'
      }"
    >
      <UAlert
        :title="item.title"
        :description="item.detail"
        color="neutral"
        variant="soft"
        class="h-full bg-change-soft px-5"
        :ui="{ title: 'text-base font-bold text-change-text', description: 'text-base text-highlighted opacity-100' }"
      />
    </UCarousel>
    <!-- Yang bergerak sendiri harus bisa dihentikan -->
    <div
      v-if="notices.length > 1"
      :class="['-mt-9 flex justify-end', { 'md:hidden': notices.length <= 2 }]"
    >
      <UButton
        :icon="paused ? 'i-lucide-play' : 'i-lucide-pause'"
        :aria-label="paused ? 'Geser otomatis' : 'Hentikan geser otomatis'"
        color="neutral"
        variant="ghost"
        size="lg"
        @click="paused = !paused"
      />
    </div>
  </section>
</template>
