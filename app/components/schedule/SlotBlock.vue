<script setup lang="ts">
import { timeToMinutes } from '#shared/utils/date'
import { formatClockRange, formatShortPlace, getSlotLabel, isLiveSlot, type WeekSlot } from '#shared/utils/week'

const props = defineProps<{
  slotData: WeekSlot
  tape?: string
}>()

const live = computed(() => isLiveSlot(props.slotData))
const label = computed(() => getSlotLabel(props.slotData))
const time = computed(() => formatClockRange(props.slotData))
const duration = computed(() => Math.max(timeToMinutes(props.slotData.timeEnd) - timeToMinutes(props.slotData.timeStart), 45))
</script>

<template>
  <article
    :class="[
      'h-full overflow-hidden rounded-sm border-2',
      duration < 100 ? 'px-3 py-1 md:max-lg:px-2' : 'p-3 md:max-lg:p-2 lg:p-3.5',
      live ? 'border-transparent text-tape-ink' : 'border-dashed border-ink-500 bg-default text-muted'
    ]"
    :style="live ? { backgroundColor: tape } : undefined"
  >
    <h4 :class="['font-display text-lg/tight font-semibold wrap-break-word md:max-lg:text-base/tight', { 'line-through': !live, 'truncate': duration < 100 }]">
      {{ slotData.name }}
    </h4>
    <p
      v-if="duration < 100"
      class="truncate text-sm"
    >
      {{ label || `${time}, ${formatShortPlace(slotData)}` }}
    </p>
    <template v-else>
      <p class="mt-1 text-[0.9375rem]/snug">
        <span class="block">{{ time }}</span>
        <span class="block truncate">{{ formatShortPlace(slotData) }}</span>
      </p>
      <p
        v-if="label"
        class="mt-2 inline-block rounded-xs bg-change-soft px-2 py-0.5 text-sm font-bold text-change-text"
      >
        {{ label }}
      </p>
    </template>
  </article>
</template>
