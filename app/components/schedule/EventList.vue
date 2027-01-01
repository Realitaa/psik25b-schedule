<script setup lang="ts">
import type { EventSelect } from '#shared/types'
import { formatEventTime, isEventPast, sortEvents } from '#shared/utils/event'

const props = defineProps<{
  events: EventSelect[]
  now: Date
}>()

const emit = defineEmits<{
  (e: 'openEvent', event: EventSelect): void
}>()

const items = computed(() => sortEvents(props.events.filter(event => !isEventPast(event, props.now))))
</script>

<template>
  <section id="info">
    <h2 class="font-display text-2xl/tight font-semibold text-highlighted sm:text-3xl/tight">
      Tugas dan info
    </h2>
    <ul
      v-if="items.length"
      class="mt-6 flex flex-col gap-5"
    >
      <li
        v-for="event in items"
        :key="event.id"
        class="flex gap-3"
      >
        <UIcon
          :name="event.icon || 'i-lucide-bell'"
          class="mt-1 size-5 shrink-0"
          :style="{ color: event.color || undefined }"
        />
        <div class="min-w-0">
          <button
            type="button"
            class="cursor-pointer text-left text-lg/snug font-semibold text-highlighted underline underline-offset-4 hover:text-primary"
            @click="emit('openEvent', event)"
          >
            {{ event.title }}
          </button>
          <p class="mt-0.5 text-muted">
            {{ [event.subject?.name, formatEventTime(event)].filter(Boolean).join('. ') }}
          </p>
        </div>
      </li>
    </ul>
    <p
      v-else
      class="mt-4 text-muted"
    >
      Belum ada tugas atau info baru.
    </p>
  </section>
</template>
