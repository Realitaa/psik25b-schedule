<script setup lang="ts">
import type { ClassTimeSelect, CreateSubjectDTO, SubjectPeriodSelect } from '#shared/types'
import { formatYMDDate, sortSchedulesByDayAndTime } from '#shared/utils/date'
import { formatClockRange, formatPlace, formatShortDate, getPeriodRange, getSubjectTapes } from '#shared/utils/week'

const route = useRoute()
const { data, saving, save } = useAdminData()
const timetable = computed(() => data.value!.timetable)
const subject = computed(() => timetable.value.subjects.find(s => s.id === Number(route.params.id)))
const tape = computed(() => getSubjectTapes(timetable.value.subjects).get(subject.value?.id || 0))
const today = formatYMDDate(new Date())

const periods = computed(() => timetable.value.periods
  .filter(p => p.subjectId === subject.value?.id)
  .map((period) => {
    const block = timetable.value.blocks.find(b => b.id === period.blockId)
    const range = getPeriodRange(period, timetable.value.blocks)
    const note = block && period.endDate && period.endDate > block.endDate!
      ? `, lanjut setelah ${block.name}`
      : block && period.endDate && period.endDate < block.endDate!
        ? `, selesai sebelum ${block.name} berakhir`
        : ''
    return {
      period,
      title: block?.name || 'Sepanjang semester',
      start: range.start || '',
      dates: range.start || range.end
        ? `${range.start ? formatShortDate(range.start) : 'Awal semester'} – ${range.end ? formatShortDate(range.end) : 'akhir semester'}${note}`
        : 'Tanpa batas tanggal',
      times: sortSchedulesByDayAndTime(timetable.value.classTimes.filter(c => c.periodId === period.id))
        .sort((a, b) => Number(isReplaced(a)) - Number(isReplaced(b)))
    }
  })
  .sort((a, b) => a.start.localeCompare(b.start)))

/** Jadwal lama yang sudah digantikan oleh pindah permanen */
function isReplaced(time: ClassTimeSelect) {
  return Boolean(time.validUntil && time.validUntil < today)
}

function timeNote(time: ClassTimeSelect) {
  if (time.validUntil) return `sampai ${formatShortDate(time.validUntil)}`
  return time.validFrom && time.validFrom > today ? `mulai ${formatShortDate(time.validFrom)}` : ''
}

// Jendela
const showSubject = ref(false)
const showAddBlock = ref(false)
const showPeriod = ref(false)
const editingPeriod = ref<SubjectPeriodSelect | null>(null)
const showTime = ref(false)
const editingTime = ref<ClassTimeSelect | null>(null)
const timePeriodId = ref(0)

function editPeriod(period: SubjectPeriodSelect) {
  editingPeriod.value = period
  showPeriod.value = true
}

function editTime(periodId: number, time: ClassTimeSelect | null) {
  timePeriodId.value = periodId
  editingTime.value = time
  showTime.value = true
}

async function saveSubject(form: CreateSubjectDTO) {
  if (await save(() => $fetch<unknown>(`/api/subjects/${subject.value!.id}`, { method: 'PUT', body: form }), 'Mata kuliah disimpan')) showSubject.value = false
}

async function removeSubject() {
  const id = subject.value!.id
  if (await save(() => $fetch<unknown>(`/api/subjects/${id}`, { method: 'DELETE' }), 'Mata kuliah dihapus')) await navigateTo('/dashboard/subjects')
}

const removePeriod = (id: number) => save(() => $fetch<unknown>(`/api/periods/${id}`, { method: 'DELETE' }), 'Mata kuliah dikeluarkan dari blok')
const removeTime = (id: number) => save(() => $fetch<unknown>(`/api/class-times/${id}`, { method: 'DELETE' }), 'Waktu kuliah dihapus')
</script>

