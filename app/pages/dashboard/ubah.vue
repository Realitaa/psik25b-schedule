<script setup lang="ts">
import type { ClassTimeInput, ScheduleChangeSelect, Timetable } from '#shared/types'
import { DAYS_LIST, formatYMDDate } from '#shared/utils/date'
import {
  buildWeek,
  findOverlaps,
  formatClock,
  formatClockRange,
  formatShortDate,
  formatShortPlace,
  getClassTimeRange,
  getDayName,
  getMonday,
  getSemesterWeeks,
  getSlotLabel,
  getSubjectTapes,
  isInRange,
  isLiveSlot,
  parseYMD,
  pickTimeAndPlace,
  planPermanentMove,
  shiftYMD
} from '#shared/utils/week'

type Mode = 'once' | 'always' | 'cancel'

const route = useRoute()
const { data, saving, save } = useAdminData()
const timetable = computed(() => data.value!.timetable)

const classTime = computed(() => timetable.value.classTimes.find(c => c.id === Number(route.query.id)))
const subject = computed(() => timetable.value.subjects.find(s => s.id === classTime.value?.subjectId))
const range = computed(() => classTime.value ? getClassTimeRange(classTime.value, timetable.value) : { start: null, end: null })
const tape = computed(() => getSubjectTapes(timetable.value.subjects).get(subject.value?.id || 0))

// Pertemuan yang bisa dipilih: dari 4 minggu lalu sampai masa kuliahnya selesai
const meetings = computed(() => {
  if (!classTime.value) return []
  const dayIndex = DAYS_LIST.indexOf(classTime.value.day)
  const first = shiftYMD(formatYMDDate(getMonday(new Date())), dayIndex - 28)
  const dates = Array.from({ length: 30 }, (_, i) => shiftYMD(first, i * 7)).filter(d => isInRange(d, range.value))
  const selected = String(route.query.date || '')
  if (getDayName(selected || first) === classTime.value.day && selected && isInRange(selected, range.value) && !dates.includes(selected)) dates.push(selected)
  return dates.sort()
})

const mode = ref<Mode>('once')
const originalDate = ref('')
const newDate = ref('')
const time = ref(emptyTime())
const day = ref('Senin')

// Mengisi form dari jadwal sekarang, atau dari perubahan yang sudah ada
watch([classTime, () => route.query.date], ([current]) => {
  if (!current) return
  const today = formatYMDDate(new Date())
  const wanted = String(route.query.date || '')
  originalDate.value = meetings.value.includes(wanted) ? wanted : meetings.value.find(d => d >= today) || meetings.value.at(-1) || ''
  day.value = current.day
}, { immediate: true })

watch([originalDate, classTime], () => {
  if (!classTime.value) return
  const change = timetable.value.changes.find(c => c.scheduleId === classTime.value!.id && c.originalDate === originalDate.value)
  const moved = change?.kind === 'moved'
  newDate.value = moved ? change.newDate! : originalDate.value
  time.value = moved
    ? { ...pickTimeAndPlace(classTime.value), ...pickTimeAndPlace({ ...change, timeStart: change.timeStart!, timeEnd: change.timeEnd! }) }
    : pickTimeAndPlace(classTime.value)
}, { immediate: true })

const modes = computed(() => [
  { value: 'once' as const, title: 'Pindah sekali', text: 'Hanya pertemuan ini. Boleh lebih awal, atau di minggu lain.' },
  { value: 'always' as const, title: 'Pindah seterusnya', text: `Mulai minggu itu${range.value.end ? ` sampai ${formatShortDate(range.value.end)}` : ''}. Minggu sebelumnya tidak berubah.` },
  { value: 'cancel' as const, title: 'Tiadakan', text: 'Tidak ada kuliah dan tidak ada pengganti.' }
])

const input = computed<ClassTimeInput>(() => ({ ...time.value, day: day.value }))

