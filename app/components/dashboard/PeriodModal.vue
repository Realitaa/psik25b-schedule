<script setup lang="ts">
import type { BlockSelect, SubjectPeriodSelect } from '#shared/types'
import { formatShortDate } from '#shared/utils/week'

const props = defineProps<{
  period: SubjectPeriodSelect | null
  blocks: BlockSelect[]
}>()

const open = defineModel<boolean>('open', { required: true })
const { saving, save } = useAdminData()

// 0 berarti sepanjang semester
const blockId = ref(0)
const startDate = ref('')
const endDate = ref('')

watch(open, (isOpen) => {
  if (!isOpen || !props.period) return
  blockId.value = props.period.blockId || 0
  startDate.value = props.period.startDate || ''
  endDate.value = props.period.endDate || ''
})

const block = computed(() => props.blocks.find(b => b.id === blockId.value))
const startHint = computed(() => block.value?.startDate ? `Kosong: ikut awal blok, ${formatShortDate(block.value.startDate)}` : 'Kosong: sejak awal semester')
const endHint = computed(() => block.value?.endDate ? `Kosong: ikut akhir blok, ${formatShortDate(block.value.endDate)}` : 'Kosong: sampai akhir semester')

async function submit() {
  const saved = await save(() => $fetch<unknown>(`/api/periods/${props.period!.id}`, {
    method: 'PUT',
    body: { blockId: blockId.value || null, startDate: startDate.value || null, endDate: endDate.value || null }
  }), 'Masa kuliah disimpan')
  if (saved) open.value = false
}
</script>

<template>
  <FormModal
    v-model:open="open"
    title="Atur masa kuliah"
    description="Isi tanggal selesai untuk mengakhiri lebih cepat, atau untuk melanjutkan setelah blok berakhir."
    :loading="saving"
    @submit="submit"
  >
    <div class="flex flex-col gap-4">
      <UFormField label="Blok">
        <USelect
          v-model="blockId"
          :items="[...blocks.map(b => ({ label: b.name, value: b.id })), { label: 'Sepanjang semester', value: 0 }]"
          size="xl"
          class="w-full"
        />
      </UFormField>
      <UFormField
        label="Pertemuan pertama"
        :help="startHint"
      >
        <UInput
          v-model="startDate"
          type="date"
          size="xl"
          class="w-full"
        />
      </UFormField>
      <UFormField
        label="Pertemuan terakhir"
        :help="endHint"
      >
        <UInput
          v-model="endDate"
          type="date"
          size="xl"
          class="w-full"
        />
      </UFormField>
    </div>
  </FormModal>
</template>
