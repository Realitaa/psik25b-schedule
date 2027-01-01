<script setup lang="ts">
import type { HolidaySelect, HolidayType } from '#shared/types'

const props = defineProps<{
  holiday: HolidaySelect | null
  defaultDate: string
}>()

const open = defineModel<boolean>('open', { required: true })
const { saving, save } = useAdminData()
const form = reactive({ date: '', name: '', type: 'holiday' as HolidayType })

watch(open, (isOpen) => {
  if (!isOpen) return
  form.date = props.holiday?.date ?? props.defaultDate
  form.name = props.holiday?.name ?? ''
  form.type = props.holiday?.type ?? 'holiday'
})

async function submit() {
  const saved = props.holiday
    ? await save<unknown>(() => $fetch(`/api/holidays/${props.holiday!.id}`, { method: 'PUT', body: form }), 'Hari libur disimpan')
    : await save<unknown>(() => $fetch('/api/holidays', { method: 'POST', body: form }), 'Hari libur ditambahkan')
  if (saved) open.value = false
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :title="holiday ? 'Ubah hari libur' : 'Tambah hari libur'"
    :description="holiday?.source ? 'Setelah disimpan, hari libur ini tercatat atas nama Anda.' : undefined"
    :loading="saving"
    @submit="submit"
  >
    <div class="flex flex-col gap-4">
      <UFormField
        label="Tanggal"
        required
      >
        <UInput
          v-model="form.date"
          type="date"
          size="xl"
          class="w-full"
          required
        />
      </UFormField>
      <UFormField
        label="Nama"
        required
      >
        <UInput
          v-model="form.name"
          size="xl"
          class="w-full"
          required
        />
      </UFormField>
      <UFormField label="Jenis">
        <USelect
          v-model="form.type"
          :items="[{ label: 'Libur nasional', value: 'holiday' }, { label: 'Cuti bersama', value: 'leave' }]"
          size="xl"
          class="w-full"
        />
      </UFormField>
    </div>
  </FormModal>
</template>