// Jadwal seandainya perubahan ini disimpan
const draft = computed<Timetable>(() => {
  const base = timetable.value
  const current = classTime.value
  if (!current || !originalDate.value) return base

  if (mode.value === 'always') {
    const plan = planPermanentMove(current, base, originalDate.value, input.value)
    if (!plan) return base
    const history = plan.history ? [{ ...plan.history, id: -current.id }] : []
    return {
      ...base,
      classTimes: [...base.classTimes.filter(c => c.id !== current.id), plan.updated, ...history],
      changes: base.changes
        .filter(c => c.scheduleId !== current.id || c.originalDate! < plan.monday)
        .map(c => c.scheduleId === current.id && plan.history ? { ...c, scheduleId: -current.id } : c)
    }
  }

  const change: ScheduleChangeSelect = {
    ...time.value,
    id: -1,
    subjectId: current.subjectId,
    scheduleId: current.id,
    kind: mode.value === 'once' ? 'moved' : 'cancelled',
    originalDate: originalDate.value,
    newDate: mode.value === 'once' ? newDate.value : null
  }
  return {
    ...base,
    changes: [...base.changes.filter(c => c.scheduleId !== current.id || c.originalDate !== originalDate.value), change]
  }
})

const isMine = (id?: number) => Math.abs(id || 0) === classTime.value?.id

const preview = computed(() => {
  if (!originalDate.value) return []
  const numbers = new Map(getSemesterWeeks(timetable.value).map(w => [w.monday, w.number]))
  const center = formatYMDDate(getMonday(parseYMD(originalDate.value)))
  const weeks = new Set(Array.from({ length: 7 }, (_, i) => shiftYMD(center, (i - 1) * 7)))
  if (mode.value === 'once' && newDate.value) weeks.add(formatYMDDate(getMonday(parseYMD(newDate.value))))

  return [...weeks].sort().map((monday) => {
    const before = buildWeek(timetable.value, parseYMD(monday)).filter(s => isMine(s.classTimeId))
    const after = buildWeek(draft.value, parseYMD(monday)).filter(s => isMine(s.classTimeId))
    const live = after.filter(isLiveSlot)
    const describe = (slots: typeof after) => slots.map(s => `${s.date} ${s.state} ${s.timeStart} ${s.timeEnd} ${formatShortPlace(s)}`).join()
    return {
      monday,
      label: numbers.has(monday) ? `Minggu ${numbers.get(monday)}` : formatShortDate(monday),
      live: live.length > 0,
      changed: describe(before) !== describe(after),
      text: live.length
        ? live.map(s => `${getDayName(s.date)} ${formatShortDate(s.date)}, ${formatClockRange(s)}, ${formatShortPlace(s)}`).join('; ')
        : after[0] ? getSlotLabel(after[0]) : 'Tidak ada'
    }
  })
})

const overlaps = computed(() => {
  if (!originalDate.value || mode.value === 'cancel') return []
  const own = (s: { classTimeId?: number }) => isMine(s.classTimeId)
  if (mode.value === 'once') {
    return newDate.value ? findOverlaps(draft.value, { date: newDate.value, ...time.value }, own).map(s => s.name) : []
  }
  const first = shiftYMD(formatYMDDate(getMonday(parseYMD(originalDate.value))), DAYS_LIST.indexOf(day.value))
  return Array.from({ length: 30 }, (_, i) => shiftYMD(first, i * 7))
    .filter(date => isInRange(date, range.value))
    .flatMap(date => findOverlaps(draft.value, { date, ...time.value }, own).map(s => s.name))
})

const droppedChanges = computed(() => mode.value === 'always' && originalDate.value
  ? timetable.value.changes.filter(c => c.scheduleId === classTime.value?.id && c.originalDate! >= formatYMDDate(getMonday(parseYMD(originalDate.value)))).length
  : 0)

async function submit() {
  const id = classTime.value!.id
  const saved = await save<unknown>(() => mode.value === 'always'
    ? $fetch(`/api/class-times/${id}/move`, { method: 'POST', body: { ...input.value, from: originalDate.value } })
    : $fetch('/api/changes', {
        method: 'POST',
        body: mode.value === 'once'
          ? { kind: 'moved', scheduleId: id, originalDate: originalDate.value, newDate: newDate.value, ...time.value }
          : { kind: 'cancelled', scheduleId: id, originalDate: originalDate.value }
      }), 'Perubahan disimpan')
  if (saved) await navigateTo('/dashboard')
}
</script>

