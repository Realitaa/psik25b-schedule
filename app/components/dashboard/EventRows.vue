<script setup lang="ts">
import type { EventSelect } from '#shared/types'
import { EVENT_KINDS, formatEventTime } from '#shared/utils/event'

defineProps<{
  events: EventSelect[]
  showSubject?: boolean
}>()

const emit = defineEmits<{
  (e: 'preview' | 'edit' | 'remove', event: EventSelect): void
}>()
</script>

<template>
  <ul class="flex flex-col gap-1.5">
    <li
      v-for="event in events"
      :key="event.id"
      class="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-sm bg-elevated py-1.5 pr-1.5 pl-4"
    >
      <UIcon
        :name="event.icon || EVENT_KINDS[event.kind].icon"
        class="size-5 shrink-0"
        :style="{ color: event.color || undefined }"
      />
      <div class="min-w-0 flex-[1_1_14rem] py-1">
        <UButton
          :label="event.title"
          color="neutral"
          variant="link"
          class="p-0 text-base font-semibold text-highlighted underline underline-offset-4 whitespace-normal text-left"
          :ui="{ label: 'whitespace-normal wrap-anywhere' }"
          @click="emit('preview', event)"
        />
        <p class="text-muted">
          {{ [showSubject && event.subject?.name, event.kind === 'event' && event.type, formatEventTime(event)].filter(Boolean).join('. ') }}
        </p>
      </div>
      <div class="flex">
        <UButton
          label="Ubah"
          :aria-label="`Ubah ${event.title}`"
          color="neutral"
          variant="ghost"
          size="xl"
          @click="emit('edit', event)"
        />
        <DashboardConfirmButton
          label="Hapus"
          :title="`Hapus ${event.title}?`"
          description="Rinciannya ikut terhapus. Ini tidak bisa dibatalkan."
          confirm-label="Hapus"
          @confirm="emit('remove', event)"
        />
      </div>
    </li>
  </ul>
</template>
