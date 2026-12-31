<script setup lang="ts">
import { timeToMinutes } from '#shared/utils/date'
import { assignLanes, type WeekSlot } from '#shared/utils/week'

const props = defineProps<{
  slots: WeekSlot[]
  tapes: Map<number, string>
  startHour: number
  endHour: number
}>()

const lanes = computed(() => assignLanes(props.slots))

function position(slot: WeekSlot) {
  const start = timeToMinutes(slot.schedule.timeStart)
  const length = Math.max(timeToMinutes(slot.schedule.timeEnd) - start, 45)
  const { lane, lanes: count } = lanes.value.get(slot.key) || { lane: 0, lanes: 1 }
  return {
    top: `${(start - props.startHour * 60) / 60 * 4}rem`,
    height: `${length / 60 * 4}rem`,
    left: `${lane / count * 100}%`,
    width: `${100 / count}%`
  }
}
</script>

<template>
  <ul
    class="hour-lines relative"
    :style="{ height: `${(endHour - startHour) * 4}rem` }"
  >
    <li
      v-for="slot in slots"
      :key="slot.key"
      class="absolute"
      :style="position(slot)"
    >
      <ScheduleSlotBlock
        :slot-data="slot"
        :tape="tapes.get(slot.schedule.subjectId)"
      />
    </li>
  </ul>
</template>

<style scoped>
.hour-lines {
  background-image: linear-gradient(var(--ui-border) 1px, transparent 1px);
  background-size: 100% 4rem;
}
</style>
