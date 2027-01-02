<script setup lang="ts">
import type { EventKind, EventSelect, Timetable } from '#shared/types'
import { EVENT_KINDS } from '#shared/utils/event'
import { createEventForm, editEventForm, getDescriptionProblem, toEventBody } from '~/utils/event-form'
import { uploadEmbeddedImages } from '~/utils/image-upload'
import { renderTiptapToHtml } from '~/utils/tiptap'

const props = defineProps<{
  event: EventSelect | null
  /** Untuk data baru. `subjectId` diisi bila mata kuliahnya sudah pasti, dan membuat pilihannya tidak tampil. */
  defaults: { subjectId?: number, kind: EventKind, description?: string }
  timetable: Timetable
}>()

const open = defineModel<boolean>('open', { required: true })
const { saving, save } = useAdminData()

const form = ref(createEventForm('task'))
const descriptionState = ref<'ready' | 'loading' | 'failed'>('ready')
const notify = ref(true)

const isIncomplete = computed(() => getDescriptionProblem(form.value) !== '')

const title = computed(() => {
  const action = `${props.event ? 'Ubah' : 'Tambah'} ${EVENT_KINDS[form.value.kind].label.toLowerCase()}`
  const subject = props.timetable.subjects.find(s => s.id === props.defaults.subjectId)
  return subject ? `${action}: ${subject.name}` : action
})

watch(open, async (isOpen) => {
  if (!isOpen) return
  const event = props.event
  descriptionState.value = 'ready'
  notify.value = !event // mengubah biasanya hanya membetulkan
  form.value = event
    ? editEventForm(event)
    : createEventForm(props.defaults.kind, {
        subjectId: props.defaults.subjectId ?? props.timetable.subjects[0]?.id,
        description: props.defaults.description || ''
      })
  if (!event) return

  descriptionState.value = 'loading'
  try {
    const full = await $fetch<EventSelect>(`/api/events/${event.id}`)
    if (full.description) form.value.description = renderTiptapToHtml(full.description)
    descriptionState.value = 'ready'
  } catch {
    // Tanpa rincian asli, menyimpan akan menghapusnya
    descriptionState.value = 'failed'
  }
})

async function submit() {
  const { subjectId } = form.value
  if (isIncomplete.value || descriptionState.value === 'loading' || !subjectId) return
  const label = EVENT_KINDS[form.value.kind].label
  const saved = await save<unknown>(async () => {
    form.value.description = await uploadEmbeddedImages(form.value.description)
    const { description, ...fields } = toEventBody(form.value)
    const body = { subjectId, ...fields, ...(descriptionState.value === 'ready' && { description }), notify: notify.value }
    return props.event
      ? await $fetch(`/api/events/${props.event.id}`, { method: 'PUT', body })
      : await $fetch('/api/events', { method: 'POST', body })
  }, `${label} ${props.event ? 'disimpan' : 'ditambahkan'}`)
  if (saved) open.value = false
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :title="title"
    :loading="saving"
    :disabled="isIncomplete"
    @submit="submit"
  >
    <div class="flex flex-col gap-4">
      <UFormField
        v-if="!defaults.subjectId"
        label="Mata kuliah"
        required
      >
        <USelect
          v-model="form.subjectId"
          :items="timetable.subjects.map(s => ({ label: s.name, value: s.id }))"
          size="xl"
          class="w-full"
        />
      </UFormField>
      <DashboardEventFields
        v-model="form"
        :timetable="timetable"
        :description-state="descriptionState"
      />

      <DashboardNotifySwitch v-model="notify" />
    </div>
  </FormModal>
</template>
