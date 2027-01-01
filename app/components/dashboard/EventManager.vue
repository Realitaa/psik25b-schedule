<script setup lang="ts">
import type { EventKind, EventSelect } from '#shared/types'
import { EVENT_KINDS, isEventPast, sortEvents } from '#shared/utils/event'

const props = defineProps<{
  /** Kosong: semua mata kuliah */
  subjectId?: number
}>()

const { data, save } = useAdminData()
const { now } = useDateTime()

const own = computed(() => sortEvents(data.value!.events.filter(e => !props.subjectId || e.subjectId === props.subjectId)))
const sections = computed(() => [
  { kind: 'task' as const, title: 'Tugas', empty: 'Belum ada tugas.', add: 'Tambah tugas' },
  { kind: 'event' as const, title: 'Event', empty: 'Belum ada ujian, presentasi, atau event lain.', add: 'Tambah event' },
  { kind: 'info' as const, title: 'Info', empty: 'Belum ada info.', add: 'Tambah info' }
].map((section) => {
  const items = own.value.filter(e => e.kind === section.kind)
  return {
    ...section,
    active: items.filter(e => !isEventPast(e, now.value)),
    past: items.filter(e => isEventPast(e, now.value)).reverse()
  }
}))

const showForm = ref(false)
const editing = ref<EventSelect | null>(null)
const newKind = ref<EventKind>('task')
const showPreview = ref(false)
const previewing = ref<EventSelect | null>(null)

function add(kind: EventKind) {
  editing.value = null
  newKind.value = kind
  showForm.value = true
}

function edit(event: EventSelect) {
  editing.value = event
  showForm.value = true
}

function preview(event: EventSelect) {
  previewing.value = event
  showPreview.value = true
}

const remove = (event: EventSelect) => save(
  () => $fetch<unknown>(`/api/events/${event.id}`, { method: 'DELETE' }),
  `${EVENT_KINDS[event.kind].label} dihapus`
)
</script>

<template>
  <div class="flex flex-col gap-10">
    <section
      v-for="section in sections"
      :key="section.kind"
      :aria-labelledby="`daftar-${section.kind}`"
    >
      <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2
          :id="`daftar-${section.kind}`"
          class="font-display text-2xl font-semibold text-highlighted"
        >
          {{ section.title }}
        </h2>
        <UButton
          v-if="data!.timetable.subjects.length"
          :label="section.add"
          color="neutral"
          variant="soft"
          size="xl"
          @click="add(section.kind)"
        />
      </div>
      <p
        v-if="section.active.length === 0"
        class="text-muted"
      >
        {{ section.empty }}
      </p>
      <DashboardEventRows
        :events="section.active"
        :show-subject="!subjectId"
        @preview="preview"
        @edit="edit"
        @remove="remove"
      />
      <UCollapsible
        v-if="section.past.length"
        class="mt-3"
      >
        <UButton
          :label="`Sudah lewat (${section.past.length})`"
          color="neutral"
          variant="ghost"
          size="xl"
          trailing-icon="i-lucide-chevron-down"
          class="group -ml-3 text-muted"
          :ui="{ trailingIcon: 'group-data-[state=open]:rotate-180 transition-transform' }"
        />
        <template #content>
          <DashboardEventRows
            :events="section.past"
            :show-subject="!subjectId"
            @preview="preview"
            @edit="edit"
            @remove="remove"
          />
        </template>
      </UCollapsible>
    </section>

    <DashboardEventModal
      v-model:open="showForm"
      :event="editing"
      :defaults="{ subjectId, kind: newKind }"
      :timetable="data!.timetable"
      :presets="data!.presets"
    />
    <EventDetailModal
      v-model:open="showPreview"
      :event="previewing"
    />
  </div>
</template>
