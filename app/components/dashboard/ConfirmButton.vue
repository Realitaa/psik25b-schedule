<script setup lang="ts">
defineProps<{
  label: string
  title: string
  description: string
  confirmLabel: string
  icon?: string
  iconOnly?: boolean
}>()

const emit = defineEmits<{
  (e: 'confirm'): void
}>()

const open = ref(false)

function confirm() {
  open.value = false
  emit('confirm')
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="title"
    :description="description"
  >
    <UButton
      :label="iconOnly ? undefined : label"
      :aria-label="label"
      :icon="icon"
      color="error"
      variant="ghost"
      size="xl"
    />
    <template #footer>
      <div class="flex w-full flex-wrap justify-end gap-2">
        <UButton
          label="Batal"
          color="neutral"
          variant="soft"
          size="xl"
          @click="open = false"
        />
        <UButton
          :label="confirmLabel"
          color="error"
          size="xl"
          @click="confirm"
        />
      </div>
    </template>
  </UModal>
</template>
