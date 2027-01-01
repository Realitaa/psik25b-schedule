<script setup lang="ts">
import { DAYS_LIST, formatYMDDate } from '#shared/utils/date'
import {
  addDays,
  buildWeek,
  formatClockRange,
  formatShortDate,
  formatShortPlace,
  getMonday,
  getSemesterWeeks,
  getSlotLabel,
  getSubjectTapes,
  isLiveSlot,
  parseYMD,
  shiftYMD,
  type WeekSlot
} from '#shared/utils/week'

const { data, save } = useAdminData()
const timetable = computed(() => data.value!.timetable)

const thisMonday = formatYMDDate(getMonday(new Date()))
const today = formatYMDDate(new Date())
const monday = ref(thisMonday)
const showExtra = ref(false)

const week = computed(() => getSemesterWeeks(timetable.value).find(w => w.monday === monday.value))
const title = computed(() => {
  const range = `${formatShortDate(monday.value)} – ${formatShortDate(shiftYMD(monday.value, 6))}`
  return week.value ? `Minggu ${week.value.number}, ${range}` : range
})

const tapes = computed(() => getSubjectTapes(timetable.value.subjects))
const slots = computed(() => buildWeek(timetable.value, parseYMD(monday.value), data.value!.events))
const days = computed(() => DAYS_LIST.map((name, i) => {
  const date = formatYMDDate(addDays(parseYMD(monday.value), i))
  return { name, date, slots: slots.value.filter(s => s.date === date) }
}).filter((day, i) => i < 5 || day.slots.length > 0))

async function undo(slot: WeekSlot) {
  await save(() => $fetch(`/api/changes/${slot.change!.id}`, { method: 'DELETE' }),
    slot.state === 'extra' ? 'Kuliah tambahan dihapus' : 'Kembali ke jadwal biasa')
}
</script>

<template>
  <div>
    <DashboardPageTitle
      title="Jadwal"
      description="Pilih pertemuan untuk memindah atau meniadakannya."
    >
      <UButton
        v-if="timetable.subjects.length"
        label="Tambah kuliah sekali"
        size="xl"
        @click="showExtra = true"
      />
    </DashboardPageTitle>

    <p v-if="!data!.activeYear">
      Belum ada tahun ajaran aktif. <NuxtLink
        to="/dashboard/blocks"
        class="font-semibold text-primary underline"
      >Pilih tahun ajaran</NuxtLink>
    </p>

    <template v-else>
      <div class="mb-6 flex flex-wrap items-center gap-2">
        <UButton
          icon="i-lucide-chevron-left"
          aria-label="Minggu sebelumnya"
          color="neutral"
          variant="soft"
          size="xl"
          @click="monday = shiftYMD(monday, -7)"
        />
        <UButton
          icon="i-lucide-chevron-right"
          aria-label="Minggu berikutnya"
          color="neutral"
          variant="soft"
          size="xl"
          @click="monday = shiftYMD(monday, 7)"
        />
        <h2
          role="status"
          class="ml-2 font-display text-2xl font-semibold text-highlighted"
        >
          {{ title }}
        </h2>
        <span
          v-if="week?.block"
          class="text-lg text-muted"
        >{{ week.block.name }}</span>
        <UButton
          v-if="monday !== thisMonday"
          label="Ke minggu ini"
          color="neutral"
          variant="ghost"
          size="xl"
          @click="monday = thisMonday"
        />
      </div>

      <section
        v-for="day in days"
        :key="day.date"
        class="grid gap-x-6 gap-y-2 py-3 sm:grid-cols-[7rem_minmax(0,1fr)]"
      >
        <h3 :class="['pt-3 font-bold text-highlighted', { 'underline decoration-2 underline-offset-4': day.date === today }]">
          {{ day.name }} <span class="font-normal text-muted">{{ formatShortDate(day.date) }}</span>
        </h3>
        <p
          v-if="day.slots.length === 0"
          class="pt-3 text-muted max-sm:pt-0"
        >
          Tidak ada kuliah
        </p>
        <ul
          v-else
          class="flex flex-col gap-1.5"
        >
          <li
            v-for="slot in day.slots"
            :key="slot.key"
            class="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-sm bg-elevated py-1.5 pr-1.5 pl-3"
          >
            <span
              aria-hidden="true"
              :class="['size-6 shrink-0 rounded-sm', { 'border-2 border-dashed border-ink-500': !isLiveSlot(slot) }]"
              :style="isLiveSlot(slot) ? { backgroundColor: tapes.get(slot.subjectId) } : undefined"
            />
            <div class="min-w-0 flex-[1_1_12rem] py-1">
              <p :class="['font-semibold', isLiveSlot(slot) ? 'text-highlighted' : 'text-muted line-through']">
                {{ slot.name }}
              </p>
              <p class="text-muted">
                {{ formatClockRange(slot) }}, {{ formatShortPlace(slot) }}
              </p>
            </div>
            <span
              v-if="getSlotLabel(slot)"
              class="rounded-xs bg-change-soft px-2 py-0.5 text-sm font-bold text-change-text"
            >{{ getSlotLabel(slot) }}</span>
            <div class="flex">
              <UButton
                v-if="slot.change && slot.state !== 'extra'"
                label="Kembalikan"
                color="neutral"
                variant="ghost"
                size="xl"
                @click="undo(slot)"
              />
              <DashboardConfirmButton
                v-else-if="slot.state === 'extra'"
                label="Hapus"
                title="Hapus kuliah tambahan?"
                :description="`${slot.name}, ${formatShortDate(slot.date)}.`"
                confirm-label="Hapus"
                @confirm="undo(slot)"
              />
              <UButton
                v-if="slot.classTimeId"
                label="Ubah"
                color="neutral"
                variant="ghost"
                size="xl"
                :aria-label="`Ubah ${slot.name}, ${day.name}`"
                :to="{ path: '/dashboard/change', query: { id: slot.classTimeId, date: slot.change?.originalDate || slot.date } }"
              />
            </div>
          </li>
        </ul>
      </section>

      <DashboardExtraMeetingModal
        v-model:open="showExtra"
        :timetable="timetable"
        :default-date="monday === thisMonday ? today : monday"
      />
    </template>
  </div>
</template>
