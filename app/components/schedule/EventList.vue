<script setup lang="ts">
import type { EventSelect, SubjectWithLecturers } from '#shared/types'
import { EVENT_KINDS, isEventPast, sortEvents } from '#shared/utils/event'

const props = defineProps<{
  events: EventSelect[]
  subjects: SubjectWithLecturers[]
  now: Date
}>()

const emit = defineEmits<{
  (e: 'openEvent', event: EventSelect): void
}>()

// 0 berarti semua mata kuliah
const subjectId = ref(0)
const own = computed(() => sortEvents(props.events.filter(e => !subjectId.value || e.subjectId === subjectId.value)))
const past = computed(() => own.value.filter(e => isEventPast(e, props.now)).reverse())
const sections = computed(() => [
  { kind: 'task' as const, empty: 'Tidak ada tugas yang menunggu.' },
  { kind: 'event' as const, empty: 'Belum ada ujian atau presentasi terjadwal.' },
  { kind: 'info' as const, empty: '' }
].map(section => ({
  ...section,
  title: EVENT_KINDS[section.kind].label,
  items: own.value.filter(e => e.kind === section.kind && !isEventPast(e, props.now))
})).filter(section => section.items.length || section.empty))
</script>

<template>
  <section
    id="tasks"
    aria-label="Tugas dan event"
  >
    <UFormField
      v-if="events.length"
      label="Tampilkan tugas dan event"
      class="mb-8"
    >
      <USelect
        v-model="subjectId"
        :items="[{ label: 'Semua mata kuliah', value: 0 }, ...subjects.map(s => ({ label: s.name, value: s.id }))]"
        size="xl"
        class="w-full sm:w-72"
      />
    </UFormField>
    <div class="flex flex-col gap-10">
      <div
        v-for="section in sections"
        :key="section.kind"
      >
        <h2 class="mb-4 font-display text-2xl/tight font-semibold text-highlighted sm:text-3xl/tight">
          {{ section.title }}
        </h2>
        <p
          v-if="section.items.length === 0"
          class="text-muted"
        >
          {{ section.empty }}
        </p>
        <ScheduleEventItems
          :events="section.items"
          :show-subject="!subjectId"
          @open-event="emit('openEvent', $event)"
        />
      </div>
      <UCollapsible v-if="past.length">
        <UButton
          :label="`Sudah lewat (${past.length})`"
          color="neutral"
          variant="ghost"
          size="xl"
          trailing-icon="i-lucide-chevron-down"
          class="group -ml-3 text-muted"
          :ui="{ trailingIcon: 'group-data-[state=open]:rotate-180 transition-transform' }"
        />
        <template #content>
          <ScheduleEventItems
            class="mt-3"
            :events="past"
            :show-subject="!subjectId"
            @open-event="emit('openEvent', $event)"
          />
        </template>
      </UCollapsible>
    </div>
  </section>
</template>
