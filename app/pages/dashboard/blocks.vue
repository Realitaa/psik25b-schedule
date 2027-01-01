<script setup lang="ts">
import type { CreateSemesterDTO, SemesterOverview } from '#shared/types'
import { formatYMDDate } from '#shared/utils/date'
import { formatShortDate, getPeriodRange, getSemesterWeeks, getSubjectTapes, shiftYMD } from '#shared/utils/week'

const { data, saving, save } = useAdminData()
const timetable = computed(() => data.value!.timetable)
const blocks = computed(() => timetable.value.blocks)
const weeks = computed(() => getSemesterWeeks(timetable.value))
const tapes = computed(() => getSubjectTapes(timetable.value.subjects))
const today = formatYMDDate(new Date())

// Semester
const showSemester = ref(false)
const editingSemester = ref<SemesterOverview | null>(null)
const semesterItems = computed(() => [
  ...data.value!.semesters.map(s => ({ label: `Semester ${s.number}`, value: s.id })),
  { label: 'Tidak ada (libur semester)', value: 0 }
])

async function setSemester(id: number) {
  await save(() => $fetch('/api/semesters/active', { method: 'PUT', body: { id: id || null } }), 'Semester aktif diganti')
  selectedId.value = blocks.value[0]?.id ?? null
}

function openSemester(semester: SemesterOverview | null) {
  editingSemester.value = semester
  showSemester.value = true
}

async function submitSemester(form: CreateSemesterDTO) {
  const editing = editingSemester.value
  if (editing) {
    const saved = await save(() => $fetch<unknown>(`/api/semesters/${editing.id}`, { method: 'PUT', body: { number: form.number } }), 'Nomor semester diubah')
    if (saved) showSemester.value = false
    return
  }
  if (!await save(() => $fetch('/api/semesters', { method: 'POST', body: form }), 'Semester ditambahkan')) return
  showSemester.value = false
  if (form.isActive) selectedId.value = blocks.value[0]?.id ?? null
}

async function removeSemester(id: number) {
  await save(() => $fetch<unknown>(`/api/semesters/${id}`, { method: 'DELETE' }), 'Semester dihapus')
}

function describeSemester({ subjectCount, eventCount }: SemesterOverview) {
  return subjectCount ? `${subjectCount} mata kuliah dan ${eventCount} tugas atau event` : 'Belum ada mata kuliah'
}

// Form blok. id null berarti blok baru
const selectedId = ref<number | null>(blocks.value.find(b => b.startDate && b.startDate <= today && b.endDate! >= today)?.id ?? blocks.value[0]?.id ?? null)
const form = reactive({ name: '', startDate: '', endDate: '' })
watch([selectedId, blocks], () => {
  const block = blocks.value.find(b => b.id === selectedId.value)
  form.name = block?.name ?? `Blok ${blocks.value.length + 1}`
  form.startDate = block?.startDate ?? ''
  form.endDate = block?.endDate ?? ''
}, { immediate: true })

const affected = computed(() => timetable.value.periods.filter(p => p.blockId === selectedId.value && selectedId.value !== null && (!p.startDate || !p.endDate)).length)

async function submit() {
  const id = selectedId.value
  const saved = id
    ? await save(() => $fetch(`/api/blocks/${id}`, { method: 'PUT', body: { ...form } }), 'Blok disimpan')
    : await save(() => $fetch('/api/blocks', { method: 'POST', body: { ...form, semesterId: data.value!.activeSemester!.id } }), 'Blok ditambahkan')
  if (saved) selectedId.value = saved.id
}

async function remove(id: number) {
  await save(() => $fetch(`/api/blocks/${id}`, { method: 'DELETE' }), 'Blok dihapus')
  selectedId.value = blocks.value[0]?.id ?? null
}

// Linimasa
const weekIndex = (date: string) => weeks.value.findIndex(w => w.monday <= date && shiftYMD(w.monday, 6) >= date)

function columns(start: string | null, end: string | null) {
  const from = start ? Math.max(weekIndex(start), 0) : 0
  const to = end ? weekIndex(end) : weeks.value.length - 1
  return { gridColumn: `${from + 1} / ${(to === -1 ? weeks.value.length - 1 : Math.max(to, from)) + 2}` }
}

const track = computed(() => ({ gridTemplateColumns: `repeat(${weeks.value.length}, minmax(0, 1fr))` }))

