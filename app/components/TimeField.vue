<script setup lang="ts">
import { parseTime } from '@internationalized/date'

/** Jam sebagai teks HH:MM, kosong bila belum diisi */
const model = defineModel<string>({ required: true })

const time = computed(() => model.value ? parseTime(model.value) : undefined)

function update(value: unknown) {
  model.value = value ? String(value).slice(0, 5) : ''
}

const typing = useSegmentTyping()
</script>

<template>
  <UInputTime
    v-bind="typing"
    :model-value="time"
    :hour-cycle="24"
    icon="i-lucide-clock"
    size="xl"
    class="w-full"
    @update:model-value="update"
  />
</template>
