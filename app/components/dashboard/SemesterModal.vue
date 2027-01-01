<script setup lang="ts">
import type { CreateSemesterDTO, SemesterSelect } from '#shared/types'

const props = defineProps<{
  semesters: SemesterSelect[]
  /** Semester yang diubah nomornya, kosong untuk semester baru */
  editing?: SemesterSelect | null
  loading?: boolean
}>()

const open = defineModel<boolean>('open', { required: true })

const emit = defineEmits<{
  (e: 'submit', form: CreateSemesterDTO): void
}>()

const form = reactive({ number: 1, isActive: false })

watch(open, (isOpen) => {
  if (!isOpen) return
  form.number = props.editing?.number ?? Math.max(0, ...props.semesters.map(s => s.number)) + 1
  form.isActive = !props.semesters.some(s => s.isActive)
})
</script>

<template>
  <FormModal
    v-model:open="open"
    :title="editing ? `Ubah nomor Semester ${editing.number}` : 'Tambah semester'"
    :description="editing ? 'Blok, mata kuliah, dan jadwalnya tidak berubah.' : 'Semester baru langsung punya Blok 1 dan Blok 2.'"
    :loading="loading"
    @submit="emit('submit', { ...form })"
  >
    <div class="space-y-4">
      <UFormField
        label="Semester ke"
        required
      >
        <UInputNumber
          v-model="form.number"
          :min="1"
          :max="20"
          required
          class="w-full"
        />
      </UFormField>

      <UCheckbox
        v-if="!editing"
        v-model="form.isActive"
        label="Jadikan semester aktif"
        description="Beranda hanya menampilkan semester yang aktif."
      />
    </div>
  </FormModal>
</template>
