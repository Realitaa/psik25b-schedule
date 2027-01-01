<script setup lang="ts">
import type { EventSelect, HolidayItem, Timetable } from '#shared/types'
import { formatIndonesianDate, formatYMDDate, timeToMinutes } from '#shared/utils/date'
import { formatHolidayName } from '#shared/utils/holiday'
import {
  addDays,
  buildWeek,
  formatClock,
  formatShortDate,
  formatTimeAndPlace,
  getDayName,
  getMonday,
  getSlotLabel,
  getUpcomingSlots,
  isLiveSlot,
  type WeekSlot
} from '#shared/utils/week'

const props = defineProps<{
  timetable: Timetable
  events: EventSelect[]
  holidays: HolidayItem[]
  now: Date
}>()

const today = computed(() => formatYMDDate(props.now))
const minutes = computed(() => props.now.getHours() * 60 + props.now.getMinutes())
const nextMondayYmd = computed(() => formatYMDDate(addDays(getMonday(props.now), 7)))

const upcoming = computed(() => getUpcomingSlots(props.timetable, props.now, props.events))
const upcomingToday = computed(() => upcoming.value.filter(s => s.date === today.value))

const dateLine = computed(() => {
  const date = formatIndonesianDate(props.now)
  const holiday = props.holidays.find(h => h.date === today.value)
  return holiday ? `${date}, ${formatHolidayName(holiday)}` : date
})

const headline = computed(() => {
  const [current, following] = upcomingToday.value

  if (current) {
    const after = following
      ? `Setelah itu ${following.name}, jam ${formatTimeAndPlace(following)}.`
      : 'Setelah itu tidak ada kuliah lagi hari ini.'

    return timeToMinutes(current.timeStart) <= minutes.value
      ? {
          title: `${current.name}, sampai ${formatTimeAndPlace(current, current.timeEnd)}`,
          detail: `Sedang berlangsung. ${after}`
        }
      : {
          title: `${current.name}, jam ${formatTimeAndPlace(current)}`,
          detail: `Selesai ${formatClock(current.timeEnd)}. ${after}`
        }
  }

  const hadClass = buildWeek(props.timetable, getMonday(props.now), props.events).some(s => s.date === today.value && isLiveSlot(s))
  const next = upcoming.value[0]
  return {
    title: hadClass ? 'Kuliah hari ini sudah selesai' : 'Tidak ada kuliah hari ini',
    detail: next
      ? `Berikutnya ${next.name}, ${getDayName(next.date)}${next.date >= nextMondayYmd.value ? ' depan' : ''} jam ${formatTimeAndPlace(next)}.`
      : 'Belum ada kuliah lagi sampai akhir minggu depan.'
  }
})

// Perubahan yang masih akan terjadi, minggu ini dan minggu depan
const notices = computed(() => {
  const monday = getMonday(props.now)
  return [...buildWeek(props.timetable, monday), ...buildWeek(props.timetable, addDays(monday, 7))]
    .filter(s => s.date >= today.value && ['moved', 'extra', 'skipped', 'adjusted'].includes(s.state))
    .map(toNotice)
})

function toNotice(slot: WeekSlot) {
  const { name, related } = slot
  const day = getDayName(slot.date)
  const week = slot.date >= nextMondayYmd.value ? 'minggu depan' : 'minggu ini'
  const when = `${day} ${formatTimeAndPlace(slot)}`

  if (slot.state === 'skipped') {
    return { key: slot.key, title: `${name} ditiadakan ${week}`, detail: `Tidak ada kuliah ${day} ${formatClock(slot.timeStart)}.` }
  }
  if (slot.state === 'extra') {
    return { key: slot.key, title: `${name} ada kuliah tambahan ${week}`, detail: `${when}, hanya sekali.` }
  }
  if (slot.state === 'adjusted') {
    // "Jadi daring, semula 08.00–10.30": bagian pertama untuk judul, sisanya untuk rincian
    const label = getSlotLabel(slot)
    const original = label.match(/semula .*/i)?.[0].toLowerCase()
    const what = label.startsWith('Semula') ? 'ganti jam' : label.split(',')[0]!.toLowerCase()
    return { key: slot.key, title: `${name} ${what} ${week}`, detail: `${[when, original].filter(Boolean).join(', ')}.` }
  }
  return {
    key: slot.key,
    title: `${name} pindah ke ${week}`,
    detail: related
      ? `Dari ${getDayName(related.date)} ${formatShortDate(related.date)} ${formatClock(related.timeStart)} ke ${when}.`
      : `Menjadi ${when}.`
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
