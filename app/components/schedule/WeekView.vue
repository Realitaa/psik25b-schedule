<script setup lang="ts">
import type { EventSelect, Timetable } from '#shared/types'
import { DAYS_LIST, formatIndonesianDate, formatYMDDate, timeToMinutes } from '#shared/utils/date'
import {
  addDays,
  buildWeek,
  formatShortDate,
  getDayName,
  getMonday,
  getSemesterWeeks,
  getSlotLabel,
  isLiveSlot,
  parseYMD,
  shiftYMD,
  type WeekSlot
} from '#shared/utils/week'

const props = defineProps<{
  timetable: Timetable
  events: EventSelect[]
  tapes: Map<number, string>
  now: Date
}>()

const today = computed(() => formatYMDDate(props.now))
const thisMonday = computed(() => formatYMDDate(getMonday(props.now)))
const weekOf = (date: string) => buildWeek(props.timetable, parseYMD(date), props.events)

// Di akhir pekan tanpa kuliah tersisa, minggu depan lebih berguna
const isWeekendOver = props.now.getDay() % 6 === 0
  && !weekOf(thisMonday.value).some(s => s.date >= today.value && isLiveSlot(s))
const selected = ref(isWeekendOver ? shiftYMD(thisMonday.value, 7) : thisMonday.value)

const monday = computed(() => parseYMD(selected.value))
const slots = computed(() => weekOf(selected.value))

// Pita semester. Kosong selama blok belum bertanggal, lalu hanya ada minggu ini dan minggu depan.
const weeks = computed(() => getSemesterWeeks(props.timetable).map(week => ({
  ...week,
  isNow: week.monday === thisMonday.value,
  hasChange: weekOf(week.monday).some(isChange)
})))
const week = computed(() => weeks.value.find(w => w.monday === selected.value))

const groups = computed(() => {
  const result: { title: string, range: string, weeks: typeof weeks.value }[] = []
  let previous: number | null | undefined
  for (const item of weeks.value) {
    const id = item.block?.id ?? null
    if (id !== previous) {
      result.push({
        title: item.block?.name || 'Di luar blok',
        range: item.block ? `${formatShortDate(item.block.startDate!)} – ${formatShortDate(item.block.endDate!)}` : '',
        weeks: []
      })
    }
    result.at(-1)!.weeks.push(item)
    previous = id
  }
  return result
})

const canGo = (amount: number) => {
  const target = shiftYMD(selected.value, amount * 7)
  const known = weeks.value.length ? weeks.value.map(w => w.monday) : []
  const allowed = [...known, thisMonday.value, shiftYMD(thisMonday.value, 7)].sort()
  return target >= allowed[0]! && target <= allowed.at(-1)!
}
const go = (amount: number) => {
  selected.value = shiftYMD(selected.value, amount * 7)
}

const shortDate = (date: Date) => formatIndonesianDate(date, { day: 'numeric', month: 'short' })

const days = computed(() => DAYS_LIST.map((name, i) => {
  const date = addDays(monday.value, i)
  const ymd = formatYMDDate(date)
  const daySlots = slots.value.filter(s => s.dayIndex === i)
  return {
    name,
    index: i,
    date,
    ymd,
    slots: daySlots,
    isToday: ymd === today.value,
    hasChange: daySlots.some(isChange)
  }
}).filter(day => day.index < 5 || day.slots.length > 0))

const hours = computed(() => {
  const starts = slots.value.map(s => Math.floor(timeToMinutes(s.timeStart) / 60))
  const ends = slots.value.map(s => Math.ceil(timeToMinutes(s.timeEnd) / 60))
  const start = Math.min(8, ...starts)
  const end = Math.max(16, ...ends)
  return { start, end, labels: Array.from({ length: end - start }, (_, i) => `${String(start + i).padStart(2, '0')}.00`) }
})

const heading = computed(() => {
  const last = days.value.at(-1)?.date || monday.value
  const name = selected.value === thisMonday.value
    ? 'Minggu ini'
    : selected.value === shiftYMD(thisMonday.value, 7) ? 'Minggu depan' : week.value ? `Minggu ${week.value.number}` : 'Minggu'
  return `${name}, ${shortDate(monday.value)} – ${shortDate(last)}`
})

