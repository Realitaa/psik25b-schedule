<script setup lang="ts">
import type { ClassTimeSelect } from '#shared/types'
import { DAYS_LIST } from '#shared/utils/date'
import { pickTimeAndPlace } from '#shared/utils/week'

const props = defineProps<{
  periodId: number
  classTime: ClassTimeSelect | null
}>()

const open = defineModel<boolean>('open', { required: true })
const { saving, save } = useAdminData()

const day = ref('Senin')
const time = ref(emptyTime())

watch(open, (isOpen) => {
  if (!isOpen) return
  day.value = props.classTime?.day || 'Senin'
  time.value = props.classTime ? pickTimeAndPlace(props.classTime) : emptyTime()
})

async function submit() {
  const body = { day: day.value, ...time.value }
  const saved = props.classTime
    ? await save<unknown>(() => $fetch(`/api/class-times/${props.classTime!.id}`, { method: 'PUT', body }), 'Waktu kuliah disimpan')
    : await save<unknown>(() => $fetch('/api/class-times', { method: 'POST', body: { ...body, periodId: props.periodId } }), 'Waktu kuliah ditambahkan')
  if (saved) open.value = false
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :title="classTime ? 'Betulkan waktu kuliah' : 'Tambah waktu kuliah'"
    :description="classTime ? 'Untuk salah ketik. Semua minggu ikut berubah, termasuk yang sudah lewat.' : 'Berulang setiap minggu selama masa kuliahnya.'"
    :loading="saving"
    @submit="submit"
  >
    <div class="flex flex-col gap-4">
      <UFormField label="Hari">
        <USelect
          v-model="day"
          :items="DAYS_LIST"
          size="xl"
          class="w-full"
        />
      </UFormField>
      <DashboardTimePlaceFields v-model="time" />
    </div>
  </FormModal>
</template>
