<script setup lang="ts">
import type { TimeAndPlace } from '#shared/types'

const time = defineModel<TimeAndPlace>({ required: true })

// Disimpan dulu di sini supaya dua isian yang berubah bersamaan, misalnya lewat isi otomatis,
// tidak saling menimpa sebelum induknya memperbarui prop
let pending: TimeAndPlace | null = null

function update(patch: Partial<TimeAndPlace>) {
  pending = { ...(pending ?? time.value), ...patch }
  time.value = pending
  nextTick(() => {
    pending = null
  })
}
</script>

<template>
  <div class="grid grid-cols-2 gap-4 sm:grid-cols-6">
    <UFormField
      label="Mulai"
      class="sm:col-span-3"
      required
    >
      <UInput
        type="time"
        size="xl"
        class="w-full"
        required
        :model-value="time.timeStart"
        @update:model-value="update({ timeStart: String($event) })"
      />
    </UFormField>
    <UFormField
      label="Selesai"
      class="sm:col-span-3"
      required
    >
      <UInput
        type="time"
        size="xl"
        class="w-full"
        required
        :model-value="time.timeEnd"
        @update:model-value="update({ timeEnd: String($event) })"
      />
    </UFormField>
    <UCheckbox
      label="Kuliah daring"
      size="xl"
      class="col-span-full"
      :model-value="time.isOnline"
      @update:model-value="update({ isOnline: $event === true })"
    />
    <template v-if="!time.isOnline">
      <UFormField
        label="Ruang"
        class="col-span-full sm:col-span-2"
      >
        <UInput
          size="xl"
          class="w-full"
          placeholder="Lab 1"
          :model-value="time.room || ''"
          @update:model-value="update({ room: String($event) || null })"
        />
      </UFormField>
      <UFormField
        label="Gedung"
        class="sm:col-span-2"
      >
        <UInput
          size="xl"
          class="w-full"
          :model-value="time.building || ''"
          @update:model-value="update({ building: String($event) || null })"
        />
      </UFormField>
      <UFormField
        label="Lantai"
        class="sm:col-span-2"
      >
        <UInput
          size="xl"
          class="w-full"
          :model-value="time.floor || ''"
          @update:model-value="update({ floor: String($event) || null })"
        />
      </UFormField>
    </template>
  </div>
</template>
