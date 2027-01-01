<script setup lang="ts">
import { formatClockRange, formatShortDate, getDayName, isLiveSlot, type Collision } from '#shared/utils/week'

const props = defineProps<{
  collisions: Collision[]
  /** Kuliah yang sedang diubah, supaya yang disebut hanya lawannya */
  subjectId?: number
}>()

const items = computed(() => props.collisions.slice(0, 3).map(({ key, date, slots }) => {
  const other = slots.find(s => s.subjectId !== props.subjectId && isLiveSlot(s)) || slots[1]
  return { key, text: `${other.name}, ${getDayName(date)} ${formatShortDate(date)}, ${formatClockRange(other)}` }
}))
</script>

<template>
  <UAlert
    v-if="items.length"
    role="alert"
    icon="i-lucide-triangle-alert"
    title="Bertabrakan dengan kuliah lain. Pilih waktu lain, atau pindahkan kuliah ini dulu:"
    color="neutral"
    variant="soft"
    class="bg-change-soft"
    :ui="{ icon: 'text-change-text', title: 'text-base font-bold text-change-text', description: 'text-base text-highlighted opacity-100' }"
  >
    <template #description>
      <ul>
        <li
          v-for="item in items"
          :key="item.key"
        >
          {{ item.text }}
        </li>
        <li v-if="collisions.length > items.length">
          dan {{ collisions.length - items.length }} pertemuan lain
        </li>
      </ul>
    </template>
  </UAlert>
</template>
