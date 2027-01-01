<script setup lang="ts">
import type { EventPresetSelect, CreateEventPresetDTO } from '#shared/types'

const props = defineProps<{
  preset?: EventPresetSelect | null
  loading?: boolean
}>()

const open = defineModel<boolean>('open', { required: true })

const emit = defineEmits<{
  (e: 'submit', form: CreateEventPresetDTO, editingId: number | null): void
}>()

const form = reactive({
  name: '',
  color: '#3b82f6',
  icon: 'i-lucide-info'
})

const editingId = computed(() => props.preset?.id || null)

watch([open, () => props.preset], ([isOpen, p]) => {
  if (isOpen && p) {
    form.name = p.name
    form.color = p.color
    form.icon = p.icon
  } else if (isOpen) {
    form.name = ''
    form.color = '#3b82f6'
    form.icon = 'i-lucide-info'
  }
})

function handleSubmit() {
  emit('submit', {
    name: form.name,
    color: form.color,
    icon: form.icon
  }, editingId.value)
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :title="editingId === null ? 'Tambah jenis' : 'Ubah jenis'"
    description="Bisa dipakai berulang untuk tugas dan event."
    :loading="loading"
    @submit="handleSubmit"
  >
    <div class="space-y-4">
      <UFormField
        label="Nama"
        required
      >
        <UInput
          v-model="form.name"
          placeholder="Presentasi"
          size="xl"
          class="w-full"
        />
      </UFormField>

      <DashboardEventStyleFields
        v-model:color="form.color"
        v-model:icon="form.icon"
      />
    </div>
  </FormModal>
</template>
