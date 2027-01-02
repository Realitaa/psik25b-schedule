<script setup lang="ts">
import { parseDate } from '@internationalized/date'
import type { DateValue } from '@internationalized/date'

/** Tanggal sebagai teks YYYY-MM-DD, kosong bila belum diisi */
const model = defineModel<string>({ required: true })

const props = defineProps<{
  min?: string
  clearable?: boolean
}>()

const open = ref(false)
const toDate = (value?: string) => value ? parseDate(value) : undefined
const date = computed(() => toDate(model.value))
const minDate = computed(() => toDate(props.min))

function update(value: unknown) {
  model.value = value ? (value as DateValue).toString() : ''
}

function pick(value: unknown) {
  update(value)
  open.value = false
}

const typing = useSegmentTyping()
</script>

<template>
  <UInputDate
    v-bind="typing"
    :model-value="date"
    size="xl"
    class="w-full"
    :ui="{
      // Tombolnya mengambang di atas kolom, jadi tempatnya harus disisakan
      base: clearable ? 'pe-18' : 'pe-10',
      segment: 'shrink-0 data-[segment=day]:w-7 data-[segment=month]:w-7 data-[segment=year]:w-11',
      trailing: 'gap-1'
    }"
    @update:model-value="update"
  >
    <template #trailing>
      <UButton
        v-if="clearable && model"
        icon="i-lucide-x"
        aria-label="Kosongkan tanggal"
        color="neutral"
        variant="link"
        class="p-1"
        @click="model = ''"
      />
      <UPopover v-model:open="open">
        <UButton
          icon="i-lucide-calendar"
          aria-label="Pilih dari kalender"
          color="neutral"
          variant="link"
          class="p-1"
        />
        <template #content>
          <UCalendar
            :model-value="date"
            :min-value="minDate"
            :week-starts-on="1"
            class="p-2"
            @update:model-value="pick"
          />
        </template>
      </UPopover>
    </template>
  </UInputDate>
</template>
