<script setup lang="ts">
import { timeToMinutes } from '#shared/utils/date'
import { formatClockRange, formatShortPlace, getSlotLabel, isLiveSlot, type WeekSlot } from '#shared/utils/week'

const props = defineProps<{
  slotData: WeekSlot
  tape?: string
}>()

// Kuliah sekitar 100 menit: jam dan tempat jadi satu baris supaya labelnya tetap muat
const isMedium = computed(() => duration.value < 140)
const live = computed(() => isLiveSlot(props.slotData))
const label = computed(() => getSlotLabel(props.slotData))
const isTight = computed(() => isMedium.value && Boolean(label.value))
const time = computed(() => formatClockRange(props.slotData))
const duration = computed(() => Math.max(timeToMinutes(props.slotData.timeEnd) - timeToMinutes(props.slotData.timeStart), 45))
</script>

<template>
  <article
    :class="[
      'h-full overflow-hidden rounded-sm border-2',
      duration < 100 ? 'px-3 py-1 md:max-lg:px-2' : isTight ? 'px-3 py-1 md:max-lg:px-2 lg:px-3.5' : isMedium ? 'px-3 py-2 md:max-lg:px-2 lg:px-3.5' : 'p-3 md:max-lg:p-2 lg:p-3.5',
      live ? 'border-transparent text-tape-ink' : 'border-dashed border-ink-500 bg-default text-muted'
    ]"
    :style="live ? { backgroundColor: tape } : undefined"
  >
    <h4 :class="['font-display font-semibold wrap-break-word', isTight ? 'text-base/tight' : 'text-lg/tight md:max-lg:text-base/tight', { 'line-through': !live, 'truncate': duration < 100 }]">
      {{ slotData.name }}
    </h4>
    <p
      v-if="duration < 100"
      class="truncate text-sm"
    >
      {{ label || `${time}, ${formatShortPlace(slotData)}` }}
    </p>
    <template v-else>
      <p :class="['text-[0.9375rem]/snug', isTight ? 'mt-0.5' : 'mt-1']">
        <span
          v-if="isTight"
          class="block truncate"
        >{{ time }}, {{ formatShortPlace(slotData) }}</span>
        <template v-else>
          <span class="block">{{ time }}</span>
          <span class="block truncate">{{ formatShortPlace(slotData) }}</span>
        </template>
      </p>
      <p
        v-if="label"
        :class="['rounded-xs bg-change-soft px-2 py-0.5 text-sm font-bold text-change-text', isTight ? 'mt-1 w-fit max-w-full truncate' : 'mt-2 inline-block']"
      >
        {{ label }}
      </p>
    </template>
  </article>
</template>