<template>
  <div v-if="!subject">
    <DashboardPageTitle title="Mata kuliah tidak ditemukan" />
    <UButton
      to="/dashboard/subjects"
      label="Lihat semua mata kuliah"
      size="xl"
    />
  </div>
  <div v-else>
    <DashboardPageTitle
      :title="subject.name"
      :description="subject.lecturers.map(l => l.name).join(', ') || 'Dosen belum ditentukan'"
    >
      <UButton
        label="Ubah nama dan dosen"
        color="neutral"
        variant="soft"
        size="xl"
        @click="showSubject = true"
      />
      <DashboardConfirmButton
        label="Hapus"
        :title="`Hapus ${subject.name}?`"
        description="Semua waktu kuliah, tugas, dan event-nya ikut terhapus. Ini tidak bisa dibatalkan."
        confirm-label="Hapus mata kuliah"
        @confirm="removeSubject"
      />
    </DashboardPageTitle>

    <section aria-labelledby="waktu">
      <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2
          id="waktu"
          class="font-display text-2xl font-semibold text-highlighted"
        >
          Waktu kuliah
        </h2>
        <UButton
          label="Tambah ke blok"
          color="neutral"
          variant="soft"
          size="xl"
          @click="showAddBlock = true"
        />
      </div>
      <p
        v-if="periods.length === 0"
        class="text-muted"
      >
        Tambahkan ke blok untuk mulai mengisi hari dan jamnya.
      </p>
      <div class="flex flex-col gap-10">
        <div
          v-for="{ period, title, dates, times } in periods"
          :key="period.id"
        >
          <div class="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1">
            <span
              aria-hidden="true"
              class="size-7 rounded-sm"
              :style="{ backgroundColor: tape }"
            />
            <div class="min-w-0 flex-[1_1_14rem]">
              <h3 class="text-lg/snug font-bold text-highlighted">
                {{ title }}
              </h3>
              <p class="text-muted">
                {{ dates }}
              </p>
            </div>
            <div class="flex flex-wrap">
              <UButton
                label="Atur masa kuliah"
                color="neutral"
                variant="ghost"
                size="xl"
                @click="editPeriod(period)"
              />
              <DashboardConfirmButton
                label="Keluarkan"
                :title="`Keluarkan dari ${title}?`"
                description="Semua waktu kuliahnya di sini ikut terhapus, termasuk riwayatnya. Kalau kuliahnya hanya selesai lebih cepat, pakai Atur masa kuliah."
                confirm-label="Keluarkan"
                @confirm="removePeriod(period.id)"
              />
            </div>
          </div>
          <ul class="flex flex-col gap-1.5">
            <li
              v-for="time in times"
              :key="time.id"
              :class="['flex flex-wrap items-center gap-x-4 rounded-sm bg-elevated py-1.5 pr-1.5 pl-4', { 'text-muted': isReplaced(time) }]"
            >
              <p class="min-w-0 flex-[1_1_14rem] py-1.5">
                <span :class="['font-semibold', { 'text-highlighted': !isReplaced(time) }]">{{ time.day }}, {{ formatClockRange(time) }}</span>
                {{ formatPlace(time) }}
                <span
                  v-if="timeNote(time)"
                  class="text-muted"
                >({{ timeNote(time) }})</span>
              </p>
              <div class="flex flex-wrap">
                <UButton
                  v-if="!isReplaced(time)"
                  label="Pindahkan"
                  color="neutral"
                  variant="ghost"
                  size="xl"
                  :to="{ path: '/dashboard/change', query: { id: time.id } }"
                />
                <UButton
                  label="Betulkan"
                  color="neutral"
                  variant="ghost"
                  size="xl"
                  @click="editTime(period.id, time)"
                />
                <DashboardConfirmButton
                  label="Hapus"
                  icon="i-lucide-trash-2"
                  icon-only
                  title="Hapus waktu kuliah ini?"
                  :description="`${time.day}, ${formatClockRange(time)} hilang dari semua minggu, termasuk yang sudah lewat.`"
                  confirm-label="Hapus"
                  @confirm="removeTime(time.id)"
                />
              </div>
            </li>
          </ul>
          <UButton
            label="Tambah waktu kuliah"
            icon="i-lucide-plus"
            color="neutral"
            variant="ghost"
            size="xl"
            class="mt-1"
            @click="editTime(period.id, null)"
          />
        </div>
      </div>
    </section>

    <DashboardEventManager
      class="mt-14"
      :subject-id="subject.id"
    />

    <DashboardSubjectModal
      v-model:open="showSubject"
      :subject="subject"
      :lecturer-shortnames-list="data!.lecturers.map(l => `${l.shortname} - ${l.name}`)"
      :loading="saving"
      @submit="saveSubject"
    />
    <DashboardAddToBlockModal
      v-model:open="showAddBlock"
      :subject-id="subject.id"
      :timetable="timetable"
    />
    <DashboardPeriodModal
      v-model:open="showPeriod"
      :period="editingPeriod"
      :blocks="timetable.blocks"
    />
    <DashboardClassTimeModal
      v-model:open="showTime"
      :period-id="timePeriodId"
      :class-time="editingTime"
    />
  </div>
</template>
