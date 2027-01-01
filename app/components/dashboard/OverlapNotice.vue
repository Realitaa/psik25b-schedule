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
  <div
    v-if="items.length"
    role="alert"
    class="rounded-sm bg-change-soft px-4 py-3 text-highlighted"
  >
    <p class="font-bold text-change-text">
      Bertabrakan dengan kuliah lain. Pilih waktu lain, atau pindahkan kuliah ini dulu:
    </p>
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
  </div>
</template>
