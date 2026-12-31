<script setup lang="ts">
import type { EventSelect, ScheduleWithSubject } from '#shared/types'
import { getSubjectTapes } from '#shared/utils/week'

const { bundle, refresh } = await usePublicSchedule()
const { dayStatus } = useDayStatus()
const { now } = useDateTime()

const selectedEvent = ref<{ event: EventSelect, schedule: ScheduleWithSubject } | null>(null)
const isEventModalOpen = ref(false)

function openEventModal(event: EventSelect, schedule: ScheduleWithSubject) {
  selectedEvent.value = { event, schedule }
  isEventModalOpen.value = true
}

const activeYear = computed(() => bundle.value?.activeYear || null)
const semester = computed(() => activeYear.value
  ? `Semester ${activeYear.value.semester} ${activeYear.value.yearStart}/${activeYear.value.yearEnd}`
  : undefined)

const schedules = computed(() => activeYear.value
  ? (bundle.value?.schedules || []).filter(s => s.subject?.academicYearId === activeYear.value?.id)
  : [])
const tapes = computed(() => getSubjectTapes(schedules.value))
</script>

<template>
  <UContainer class="pt-8 pb-20 sm:pt-12">
    <div v-if="!bundle || !activeYear">
      <h1 class="font-display text-4xl/tight font-semibold text-highlighted">
        {{ bundle ? 'Belum ada tahun ajaran aktif' : 'Jadwal belum bisa dimuat' }}
      </h1>
      <p class="mt-3 text-lg text-muted">
        {{ bundle ? 'Jadwal tampil setelah pengurus kelas memilih tahun ajaran aktif.' : 'Periksa koneksi internet, lalu coba lagi.' }}
      </p>
      <UButton
        v-if="!bundle"
        label="Coba lagi"
        size="xl"
        class="mt-6"
        @click="refresh()"
      />
    </div>

    <template v-else>
      <ScheduleNowHeadline
        :schedules="schedules"
        :day-status="dayStatus"
        :now="now"
      />

      <ScheduleWeekView
        id="jadwal"
        class="mt-14 sm:mt-16"
        :schedules="schedules"
        :tapes="tapes"
        :now="now"
      />

      <div class="mt-16 grid gap-x-16 gap-y-14 md:grid-cols-2">
        <ScheduleSubjectList
          :schedules="schedules"
          :tapes="tapes"
          :semester="semester"
        />
        <ScheduleEventList
          :schedules="schedules"
          @open-event="openEventModal"
        />
      </div>
    </template>

    <ScheduleLecturerList
      v-if="bundle"
      class="mt-16"
      :lecturers="bundle.lecturers"
    />

    <EventDetailModal
      v-model:open="isEventModalOpen"
      :event="selectedEvent ? { ...selectedEvent.event, schedule: selectedEvent.schedule } : null"
    />
  </UContainer>
</template>
