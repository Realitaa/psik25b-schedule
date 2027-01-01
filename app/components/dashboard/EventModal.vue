<script setup lang="ts">
import sizeof from 'object-sizeof'
import type { CreateEventDTO, EventKind, EventPresetSelect, EventSelect, Timetable } from '#shared/types'
import { EVENT_KINDS } from '#shared/utils/event'
import { formatYMDDate } from '#shared/utils/date'
import { formatClock, formatShortDate, formatShortPlace, getDayName, getUpcomingSlots } from '#shared/utils/week'
import { renderTiptapToHtml } from '~/utils/tiptap'

const props = defineProps<{
  event: EventSelect | null
  /** Untuk data baru */
  defaults: { subjectId?: number, kind: EventKind }
  timetable: Timetable
  presets: EventPresetSelect[]
}>()

const open = defineModel<boolean>('open', { required: true })
const { saving, save } = useAdminData()

const form = reactive({
  subjectId: undefined as number | undefined,
  kind: 'task' as EventKind,
  presetId: 0, // 0 berarti tanpa preset
  type: '',
  color: '#3b82f6',
  icon: 'i-lucide-info',
  title: '',
  description: '',
  deadlineDate: '', // WIB
  deadlineTime: '23:59',
  eventDate: '',
  timeStart: '',
  timeEnd: '',
  place: ''
})
const loadingDescription = ref(false)
const descriptionFailed = ref(false)
const notify = ref(true)

const kindItems = (Object.keys(EVENT_KINDS) as EventKind[]).map(value => ({ value, label: EVENT_KINDS[value].label }))

function applyPreset(id: number) {
  form.presetId = id
  const preset = props.presets.find(p => p.id === id)
  if (!preset) return
  form.type = preset.name
  form.color = preset.color
  form.icon = preset.icon
}

/** Jenis bawaan yang cocok, misalnya preset "Tugas" untuk tugas */
function setKind(kind: EventKind) {
  form.kind = kind
  const words = { task: /tugas/i, event: /ujian|uts|uas|kuis|presentasi/i, info: /info|pengumuman/i }
  const preset = props.presets.find(p => words[kind].test(p.name))
  if (preset) {
    applyPreset(preset.id)
  } else {
    form.presetId = 0
    form.type = EVENT_KINDS[kind].label
    form.icon = EVENT_KINDS[kind].icon
  }
}

/** "2026-11-23T01:00:00.000Z" menjadi "2026-11-23T08:00" (WIB) */
function toWibInput(iso?: string | null): string {
  if (!iso) return ''
  const date = new Date(new Date(iso).getTime() + 7 * 60 * 60 * 1000)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 16)
}

watch(open, async (isOpen) => {
  if (!isOpen) return
  const event = props.event
  descriptionFailed.value = false
  notify.value = !event // mengubah biasanya hanya membetulkan
  Object.assign(form, {
    subjectId: event?.subjectId ?? props.defaults.subjectId ?? props.timetable.subjects[0]?.id,
    title: event?.title || '',
    description: '',
    deadlineDate: toWibInput(event?.endDate).slice(0, 10),
    deadlineTime: toWibInput(event?.endDate).slice(11) || '23:59',
    eventDate: event?.eventDate || '',
    timeStart: event?.timeStart || '',
    timeEnd: event?.timeEnd || '',
    place: event?.place || ''
  })
  setKind(event?.kind ?? props.defaults.kind)
  if (!event) return

  Object.assign(form, {
    presetId: event.presetId || 0,
    type: event.type || form.type,
    color: event.color || form.color,
    icon: event.icon || form.icon
  })
  loadingDescription.value = true
  try {
    const full = await $fetch<EventSelect>(`/api/events/${event.id}`)
    if (full.description) form.description = renderTiptapToHtml(full.description)
  } catch {
    // Tanpa rincian asli, menyimpan akan menghapusnya
    descriptionFailed.value = true
  } finally {
    loadingDescription.value = false
  }
})

const nextMeeting = computed(() => open.value
  ? getUpcomingSlots(props.timetable, new Date()).find(s => s.subjectId === form.subjectId && s.date > formatYMDDate(new Date()))
  : undefined)

function useNextMeeting() {
  const meeting = nextMeeting.value!
  form.deadlineDate = meeting.date
  form.deadlineTime = meeting.timeStart
  form.eventDate = meeting.date
  form.timeStart = meeting.timeStart
  form.timeEnd = meeting.timeEnd
  form.place = meeting.isOnline || meeting.room || meeting.building ? formatShortPlace(meeting) : ''
}

const MAX_DESCRIPTION_MB = 1.9
const descriptionMb = computed(() => form.description ? sizeof(form.description) / (1024 * 1024) : 0)
const tooLarge = computed(() => descriptionMb.value > MAX_DESCRIPTION_MB)

