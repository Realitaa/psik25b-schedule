<script setup lang="ts">
import type { HolidayDifference } from '#shared/types'
import { formatHolidayName } from '#shared/utils/holiday'
import { formatShortDate, getDayName } from '#shared/utils/week'

const props = defineProps<{
  year: number
  sourceName: string
  differences: HolidayDifference[]
}>()

const open = defineModel<boolean>('open', { required: true })
const { saving, save } = useAdminData()
const selected = ref<string[]>([])

// Yang pernah diubah pengurus dan yang akan dihapus tidak dicentang dari awal
watch(open, (isOpen) => {
  if (!isOpen) return
  selected.value = props.differences
    .filter(d => d.kind === 'added' || (d.kind === 'changed' && d.current?.source))
    .map(d => d.date)
})

const groups = computed(() => [
  { title: 'Belum ada di sini', kind: 'added' },
  { title: 'Berbeda dari sumber', kind: 'changed' },
  { title: 'Sudah tidak ada di sumber', kind: 'removed' }
].map(({ title, kind }) => ({
  title,
  items: props.differences.filter(d => d.kind === kind).map(d => ({
    value: d.date,
    label: `${getDayName(d.date)}, ${formatShortDate(d.date)}: ${(d.incoming || d.current)!.name}`,
    description: describe(d)
  }))
})).filter(group => group.items.length))

function describe({ kind, current, incoming }: HolidayDifference) {
  if (kind === 'removed') return 'Centang untuk menghapusnya.'
  if (kind === 'changed') return `Sekarang: ${formatHolidayName(current!)} (oleh ${current!.by}). Centang untuk menggantinya.`
  return incoming!.type === 'leave' ? 'Cuti bersama' : 'Libur nasional'
}

async function submit() {
  const count = selected.value.length
  const saved = await save(() => $fetch<unknown>('/api/holidays/sync/apply', {
    method: 'POST',
    body: { year: props.year, dates: selected.value }
  }), `${count} perubahan diterapkan`)
  if (saved) open.value = false
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :title="`Sinkronkan hari libur ${year}`"
    :description="`Dibandingkan dengan ${sourceName}. Hanya yang dicentang yang berubah.`"
    :loading="saving"
    :disabled="selected.length === 0"
    :submit-label="selected.length ? `Terapkan ${selected.length} perubahan` : 'Pilih perubahan'"
    @submit="submit"
  >
    <div class="flex flex-col gap-8">
      <UCheckboxGroup
        v-for="group in groups"
        :key="group.title"
        v-model="selected"
        :legend="`${group.title} (${group.items.length})`"
        :items="group.items"
        size="xl"
        :ui="{ legend: 'mb-3 font-bold text-highlighted', fieldset: 'gap-y-3' }"
      />
    </div>
  </FormModal>
</template>
