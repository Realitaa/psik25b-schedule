<script setup lang="ts">
import type { EventSelect, ScheduleWithSubject } from '#shared/types'
import { formatEventEndDate } from '#shared/utils/date'

const props = defineProps<{
  schedules: ScheduleWithSubject[]
}>()

const emit = defineEmits<{
  (e: 'openEvent', event: EventSelect, schedule: ScheduleWithSubject): void
}>()

const items = computed(() => props.schedules
  .flatMap(schedule => (schedule.events || []).map(event => ({ event, schedule })))
  .sort((a, b) => (a.event.endDate || '9999').localeCompare(b.event.endDate || '9999')))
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
        v-for="{ event, schedule } in items"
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
            @click="emit('openEvent', event, schedule)"
          >
            {{ event.title }}
          </button>
          <p class="mt-0.5 text-muted">
            {{ event.endDate ? `${schedule.subject?.name}, sampai ${formatEventEndDate(event.endDate)}` : schedule.subject?.name }}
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
