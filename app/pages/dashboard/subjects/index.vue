<script setup lang="ts">
import type { CreateSubjectDTO } from '#shared/types'
import { formatYMDDate } from '#shared/utils/date'
import { formatClock, getClassTimeRange, getSubjectTapes } from '#shared/utils/week'

const { data, saving, save } = useAdminData()
const timetable = computed(() => data.value!.timetable)
const tapes = computed(() => getSubjectTapes(timetable.value.subjects))
const today = formatYMDDate(new Date())
const open = ref(false)

const subjects = computed(() => timetable.value.subjects.map((subject) => {
  const periods = timetable.value.periods.filter(p => p.subjectId === subject.id)
  const times = timetable.value.classTimes.filter((c) => {
    const { start, end } = getClassTimeRange(c, timetable.value)
    return c.subjectId === subject.id && (!start || start <= today) && (!end || end >= today)
  })
  return {
    ...subject,
    blocks: periods.length
      ? periods.map(p => timetable.value.blocks.find(b => b.id === p.blockId)?.name || 'Sepanjang semester').sort().join(' dan ')
      : 'Belum punya waktu kuliah',
    times: times.length ? `Sekarang ${times.map(t => `${t.day} ${formatClock(t.timeStart)}`).join(', ')}` : ''
  }
}))

async function add(form: CreateSubjectDTO) {
  const created = await save(() => $fetch('/api/subjects', {
    method: 'POST',
    body: { ...form, semesterId: data.value!.activeSemester!.id }
  }), 'Mata kuliah ditambahkan')
  if (!created) return
  open.value = false
  await navigateTo(`/dashboard/subjects/${created.id}`)
}
</script>

<template>
  <div>
    <DashboardPageTitle
      title="Mata kuliah, tugas, dan event"
      description="Buka mata kuliah untuk mengatur blok dan waktu kuliahnya."
    >
      <UButton
        v-if="data!.activeSemester"
        label="Tambah mata kuliah"
        size="xl"
        @click="open = true"
      />
    </DashboardPageTitle>
    <ul class="flex flex-col gap-1.5">
      <li
        v-for="subject in subjects"
        :key="subject.id"
      >
        <NuxtLink
          :to="`/dashboard/subjects/${subject.id}`"
          class="flex items-center gap-4 rounded-sm bg-elevated px-4 py-3 hover:bg-accented"
        >
          <span
            aria-hidden="true"
            class="size-7 shrink-0 rounded-sm"
            :style="{ backgroundColor: tapes.get(subject.id) }"
          />
          <span class="min-w-0">
            <span class="block text-lg/snug font-semibold text-highlighted">{{ subject.name }}</span>
            <span class="block text-muted">{{ [subject.blocks, subject.times].filter(Boolean).join('. ') }}</span>
          </span>
          <UIcon
            name="i-lucide-chevron-right"
            class="ml-auto size-5 shrink-0 text-muted"
          />
        </NuxtLink>
      </li>
    </ul>
    <p
      v-if="subjects.length === 0"
      class="text-muted"
    >
      {{ data!.activeSemester ? 'Belum ada mata kuliah di semester ini.' : 'Pilih semester aktif di halaman Blok.' }}
    </p>
    <DashboardEventManager
      v-if="subjects.length"
      class="mt-14"
    />
    <DashboardPresetManager class="mt-14" />

    <DashboardSubjectModal
      v-model:open="open"
      :lecturer-shortnames-list="data!.lecturers.map(l => `${l.shortname} - ${l.name}`)"
      :loading="saving"
      @submit="add"
    />
  </div>
</template>