async function submit() {
  if (tooLarge.value || loadingDescription.value || !form.subjectId) return
  const isEvent = form.kind === 'event'
  const body: CreateEventDTO = {
    subjectId: form.subjectId,
    kind: form.kind,
    presetId: form.presetId || null,
    type: form.type || null,
    color: form.color,
    icon: form.icon,
    title: form.title,
    endDate: !isEvent && form.deadlineDate ? new Date(`${form.deadlineDate}T${form.deadlineTime || '23:59'}:00+07:00`).toISOString() : null,
    eventDate: isEvent ? form.eventDate || null : null,
    timeStart: isEvent ? form.timeStart || null : null,
    timeEnd: isEvent ? form.timeEnd || null : null,
    place: isEvent ? form.place || null : null,
    ...(!descriptionFailed.value && { description: form.description || null })
  }
  const label = EVENT_KINDS[form.kind].label
  const saved = props.event
    ? await save<unknown>(() => $fetch(`/api/events/${props.event!.id}`, { method: 'PUT', body: { ...body, notify: notify.value } }), `${label} disimpan`)
    : await save<unknown>(() => $fetch('/api/events', { method: 'POST', body: { ...body, notify: notify.value } }), `${label} ditambahkan`)
  if (saved) open.value = false
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :title="`${event ? 'Ubah' : 'Tambah'} ${EVENT_KINDS[form.kind].label.toLowerCase()}`"
    :loading="saving"
    @submit="submit"
  >
    <div class="flex flex-col gap-4">
      <div class="grid gap-4 sm:grid-cols-2">
        <UFormField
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
        <UFormField label="Masuk daftar">
          <USelect
            :model-value="form.kind"
            :items="kindItems"
            size="xl"
            class="w-full"
            @update:model-value="setKind($event)"
          />
        </UFormField>
      </div>

      <UFormField
        label="Judul"
        required
      >
        <UInput
          v-model="form.title"
          size="xl"
          class="w-full"
          required
        />
      </UFormField>

      <div
        v-if="form.kind === 'event'"
        class="grid grid-cols-2 gap-4"
      >
        <UFormField
          label="Tanggal"
          class="col-span-full"
          required
        >
          <DateField
            v-model="form.eventDate"
          />
        </UFormField>
        <UFormField label="Mulai">
          <TimeField
            v-model="form.timeStart"
          />
        </UFormField>
        <UFormField label="Selesai">
          <TimeField
            v-model="form.timeEnd"
          />
        </UFormField>
        <UFormField
          label="Tempat"
          class="col-span-full"
        >
          <UInput
            v-model="form.place"
            size="xl"
            class="w-full"
          />
        </UFormField>
      </div>
      <div
        v-else
        class="grid grid-cols-2 gap-4"
      >
        <UFormField
          :label="form.kind === 'task' ? 'Batas waktu' : 'Tampil sampai'"
          help="Kosong: tanpa batas"
        >
          <DateField
            v-model="form.deadlineDate"
            clearable
          />
        </UFormField>
        <UFormField label="Jam (WIB)">
          <TimeField v-model="form.deadlineTime" />
        </UFormField>
      </div>
      <UButton
        v-if="nextMeeting"
        :label="`Pakai pertemuan berikutnya: ${getDayName(nextMeeting.date)}, ${formatShortDate(nextMeeting.date)}, ${formatClock(nextMeeting.timeStart)}`"
        color="neutral"
        variant="soft"
        size="xl"
        class="self-start text-left"
        @click="useNextMeeting"
      />

      <div class="flex flex-wrap items-end gap-3">
        <UFormField
          label="Jenis"
          class="min-w-0 flex-1 basis-40"
        >
          <USelect
            :model-value="form.presetId"
            :items="[...presets.map(p => ({ label: p.name, value: p.id })), { label: 'Jenis lain', value: 0 }]"
            size="xl"
            class="w-full"
            @update:model-value="applyPreset($event)"
          />
        </UFormField>
        <UFormField
          v-if="!form.presetId"
          label="Nama jenis"
          class="min-w-0 flex-1 basis-40"
        >
          <UInput
            v-model="form.type"
            size="xl"
            class="w-full"
          />
        </UFormField>
        <UPopover>
          <UButton
            label="Warna dan ikon"
            color="neutral"
            variant="outline"
            size="xl"
            trailing-icon="i-lucide-chevron-down"
          >
            <template #leading>
              <UIcon
                :name="form.icon"
                class="size-5"
                :style="{ color: form.color }"
              />
            </template>
          </UButton>
          <template #content>
            <DashboardEventStyleFields
              v-model:color="form.color"
              v-model:icon="form.icon"
              class="w-80 max-w-full p-4"
            />
          </template>
        </UPopover>
      </div>

      <UFormField label="Rincian">
        <p
          v-if="descriptionFailed"
          class="text-muted"
        >
          Rincian lama belum bisa dimuat. Yang lain tetap bisa disimpan tanpa mengubah rinciannya.
        </p>
        <p
          v-else-if="loadingDescription"
          role="status"
          class="text-muted"
        >
          Memuat rincian…
        </p>
        <EventEditor
          v-else
          v-model="form.description"
          placeholder="Tulis rinciannya di sini"
        />
        <p :class="['mt-2 text-sm', tooLarge ? 'font-semibold text-error' : 'text-muted']">
          {{ tooLarge ? 'Terlalu besar, kurangi teks atau gambar. ' : '' }}{{ descriptionMb.toFixed(2) }} dari {{ MAX_DESCRIPTION_MB }} MB
        </p>
      </UFormField>

      <DashboardNotifySwitch v-model="notify" />
    </div>
  </FormModal>
</template>
