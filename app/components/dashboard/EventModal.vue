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
  deadline: '', // YYYY-MM-DDTHH:MM, WIB
  eventDate: '',
  timeStart: '',
  timeEnd: '',
  place: ''
})
const loadingDescription = ref(false)
const descriptionFailed = ref(false)

const availableIcons = [
  'i-lucide-info',
  'i-lucide-file-text',
  'i-lucide-clipboard-check',
  'i-lucide-bell',
  'i-lucide-calendar',
  'i-lucide-megaphone',
  'i-lucide-bookmark',
  'i-lucide-book-open',
  'i-lucide-code-2',
  'i-lucide-presentation',
  'i-lucide-alert-circle',
  'i-lucide-check-circle-2',
  'i-lucide-clock',
  'i-lucide-video',
  'i-lucide-link',
  'i-lucide-award',
  'i-lucide-sparkles',
  'i-lucide-pin',
  'i-lucide-flag',
  'i-lucide-layers'
]

const colorPalette = [
  '#3b82f6', // Blue
  '#06b6d4', // Cyan
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#ef4444', // Red
  '#ec4899', // Pink
  '#8b5cf6', // Purple
  '#6366f1', // Indigo
  '#14b8a6', // Teal
  '#64748b' // Slate
]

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
  Object.assign(form, {
    subjectId: event?.subjectId ?? props.defaults.subjectId ?? props.timetable.subjects[0]?.id,
    title: event?.title || '',
    description: '',
    deadline: toWibInput(event?.endDate),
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
  form.deadline = `${meeting.date}T${meeting.timeStart}`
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
    endDate: !isEvent && form.deadline ? new Date(`${form.deadline}:00+07:00`).toISOString() : null,
    eventDate: isEvent ? form.eventDate || null : null,
    timeStart: isEvent ? form.timeStart || null : null,
    timeEnd: isEvent ? form.timeEnd || null : null,
    place: isEvent ? form.place || null : null,
    ...(!descriptionFailed.value && { description: form.description || null })
  }
  const label = EVENT_KINDS[form.kind].label
  const saved = props.event
    ? await save<unknown>(() => $fetch(`/api/events/${props.event!.id}`, { method: 'PUT', body }), `${label} disimpan`)
    : await save<unknown>(() => $fetch('/api/events', { method: 'POST', body }), `${label} ditambahkan`)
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
          <UInput
            v-model="form.eventDate"
            type="date"
            size="xl"
            class="w-full"
            required
          />
        </UFormField>
        <UFormField label="Mulai">
          <UInput
            v-model="form.timeStart"
            type="time"
            size="xl"
            class="w-full"
          />
        </UFormField>
        <UFormField label="Selesai">
          <UInput
            v-model="form.timeEnd"
            type="time"
            size="xl"
            class="w-full"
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
      <UFormField
        v-else
        :label="form.kind === 'task' ? 'Batas waktu (WIB)' : 'Tampil sampai (WIB)'"
        help="Kosongkan bila tidak ada batasnya"
      >
        <UInput
          v-model="form.deadline"
          type="datetime-local"
          size="xl"
          class="w-full"
        />
      </UFormField>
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
            color="neutral"
            variant="outline"
            size="xl"
            class="shrink-0"
            title="Atur Warna & Ikon Badge"
          >
            <div
              class="size-5 rounded flex items-center justify-center shrink-0 border border-neutral-300 dark:border-neutral-700"
              :style="{ backgroundColor: `${form.color}20`, color: form.color }"
            >
              <UIcon
                :name="form.icon || 'i-lucide-bell'"
                class="size-3.5"
              />
            </div>
            <span class="text-xs font-medium hidden sm:inline">Warna & Ikon</span>
            <UIcon
              name="i-lucide-chevron-down"
              class="size-3 text-muted"
            />
          </UButton>

          <template #content>
            <div class="p-3.5 w-72 space-y-3.5">
              <!-- Color Selector -->
              <div class="space-y-2">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-semibold text-highlighted">Warna Badge</span>
                  <div class="flex items-center gap-1.5">
                    <span class="text-[11px] font-mono uppercase text-muted">{{ form.color }}</span>
                    <input
                      v-model="form.color"
                      type="color"
                      class="size-5 rounded cursor-pointer border border-neutral-300 dark:border-neutral-700 bg-transparent p-0"
                      title="Pilih warna kustom"
                    >
                  </div>
                </div>
                <div class="flex items-center gap-1.5 flex-wrap">
                  <button
                    v-for="c in colorPalette"
                    :key="c"
                    type="button"
                    class="size-6 rounded-full border flex items-center justify-center"
                    :style="{ backgroundColor: c, borderColor: form.color === c ? '#ffffff' : 'transparent' }"
                    :class="form.color === c ? 'ring-2 ring-primary ring-offset-1 dark:ring-offset-neutral-900' : ''"
                    @click="form.color = c"
                  >
                    <UIcon
                      v-if="form.color === c"
                      name="i-lucide-check"
                      class="size-3 text-white drop-shadow-xs"
                    />
                  </button>
                </div>
              </div>

              <!-- Icon Grid Selector -->
              <div class="space-y-2 pt-2 border-t border-subtle">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-semibold text-highlighted">Ikon Badge</span>
                  <span class="text-[10px] text-muted">Pilih ikon visual</span>
                </div>
                <div class="grid grid-cols-5 gap-1.5 max-h-36 overflow-y-auto p-1 rounded-lg bg-neutral-100 dark:bg-neutral-900/50">
                  <button
                    v-for="ic in availableIcons"
                    :key="ic"
                    type="button"
                    :class="[
                      'size-8 rounded-lg flex items-center justify-center transition-all',
                      form.icon === ic
                        ? 'bg-white dark:bg-neutral-800 shadow-xs ring-1 ring-primary'
                        : 'hover:bg-neutral-200 dark:hover:bg-neutral-800/60 opacity-80 hover:opacity-100'
                    ]"
                    :style="form.icon === ic ? { color: form.color } : {}"
                    @click="form.icon = ic"
                  >
                    <UIcon
                      :name="ic"
                      class="size-4"
                    />
                  </button>
                </div>
              </div>
            </div>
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
    </div>
  </FormModal>
</template>
