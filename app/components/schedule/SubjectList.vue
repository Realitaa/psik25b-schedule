<script setup lang="ts">
import type { Timetable } from '#shared/types'
import { formatYMDDate, sortSchedulesByDayAndTime } from '#shared/utils/date'
import { formatClockRange, formatPlace, formatShortDate, getClassTimeRange, getPeriodRange } from '#shared/utils/week'

const props = defineProps<{
  timetable: Timetable
  tapes: Map<number, string>
  now: Date
  semester?: string
}>()

const today = computed(() => formatYMDDate(props.now))

const subjects = computed(() => props.timetable.subjects.map((subject) => {
  const periods = props.timetable.periods
    .filter(p => p.subjectId === subject.id)
    .map((period) => {
      const range = getPeriodRange(period, props.timetable.blocks)
      return {
        id: period.id,
        start: range.start,
        block: props.timetable.blocks.find(b => b.id === period.blockId)?.name,
        until: range.end ? `sampai ${formatShortDate(range.end)}` : '',
        ended: Boolean(range.end && range.end < today.value),
        times: sortSchedulesByDayAndTime(props.timetable.classTimes.filter((c) => {
          const end = getClassTimeRange(c, props.timetable).end
          return c.periodId === period.id && (!end || end >= today.value)
        })).map(c => `${c.day} ${formatClockRange(c)}, ${formatPlace(c)}`)
      }
    })
    .sort((a, b) => (a.start || '').localeCompare(b.start || ''))

  return {
    id: subject.id,
    name: subject.name,
    lecturers: subject.lecturers.map(l => l.name).join(', '),
    periods: periods.filter(p => !p.ended),
    ended: periods.length > 0 && periods.every(p => p.ended)
  }
}).sort((a, b) => Number(a.ended) - Number(b.ended)))
</script>

<template>
  <section id="subjects">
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
            Sudah selesai
          </p>
          <div
            v-for="period in subject.periods"
            :key="period.id"
          >
            <p
              v-if="period.block"
              class="text-muted"
            >
              {{ period.block }}, {{ period.until }}
            </p>
            <p
              v-for="time in period.times"
              :key="time"
            >
              {{ time }}
            </p>
          </div>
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
      Belum ada mata kuliah di semester ini.
    </p>
  </section>
</template>
