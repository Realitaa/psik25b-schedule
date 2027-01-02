<script setup lang="ts">
const color = defineModel<string>('color', { required: true })
const icon = defineModel<string>('icon', { required: true })

const colors = ['#3b82f6', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#8b5cf6', '#64748b']
const icons = [
  'i-lucide-info',
  'i-lucide-file-text',
  'i-lucide-clipboard-list',
  'i-lucide-clipboard-check',
  'i-lucide-bell',
  'i-lucide-calendar',
  'i-lucide-calendar-check',
  'i-lucide-megaphone',
  'i-lucide-bookmark',
  'i-lucide-book-open',
  'i-lucide-code-2',
  'i-lucide-presentation',
  'i-lucide-alert-circle',
  'i-lucide-check-circle-2',
  'i-lucide-clock',
  'i-lucide-video',
  'i-lucide-link',
  'i-lucide-award',
  'i-lucide-sparkles',
  'i-lucide-pin',
  'i-lucide-flag',
  'i-lucide-layers'
]
</script>

<template>
  <div class="flex flex-col gap-4">
    <UFormField label="Warna">
      <div class="flex flex-wrap items-center gap-1">
        <UButton
          v-for="option in colors"
          :key="option"
          :aria-label="`Warna ${option}`"
          :aria-pressed="color === option"
          color="neutral"
          :variant="color === option ? 'subtle' : 'ghost'"
          size="lg"
          square
          @click="color = option"
        >
          <span
            class="size-5 rounded-full"
            :style="{ backgroundColor: option }"
          />
        </UButton>
        <UPopover>
          <UButton
            label="Lainnya"
            color="neutral"
            :variant="colors.includes(color) ? 'ghost' : 'subtle'"
            size="lg"
          >
            <template #leading>
              <span
                class="size-5 rounded-full"
                :style="{ backgroundColor: color }"
              />
            </template>
          </UButton>
          <template #content>
            <UColorPicker
              v-model="color"
              class="p-3"
            />
          </template>
        </UPopover>
      </div>
    </UFormField>
    <UFormField label="Ikon">
      <div class="flex flex-wrap gap-1">
        <UButton
          v-for="option in icons"
          :key="option"
          :icon="option"
          :aria-label="`Ikon ${option.replace('i-lucide-', '').replaceAll('-', ' ')}`"
          :aria-pressed="icon === option"
          color="neutral"
          :variant="icon === option ? 'subtle' : 'ghost'"
          size="lg"
          @click="icon = option"
        />
      </div>
    </UFormField>
  </div>
</template>