function isChange(slot: WeekSlot) {
  return ['moved', 'extra', 'away', 'skipped', 'adjusted'].includes(slot.state)
}

// Pindah di dalam minggu yang sama cukup disebut sekali, lewat pertemuan asalnya
const changes = computed(() => slots.value
  .filter(s => isChange(s) && !(s.state === 'moved' && slots.value.some(o => o.state === 'away' && o.change?.id === s.change?.id)))
  .map(describe))

function describe(slot: WeekSlot) {
  if (slot.state === 'skipped') return `${slot.name} ${getDayName(slot.date)} ditiadakan`
  if (slot.state === 'extra') return `${slot.name} ada kuliah tambahan ${getDayName(slot.date)}`
  const label = getSlotLabel(slot)
  if (slot.state === 'adjusted') return `${slot.name} ${getDayName(slot.date)} ${label.charAt(0).toLowerCase()}${label.slice(1)}`
  return slot.state === 'away' ? `${slot.name} ${label.replace('Pindah', 'pindah')}` : `${slot.name} ${getDayName(slot.date)} pindahan d${label.slice(1)}`
}

// Tampilan ponsel: satu hari
const selectedYmd = ref('')
watch(days, (list) => {
  if (!list.some(d => d.ymd === selectedYmd.value)) {
    selectedYmd.value = (list.find(d => d.isToday) || list[0])?.ymd || ''
  }
}, { immediate: true })
const selectedDay = computed(() => days.value.find(d => d.ymd === selectedYmd.value))
</script>

