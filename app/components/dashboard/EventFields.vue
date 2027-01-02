<script setup lang="ts">
import type { EventKind, Timetable } from '#shared/types'
import { EVENT_KINDS } from '#shared/utils/event'
import { formatYMDDate } from '#shared/utils/date'
import { formatClock, formatShortDate, formatShortPlace, getDayName, getUpcomingSlots } from '#shared/utils/week'
import { getDescriptionMb, isDescriptionTooLarge, MAX_DESCRIPTION_MB, setEventFormKind, type EventForm } from '~/utils/event-form'

const props = withDefaults(defineProps<{
  timetable: Timetable
  /** Rincian data lama diambil terpisah */
  descriptionState?: 'ready' | 'loading' | 'failed'
}>(), { descriptionState: 'ready' })

const form = defineModel<EventForm>({ required: true })

const kindItems = (Object.keys(EVENT_KINDS) as EventKind[]).map(value => ({ value, label: EVENT_KINDS[value].label }))

const nextMeeting = computed(() => {
  const now = new Date()
  return getUpcomingSlots(props.timetable, now).find(s => s.subjectId === form.value.subjectId && s.date > formatYMDDate(now))
})

function useNextMeeting() {
  const meeting = nextMeeting.value!
  form.value.deadlineDate = meeting.date
  form.value.deadlineTime = meeting.timeStart
  form.value.eventDate = meeting.date
  form.value.timeStart = meeting.timeStart
  form.value.timeEnd = meeting.timeEnd
  form.value.place = meeting.isOnline || meeting.room || meeting.building ? formatShortPlace(meeting) : ''
}

const descriptionMb = computed(() => getDescriptionMb(form.value))
const tooLarge = computed(() => isDescriptionTooLarge(form.value))
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="grid gap-4 sm:grid-cols-2">
      <UFormField label="Masuk daftar">
        <USelect
          :model-value="form.kind"
          :items="kindItems"
          size="xl"
          class="w-full"
          @update:model-value="setEventFormKind(form, $event)"
        />
      </UFormField>
      <UFormField label="Warna dan ikon">
        <UPopover>
          <UButton
            label="Ganti"
            aria-label="Ganti warna dan ikon"
            color="neutral"
            variant="outline"
            size="xl"
            trailing-icon="i-lucide-chevron-down"
            class="w-full"
            :ui="{ trailingIcon: 'ms-auto text-dimmed' }"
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
      class="max-w-full self-start text-left"
      :ui="{ label: 'whitespace-normal' }"
      @click="useNextMeeting"
    />

    <UFormField label="Rincian">
      <p
        v-if="descriptionState === 'failed'"
        class="text-muted"
      >
        Rincian lama belum bisa dimuat. Yang lain tetap bisa disimpan tanpa mengubah rinciannya.
      </p>
      <p
        v-else-if="descriptionState === 'loading'"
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
</template>
