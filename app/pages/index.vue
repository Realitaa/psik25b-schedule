<script setup lang="ts">
import type { EventSelect } from '#shared/types'
import { getSubjectTapes } from '#shared/utils/week'

const { bundle, refresh } = await usePublicSchedule()
const { now } = useDateTime()

const selectedEvent = ref<EventSelect | null>(null)
const isEventModalOpen = ref(false)

function openEventModal(event: EventSelect) {
  selectedEvent.value = event
  isEventModalOpen.value = true
}

const activeYear = computed(() => bundle.value?.activeYear || null)
const semester = computed(() => activeYear.value
  ? `Semester ${activeYear.value.semester} ${activeYear.value.yearStart}/${activeYear.value.yearEnd}`
  : undefined)

const tapes = computed(() => getSubjectTapes(bundle.value?.timetable.subjects || []))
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
        :timetable="bundle.timetable"
        :events="bundle.events"
        :holidays="bundle.holidays"
        :now="now"
      />

      <ScheduleWeekView
        id="schedule"
        class="mt-14 sm:mt-16"
        :timetable="bundle.timetable"
        :events="bundle.events"
        :tapes="tapes"
        :now="now"
      />

      <div class="mt-16 grid gap-x-16 gap-y-14 md:grid-cols-2">
        <ScheduleSubjectList
          :timetable="bundle.timetable"
          :tapes="tapes"
          :now="now"
          :semester="semester"
        />
        <ScheduleEventList
          :events="bundle.events"
          :subjects="bundle.timetable.subjects"
          :now="now"
          @open-event="openEventModal"
        />
      </div>
    </template>

    <ScheduleLecturerList
      v-if="bundle"
      class="mt-16"
      :lecturers="bundle.lecturers"
    />

    <ScheduleNotificationSettings class="mt-16" />

    <EventDetailModal
      v-model:open="isEventModalOpen"
      :event="selectedEvent"
    />
  </UContainer>
</template>