<template>
  <section aria-labelledby="judul-minggu">
    <!-- Pita semester, tablet dan desktop -->
    <div
      v-if="weeks.length"
      class="mb-12 hidden md:block"
    >
      <div class="flex gap-3">
        <div
          v-for="group in groups"
          :key="group.weeks[0]!.monday"
          class="min-w-0"
          :style="{ flex: `${group.weeks.length} 1 0` }"
        >
          <p class="mb-2 flex items-end justify-between gap-3">
            <span
              class="truncate font-display text-xl font-semibold text-highlighted"
              :title="group.title"
            >{{ group.title }}</span>
            <span
              v-if="group.weeks.length > 4"
              class="truncate text-[0.9375rem] text-muted"
            >{{ group.range }}</span>
          </p>
          <div
            class="grid gap-0.5"
            :style="{ gridTemplateColumns: `repeat(${group.weeks.length}, minmax(0, 1fr))` }"
          >
            <button
              v-for="item in group.weeks"
              :key="item.monday"
              type="button"
              :aria-pressed="item.monday === selected"
              :aria-label="`Minggu ${item.number}, mulai ${formatShortDate(item.monday)}${item.isNow ? ', minggu ini' : ''}${item.hasChange ? ', ada perubahan' : ''}`"
              :class="[
                'relative h-13 cursor-pointer rounded-sm font-semibold tabular-nums focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary',
                item.monday === selected ? 'bg-inverted text-inverted' : item.isNow ? 'bg-today text-highlighted' : 'bg-elevated hover:bg-accented',
                item.monday < thisMonday && item.monday !== selected ? 'text-muted' : ''
              ]"
              @click="selected = item.monday"
            >
              {{ item.number }}
              <span
                v-if="item.hasChange"
                class="absolute bottom-1.5 left-1/2 h-1 w-3.5 max-w-3/5 -translate-x-1/2 rounded-full bg-change"
              />
            </button>
          </div>
        </div>
      </div>
      <p
        v-if="weeks.some(w => w.hasChange)"
        class="mt-3 flex items-center gap-2 text-[0.9375rem] text-muted"
      >
        <span
          aria-hidden="true"
          class="h-1 w-3.5 rounded-full bg-change"
        />
        Minggu yang jadwalnya berubah
      </p>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div>
        <h2
          id="judul-minggu"
          class="font-display text-2xl/tight font-semibold text-highlighted sm:text-3xl/tight"
        >
          {{ heading }}
        </h2>
        <p
          v-if="week"
          class="text-muted md:hidden"
        >
          {{ week.block?.name || 'Di luar blok' }}, minggu {{ week.number }}
        </p>
      </div>
      <div class="flex gap-1.5">
        <UButton
          v-if="selected !== thisMonday"
          label="Ke minggu ini"
          color="neutral"
          variant="soft"
          size="xl"
          @click="selected = thisMonday"
        />
        <UButton
          icon="i-lucide-chevron-left"
          aria-label="Minggu sebelumnya"
          color="neutral"
          variant="soft"
          size="xl"
          :disabled="!canGo(-1)"
          @click="go(-1)"
        />
        <UButton
          icon="i-lucide-chevron-right"
          aria-label="Minggu berikutnya"
          color="neutral"
          variant="soft"
          size="xl"
          :disabled="!canGo(1)"
          @click="go(1)"
        />
      </div>
    </div>
    <p
      role="status"
      class="mt-2 mb-5 text-muted"
    >
      {{ changes.length ? `${changes.join('. ')}.` : 'Tidak ada perubahan jadwal.' }}
    </p>

    <!-- Tablet dan desktop: seminggu penuh -->
    <div
      class="hidden gap-x-2 md:grid"
      :style="{ gridTemplateColumns: `3rem repeat(${days.length}, minmax(0, 1fr))` }"
    >
      <div
        aria-hidden="true"
        class="relative mt-11 text-sm text-muted tabular-nums"
      >
        <span
          v-for="(label, i) in hours.labels"
          :key="label"
          class="absolute left-0"
          :style="{ top: `${i * 4}rem` }"
        >{{ label }}</span>
      </div>
      <div
        v-for="day in days"
        :key="day.ymd"
        class="min-w-0"
      >
        <h3
          :class="[
            'flex h-11 items-center gap-1.5 truncate rounded-t-sm px-3 font-bold md:max-lg:gap-1 md:max-lg:px-2 md:max-lg:text-sm',
            day.isToday ? 'bg-inverted text-inverted' : 'bg-elevated text-highlighted'
          ]"
          :aria-current="day.isToday ? 'date' : undefined"
        >
          {{ day.name }} <span class="truncate font-medium">{{ shortDate(day.date) }}</span>
        </h3>
        <ScheduleDayColumn
          :class="{ 'bg-elevated': day.isToday }"
          :slots="day.slots"
          :tapes="tapes"
          :start-hour="hours.start"
          :end-hour="hours.end"
        />
      </div>
    </div>

    <!-- Ponsel: satu hari -->
    <div class="md:hidden">
      <div
        class="grid gap-1"
        :style="{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }"
      >
        <button
          v-for="day in days"
          :key="day.ymd"
          type="button"
          :aria-pressed="day.ymd === selectedYmd"
          :aria-label="`${formatIndonesianDate(day.date)}${day.isToday ? ', hari ini' : ''}${day.hasChange ? ', ada perubahan' : ''}`"
          :class="[
            'relative h-16 cursor-pointer rounded-sm pb-1.5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary',
            day.ymd === selectedYmd ? 'bg-inverted text-inverted' : day.isToday ? 'bg-today text-highlighted' : 'bg-elevated text-highlighted'
          ]"
          @click="selectedYmd = day.ymd"
        >
          <span class="block text-sm">{{ day.name.slice(0, 3) }}</span>
          <span class="block font-display text-xl/tight font-semibold">{{ day.date.getDate() }}</span>
          <span
            v-if="day.hasChange"
            class="absolute bottom-1 left-1/2 h-1 w-3.5 -translate-x-1/2 rounded-full bg-change"
          />
        </button>
      </div>

      <template v-if="selectedDay">
        <p
          v-if="selectedDay.slots.length === 0"
          class="mt-5 rounded-sm bg-elevated p-5 text-lg"
        >
          {{ selectedDay.name }} tidak ada kuliah.
        </p>
        <div
          v-else
          class="mt-5 grid grid-cols-[3rem_minmax(0,1fr)] gap-x-2"
        >
          <div
            aria-hidden="true"
            class="relative text-sm text-muted tabular-nums"
          >
            <span
              v-for="(label, i) in hours.labels"
              :key="label"
              class="absolute left-0"
              :style="{ top: `${i * 4}rem` }"
            >{{ label }}</span>
          </div>
          <ScheduleDayColumn
            :slots="selectedDay.slots"
            :tapes="tapes"
            :start-hour="hours.start"
            :end-hour="hours.end"
          />
        </div>
      </template>
    </div>
  </section>
</template>
