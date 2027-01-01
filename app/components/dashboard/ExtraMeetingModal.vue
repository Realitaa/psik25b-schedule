<script setup lang="ts">
import type { TimeAndPlace, Timetable } from '#shared/types'
import { findOverlaps } from '#shared/utils/week'

const props = defineProps<{
  timetable: Timetable
  defaultDate: string
}>()

const open = defineModel<boolean>('open', { required: true })
const { saving, save } = useAdminData()

const subjectId = ref<number>()
const newDate = ref('')
const time = ref<TimeAndPlace>(emptyTime())

watch(open, (isOpen) => {
  if (!isOpen) return
  subjectId.value = props.timetable.subjects[0]?.id
  newDate.value = props.defaultDate
  time.value = emptyTime()
})

const overlaps = computed(() => newDate.value
  ? findOverlaps(props.timetable, { date: newDate.value, ...time.value }).map(s => s.name)
  : [])

async function submit() {
  const saved = await save(() => $fetch('/api/changes', {
    method: 'POST',
    body: { kind: 'extra', subjectId: subjectId.value, newDate: newDate.value, ...time.value }
  }), 'Kuliah tambahan disimpan')
  if (saved) open.value = false
}
</script>

<template>
  <FormModal
    v-model:open="open"
    title="Tambah kuliah sekali"
    description="Untuk kuliah pengganti atau sisa pertemuan yang harinya tidak tetap."
    :loading="saving"
    @submit="submit"
  >
    <div class="flex flex-col gap-4">
      <UFormField
        label="Mata kuliah"
        required
      >
        <USelect
          v-model="subjectId"
          :items="timetable.subjects.map(s => ({ label: s.name, value: s.id }))"
          size="xl"
          class="w-full"
        />
      </UFormField>
      <UFormField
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
      <DashboardTimePlaceFields v-model="time" />
      <DashboardOverlapNotice :names="overlaps" />
    </div>
  </FormModal>
</template>
