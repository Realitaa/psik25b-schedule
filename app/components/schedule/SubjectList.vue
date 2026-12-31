<script setup lang="ts">
import type { ScheduleWithSubject } from '#shared/types'
import { sortSchedulesByDayAndTime } from '#shared/utils/date'
import { formatClock, formatPlace } from '#shared/utils/week'

const props = defineProps<{
  schedules: ScheduleWithSubject[]
  tapes: Map<number, string>
  semester?: string
}>()

const subjects = computed(() => {
  const groups = new Map<number, ScheduleWithSubject[]>()
  for (const schedule of sortSchedulesByDayAndTime(props.schedules)) {
    groups.set(schedule.subjectId, [...(groups.get(schedule.subjectId) || []), schedule])
  }
  return [...groups].map(([id, list]) => {
    const regular = list.filter(s => s.type === 'regular')
    return {
      id,
      name: list[0]?.subject?.name || 'Mata kuliah',
      lecturers: (list[0]?.subject?.lecturers || []).map(l => l.name).join(', '),
      times: regular.filter(s => s.status !== 'ended')
        .map(s => `${s.day} ${formatClock(s.timeStart)}–${formatClock(s.timeEnd)}, ${formatPlace(s)}`),
      ended: regular.length > 0 && regular.every(s => s.status === 'ended')
    }
  })
})
</script>

<template>
  <section id="matkul">
    <h2 class="font-display text-2xl/tight font-semibold text-highlighted sm:text-3xl/tight">
      Mata kuliah
    </h2>
    <p
      v-if="semester"
      class="mt-1 text-muted"
    >
      {{ semester }}
    </p>
    <ul class="mt-6 flex flex-col gap-6">
      <li
        v-for="subject in subjects"
        :key="subject.id"
        class="flex gap-4"
      >
        <span
          aria-hidden="true"
          class="mt-0.5 size-7 shrink-0 rounded-sm"
          :style="{ backgroundColor: subject.ended ? 'var(--ui-bg-accented)' : tapes.get(subject.id) }"
        />
        <div class="min-w-0">
          <h3 class="text-lg/snug font-semibold text-highlighted">
            {{ subject.name }}
          </h3>
          <p
            v-if="subject.ended"
            class="text-muted"
          >
            Sudah selesai semester ini
          </p>
          <p
            v-for="time in subject.times"
            :key="time"
          >
            {{ time }}
          </p>
          <p class="text-muted">
            {{ subject.lecturers || 'Dosen belum ditentukan' }}
          </p>
        </div>
      </li>
    </ul>
    <p
      v-if="subjects.length === 0"
      class="text-muted"
    >
      Belum ada jadwal kuliah di semester ini.
    </p>
  </section>
</template>