<template>
  <div v-if="!classTime || !subject">
    <DashboardPageTitle title="Waktu kuliah tidak ditemukan" />
    <UButton
      to="/dashboard"
      label="Kembali ke jadwal"
      size="xl"
    />
  </div>
  <div v-else>
    <DashboardPageTitle
      :title="`Ubah jadwal ${subject.name}`"
      :description="`Sekarang setiap ${classTime.day}, ${formatClockRange(classTime)}, ${formatShortPlace(classTime)}.`"
    />

    <p v-if="meetings.length === 0">
      Masa kuliahnya sudah selesai. <NuxtLink
        :to="`/dashboard/matkul/${subject.id}`"
        class="font-semibold text-primary underline"
      >Atur masa kuliah</NuxtLink>
    </p>
    <div
      v-else
      class="flex flex-wrap items-start gap-x-14 gap-y-10"
    >
      <form
        class="flex min-w-0 flex-[999_1_24rem] flex-col gap-8 max-sm:basis-full"
        @submit.prevent="submit"
      >
        <UFormField label="Pertemuan yang diubah">
          <USelect
            v-model="originalDate"
            :items="meetings.map(d => ({ label: `${getDayName(d)}, ${formatShortDate(d)}`, value: d }))"
            size="xl"
            class="w-full"
          />
        </UFormField>

        <fieldset>
          <legend class="mb-3 text-lg font-bold text-highlighted">
            Apa yang berubah?
          </legend>
          <div class="flex flex-col gap-1.5">
            <label
              v-for="option in modes"
              :key="option.value"
              :class="['flex cursor-pointer gap-3.5 rounded-sm px-4 py-3.5', mode === option.value ? 'bg-today' : 'bg-elevated']"
            >
              <input
                v-model="mode"
                type="radio"
                name="mode"
                :value="option.value"
                class="mt-0.5 size-5 shrink-0 accent-(--ui-text-highlighted)"
              >
              <span>
                <span class="block font-bold text-highlighted">{{ option.title }}</span>
                <span class="text-toned">{{ option.text }}</span>
              </span>
            </label>
          </div>
        </fieldset>

        <fieldset
          v-if="mode !== 'cancel'"
          class="flex flex-col gap-4"
        >
          <legend class="mb-3 text-lg font-bold text-highlighted">
            Jadwal barunya
          </legend>
          <UFormField
            v-if="mode === 'once'"
            label="Tanggal"
            required
          >
            <UInput
              v-model="newDate"
              type="date"
              size="xl"
              class="w-full"
              required
            />
          </UFormField>
          <UFormField
            v-else
            label="Hari"
          >
            <USelect
              v-model="day"
              :items="DAYS_LIST"
              size="xl"
              class="w-full"
            />
          </UFormField>
          <DashboardTimePlaceFields v-model="time" />
        </fieldset>

        <DashboardOverlapNotice :names="overlaps" />
        <p
          v-if="droppedChanges"
          class="text-toned"
        >
          {{ droppedChanges }} perubahan sekali jalan setelah tanggal ini ikut dihapus, karena harinya sudah berbeda.
        </p>

        <div class="flex flex-wrap gap-2">
          <UButton
            type="submit"
            label="Simpan perubahan"
            size="xl"
            :loading="saving"
          />
          <UButton
            to="/dashboard"
            label="Batal"
            color="neutral"
            variant="ghost"
            size="xl"
          />
        </div>
      </form>

      <section
        aria-labelledby="hasil"
        class="min-w-0 flex-[1_1_20rem]"
      >
        <h2
          id="hasil"
          class="mb-3 text-lg font-bold text-highlighted"
        >
          Hasilnya
        </h2>
        <ol class="flex flex-col gap-1">
          <li
            v-for="row in preview"
            :key="row.monday"
            class="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-3"
          >
            <span class="text-muted">{{ row.label }}</span>
            <span
              :class="[
                'rounded-sm border-2 px-3.5 py-2 font-semibold',
                !row.live ? 'border-dashed border-ink-500 text-muted' : row.changed ? 'border-transparent text-tape-ink' : 'border-transparent bg-elevated text-highlighted'
              ]"
              :style="row.live && row.changed ? { backgroundColor: tape } : undefined"
            >{{ row.text }}</span>
          </li>
        </ol>
        <p class="mt-4 text-muted">
          Jadwal tetap {{ mode === 'always' ? `menjadi ${day} ${formatClock(time.timeStart)}` : 'tidak berubah' }}.
        </p>
      </section>
    </div>
  </div>
</template>