// Blok sejajar dengan nomor minggunya bila semua sudah bertanggal
const aligned = computed(() => weeks.value.length > 0 && blocks.value.every(b => b.startDate && b.endDate))

const rows = computed(() => timetable.value.subjects.flatMap((subject) => {
  const bars = timetable.value.periods.filter(p => p.subjectId === subject.id).map((period) => {
    const range = getPeriodRange(period, blocks.value)
    const block = blocks.value.find(b => b.id === period.blockId)
    const note = !block
      ? 'sepanjang semester'
      : period.endDate && period.endDate > block.endDate!
        ? `lanjut sampai ${formatShortDate(period.endDate)}`
        : period.endDate && period.endDate < block.endDate!
          ? `selesai ${formatShortDate(period.endDate)}`
          : ''
    return { id: period.id, start: range.start || '', style: columns(range.start, range.end), note, block: block?.name }
  }).sort((a, b) => a.start.localeCompare(b.start))
  return bars.length ? [{ subject, bars }] : []
}).sort((a, b) => a.bars[0]!.start.localeCompare(b.bars[0]!.start)))
</script>

<template>
  <div>
    <DashboardPageTitle
      title="Blok semester ini"
      description="Satu semester terdiri dari dua blok. Mata kuliah boleh selesai lebih dulu atau berlanjut setelah bloknya berakhir."
    />

    <div class="flex flex-wrap items-end gap-3">
      <UFormField
        label="Semester aktif"
        class="w-full sm:w-72"
      >
        <USelect
          :model-value="data!.activeSemester?.id ?? 0"
          :items="semesterItems"
          :loading="saving"
          size="xl"
          class="w-full"
          @update:model-value="setSemester(Number($event))"
        />
      </UFormField>
      <UButton
        label="Tambah semester"
        color="neutral"
        variant="soft"
        size="xl"
        @click="openSemester(null)"
      />
    </div>

    <UCollapsible
      v-if="data!.semesters.length"
      class="mt-2 mb-8"
    >
      <UButton
        :label="`Semua semester (${data!.semesters.length})`"
        color="neutral"
        variant="ghost"
        size="xl"
        trailing-icon="i-lucide-chevron-down"
        class="group -ml-3 text-muted"
        :ui="{ trailingIcon: 'group-data-[state=open]:rotate-180 transition-transform' }"
      />
      <template #content>
        <ul class="mt-1 flex flex-col gap-1.5">
          <li
            v-for="semester in data!.semesters"
            :key="semester.id"
            class="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-sm bg-elevated py-2 pr-1.5 pl-4"
          >
            <div class="min-w-0 flex-[1_1_14rem]">
              <p class="font-semibold text-highlighted">
                Semester {{ semester.number }}
                <span
                  v-if="semester.isActive"
                  class="font-normal text-muted"
                >(aktif)</span>
              </p>
              <p class="text-muted">
                {{ describeSemester(semester) }}
              </p>
            </div>
            <div class="flex">
              <UButton
                label="Ubah nomor"
                :aria-label="`Ubah nomor Semester ${semester.number}`"
                color="neutral"
                variant="ghost"
                size="xl"
                @click="openSemester(semester)"
              />
              <DashboardConfirmButton
                v-if="!semester.isActive"
                label="Hapus"
                :title="`Hapus Semester ${semester.number}?`"
                :description="semester.subjectCount
                  ? `Yang ikut terhapus: ${describeSemester(semester)}, beserta semua jadwalnya. Ini tidak bisa dibatalkan.`
                  : 'Semester ini belum punya mata kuliah. Bloknya ikut terhapus.'"
                confirm-label="Hapus semester"
                @confirm="removeSemester(semester.id)"
              />
            </div>
          </li>
        </ul>
        <p
          v-if="data!.activeSemester"
          class="mt-2 text-sm text-muted"
        >
          Semester aktif tidak bisa dihapus. Pilih semester aktif yang lain dulu.
        </p>
      </template>
    </UCollapsible>

    <template v-if="data!.activeSemester">
      <div
        :class="['flex flex-wrap gap-1', { 'md:grid md:gap-0.5': aligned }]"
        :style="aligned ? track : undefined"
      >
        <button
          v-for="block in blocks"
          :key="block.id"
          type="button"
          :aria-pressed="block.id === selectedId"
          :class="[
            'min-w-0 flex-1 basis-40 cursor-pointer rounded-sm px-4 py-3 text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary',
            block.id === selectedId ? 'bg-inverted text-inverted' : 'bg-elevated text-highlighted'
          ]"
          :style="aligned ? columns(block.startDate, block.endDate) : undefined"
          @click="selectedId = block.id"
        >
          <span class="block font-display text-xl font-semibold">{{ block.name }}</span>
          <span class="block">{{ block.startDate && block.endDate ? `${formatShortDate(block.startDate)} – ${formatShortDate(block.endDate)}` : 'Tanggal belum diisi' }}</span>
        </button>
      </div>

      <div
        v-if="weeks.length"
        class="mt-2 hidden flex-col gap-1.5 md:flex"
      >
        <div
          class="grid gap-0.5 text-center text-sm text-muted tabular-nums"
          :style="track"
        >
          <span
            v-for="week in weeks"
            :key="week.monday"
            :title="`Minggu ${week.number}, mulai ${formatShortDate(week.monday)}`"
            :class="['rounded-xs py-1', week.monday <= today && shiftYMD(week.monday, 6) >= today ? 'bg-today font-bold text-highlighted' : '']"
          >{{ week.number }}</span>
        </div>
        <div
          v-for="row in rows"
          :key="row.subject.id"
          class="grid gap-0.5"
          :style="track"
        >
          <NuxtLink
            v-for="bar in row.bars"
            :key="bar.id"
            :to="`/dashboard/subjects/${row.subject.id}`"
            class="row-start-1 flex min-h-12 min-w-0 flex-wrap items-center gap-x-2 rounded-sm px-3.5 py-2 text-tape-ink"
            :style="{ ...bar.style, backgroundColor: tapes.get(row.subject.id) }"
          >
            <span class="truncate font-bold">{{ row.subject.name }}</span>
            <span class="truncate">{{ bar.note }}</span>
          </NuxtLink>
        </div>
      </div>

      <ul
        v-if="weeks.length"
        class="mt-2 flex flex-col gap-1.5 md:hidden"
      >
        <li
          v-for="row in rows"
          :key="row.subject.id"
        >
          <NuxtLink
            :to="`/dashboard/subjects/${row.subject.id}`"
            class="block rounded-sm px-3.5 py-2.5 text-tape-ink"
            :style="{ backgroundColor: tapes.get(row.subject.id) }"
          >
            <span class="block font-bold">{{ row.subject.name }}</span>
            <span
              v-for="bar in row.bars"
              :key="bar.id"
              class="block"
            >{{ [bar.block, bar.note].filter(Boolean).join(', ') }}</span>
          </NuxtLink>
        </li>
      </ul>

      <form
        class="mt-12 max-w-2xl"
        @submit.prevent="submit"
      >
        <h2 class="mb-4 font-display text-2xl font-semibold text-highlighted">
          {{ selectedId ? `Atur ${blocks.find(b => b.id === selectedId)?.name}` : 'Blok baru' }}
        </h2>
        <div class="grid gap-4 sm:grid-cols-3">
          <UFormField
            label="Nama blok"
            required
          >
            <UInput
              v-model="form.name"
              size="xl"
              class="w-full"
              required
            />
          </UFormField>
          <UFormField
            label="Mulai"
            required
          >
            <DateField
              v-model="form.startDate"
            />
          </UFormField>
          <UFormField
            label="Selesai"
            required
          >
            <DateField
              v-model="form.endDate"
              :min="form.startDate"
            />
          </UFormField>
        </div>
        <p
          v-if="affected"
          class="mt-4 text-muted"
        >
          {{ affected }} mata kuliah mengikuti tanggal blok ini.
        </p>
        <div class="mt-6 flex flex-wrap gap-2">
          <UButton
            type="submit"
            label="Simpan blok"
            size="xl"
            :loading="saving"
          />
          <UButton
            v-if="selectedId"
            label="Tambah blok"
            color="neutral"
            variant="soft"
            size="xl"
            @click="selectedId = null"
          />
          <DashboardConfirmButton
            v-if="selectedId"
            label="Hapus blok"
            :title="`Hapus ${form.name}?`"
            description="Blok yang masih punya mata kuliah tidak bisa dihapus."
            confirm-label="Hapus blok"
            @confirm="remove(selectedId)"
          />
        </div>
      </form>
    </template>

    <DashboardSemesterModal
      v-model:open="showSemester"
      :semesters="data!.semesters"
      :editing="editingSemester"
      :loading="saving"
      @submit="submitSemester"
    />
  </div>
</template>
