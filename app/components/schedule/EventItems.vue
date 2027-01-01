<script setup lang="ts">
import type { EventSelect } from '#shared/types'
import { EVENT_KINDS, formatEventTime } from '#shared/utils/event'

defineProps<{
  events: EventSelect[]
  showSubject?: boolean
}>()

const emit = defineEmits<{
  (e: 'openEvent', event: EventSelect): void
}>()
</script>

<template>
  <ul class="flex flex-col gap-4">
    <li
      v-for="event in events"
      :key="event.id"
      class="flex gap-3"
    >
      <UIcon
        :name="event.icon || EVENT_KINDS[event.kind].icon"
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
          {{ [showSubject && event.subject?.name, formatEventTime(event)].filter(Boolean).join('. ') }}
        </p>
      </div>
    </li>
  </ul>
</template>
