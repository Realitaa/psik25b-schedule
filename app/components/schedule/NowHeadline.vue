<script setup lang="ts">
import type { DayStatusResult, ScheduleWithSubject } from '#shared/types'
import { formatIndonesianDate, formatYMDDate, timeToMinutes } from '#shared/utils/date'
import {
  addDays,
  buildWeek,
  formatClock,
  formatTimeAndPlace,
  getMonday,
  getUpcomingSlots,
  isLiveSlot,
  type WeekSlot
} from '#shared/utils/week'

const props = defineProps<{
  schedules: ScheduleWithSubject[]
  dayStatus: DayStatusResult
  now: Date
}>()

const today = computed(() => formatYMDDate(props.now))
const minutes = computed(() => props.now.getHours() * 60 + props.now.getMinutes())
const nextMondayYmd = computed(() => formatYMDDate(addDays(getMonday(props.now), 7)))

const upcoming = computed(() => getUpcomingSlots(props.schedules, props.now))
const upcomingToday = computed(() => upcoming.value.filter(s => s.date === today.value))

const nameOf = (schedule: ScheduleWithSubject) => schedule.subject?.name || 'Mata kuliah'

const dateLine = computed(() => {
  const date = formatIndonesianDate(props.now)
  return props.dayStatus.status === 'Holiday' ? `${date}, ${props.dayStatus.description}` : date
})

const headline = computed(() => {
  const [current, following] = upcomingToday.value

  if (current) {
    const schedule = current.schedule
    const after = following
      ? `Setelah itu ${nameOf(following.schedule)}, jam ${formatTimeAndPlace(following.schedule)}.`
      : 'Setelah itu tidak ada kuliah lagi hari ini.'

    return timeToMinutes(schedule.timeStart) <= minutes.value
      ? {
          title: `${nameOf(schedule)}, sampai ${formatTimeAndPlace(schedule, schedule.timeEnd)}`,
          detail: `Sedang berlangsung. ${after}`
        }
      : {
          title: `${nameOf(schedule)}, jam ${formatTimeAndPlace(schedule)}`,
          detail: `Selesai ${formatClock(schedule.timeEnd)}. ${after}`
        }
  }

  const hadClass = buildWeek(props.schedules, getMonday(props.now)).some(s => s.date === today.value && isLiveSlot(s))
  const next = upcoming.value[0]
  return {
    title: hadClass ? 'Kuliah hari ini sudah selesai' : 'Tidak ada kuliah hari ini',
    detail: next
      ? `Berikutnya ${nameOf(next.schedule)}, ${next.schedule.day}${next.date >= nextMondayYmd.value ? ' depan' : ''} jam ${formatTimeAndPlace(next.schedule)}.`
      : 'Belum ada kuliah lagi sampai akhir minggu depan.'
  }
})

// Perubahan yang masih akan terjadi, minggu ini dan minggu depan
const notices = computed(() => {
  const monday = getMonday(props.now)
  return [...buildWeek(props.schedules, monday), ...buildWeek(props.schedules, addDays(monday, 7))]
    .filter(s => s.date >= today.value && ['moved', 'extra', 'skipped'].includes(s.state))
    .map(toNotice)
})

function toNotice(slot: WeekSlot) {
  const { schedule, related } = slot
  const name = nameOf(schedule)
  const week = slot.date >= nextMondayYmd.value ? 'minggu depan' : 'minggu ini'
  const when = `${schedule.day} ${formatTimeAndPlace(schedule)}`

  if (slot.state === 'skipped') {
    return { key: slot.key, title: `${name} ditiadakan ${week}`, detail: `Tidak ada kuliah ${schedule.day} ${formatClock(schedule.timeStart)}.` }
  }
  if (slot.state === 'extra') {
    return { key: slot.key, title: `${name} ada kuliah tambahan ${week}`, detail: `${when}, hanya sekali.` }
  }
  return {
    key: slot.key,
    title: `${name} pindah ${week}`,
    detail: related ? `Dari ${related.day} ${formatClock(related.timeStart)} ke ${when}.` : `Menjadi ${when}.`
  }
}
</script>

<template>
  <section class="flex flex-wrap items-end gap-x-16 gap-y-8">
    <div class="min-w-0 flex-[999_1_32rem] max-sm:basis-full">
      <p class="text-lg text-muted">
        {{ dateLine }}
      </p>
      <h1 class="mt-3 font-display text-[clamp(2.25rem,5.6vw,4.25rem)]/[1.05] font-semibold tracking-tight text-balance text-highlighted">
        {{ headline.title }}
      </h1>
      <p class="mt-5 max-w-[60ch] text-lg text-muted">
        {{ headline.detail }}
      </p>
    </div>
    <ul
      v-if="notices.length"
      aria-label="Perubahan jadwal"
      class="flex flex-[1_1_19rem] flex-col gap-2"
    >
      <li
        v-for="notice in notices"
        :key="notice.key"
        class="rounded-sm bg-change-soft px-5 py-4"
      >
        <h2 class="text-lg/snug font-bold text-change-text">
          {{ notice.title }}
        </h2>
        <p class="mt-1 text-highlighted">
          {{ notice.detail }}
        </p>
      </li>
    </ul>
  </section>
</template>
