<script setup lang="ts">
const props = defineProps<{
  open: boolean
  title: string
  description?: string
  loading?: boolean
  disabled?: boolean
  submitLabel?: string
  submitColor?: 'primary' | 'error'
}>()

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
  (e: 'submit'): void
}>()

const isOpen = computed({
  get: () => props.open,
  set: (val: boolean) => emit('update:open', val)
})
</script>

<template>
  <UModal
    v-model:open="isOpen"
    :title="title"
    :description="description"
    :ui="{ header: 'shrink-0', footer: 'shrink-0' }"
  >
    <template #body>
      <form
        id="modal-form"
        @submit.prevent="emit('submit')"
      >
        <slot />
      </form>
    </template>

    <template #footer>
      <div class="flex justify-end gap-2 w-full">
        <UButton
          label="Batal"
          color="neutral"
          variant="soft"
          size="xl"
          :disabled="loading"
          @click="isOpen = false"
        />
        <UButton
          type="submit"
          form="modal-form"
          :label="submitLabel || 'Simpan'"
          :color="submitColor || 'primary'"
          size="xl"
          :loading="loading"
          :disabled="disabled"
        />
      </div>
    </template>
  </UModal>
</template>
