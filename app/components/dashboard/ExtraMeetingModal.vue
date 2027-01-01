<script setup lang="ts">
import type { TimeAndPlace, Timetable } from '#shared/types'
import { applyChange, findNewCollisions } from '#shared/utils/week'

const props = defineProps<{
  timetable: Timetable
  defaultDate: string
}>()

const open = defineModel<boolean>('open', { required: true })
const { saving, save } = useAdminData()

const subjectId = ref<number>()
const newDate = ref('')
const time = ref<TimeAndPlace>(emptyTime())
const notify = ref(true)

watch(open, (isOpen) => {
  if (!isOpen) return
  subjectId.value = props.timetable.subjects[0]?.id
  newDate.value = props.defaultDate
  time.value = emptyTime()
  notify.value = true
})

const collisions = computed(() => newDate.value
  && subjectId.value && time.value.timeStart < time.value.timeEnd
  ? findNewCollisions(props.timetable, applyChange(props.timetable, {
      ...time.value, kind: 'extra', subjectId: subjectId.value, scheduleId: null, originalDate: null, newDate: newDate.value
    }))
  : [])

async function submit() {
  const saved = await save(() => $fetch('/api/changes', {
    method: 'POST',
    body: { kind: 'extra', subjectId: subjectId.value, newDate: newDate.value, ...time.value, notify: notify.value }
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
    :disabled="collisions.length > 0"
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
        <DateField
          v-model="newDate"
        />
      </UFormField>
      <DashboardTimePlaceFields v-model="time" />
      <DashboardOverlapNotice
        :collisions="collisions"
        :subject-id="subjectId"
      />
      <DashboardNotifySwitch v-model="notify" />
    </div>
  </FormModal>
</template>
