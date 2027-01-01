<script setup lang="ts">
import type { ClassTimeInput, TimeAndPlace, Timetable } from '#shared/types'
import { DAYS_LIST } from '#shared/utils/date'

const props = defineProps<{
  subjectId: number
  timetable: Timetable
}>()

const open = defineModel<boolean>('open', { required: true })
const { saving, save } = useAdminData()

// 0 berarti sepanjang semester
const options = computed(() => [
  ...props.timetable.blocks.map(b => ({ id: b.id, label: b.name, undated: !b.startDate || !b.endDate })),
  { id: 0, label: 'Sepanjang semester', undated: false }
].map(option => ({
  ...option,
  used: props.timetable.periods.some(p => p.subjectId === props.subjectId && (p.blockId || 0) === option.id)
})))

const selected = ref<number[]>([])
const times = ref<ClassTimeInput[]>([])

watch(open, (isOpen) => {
  if (!isOpen) return
  selected.value = []
  times.value = [{ day: 'Senin', ...emptyTime() }]
})

function toggle(id: number, checked: boolean) {
  selected.value = checked ? [...selected.value, id] : selected.value.filter(s => s !== id)
}

function updateTime(index: number, patch: Partial<ClassTimeInput> | TimeAndPlace) {
  times.value = times.value.map((time, i) => i === index ? { ...time, ...patch } : time)
}

/** Waktu berikutnya biasanya di tempat yang sama, hari lain */
function addTime() {
  const last = times.value.at(-1)!
  const nextDay = DAYS_LIST[(DAYS_LIST.indexOf(last.day) + 1) % DAYS_LIST.length]!
  times.value = [...times.value, { ...last, day: nextDay }]
}

async function submit() {
  const saved = await save(() => $fetch<unknown>('/api/periods', {
    method: 'POST',
    body: { subjectId: props.subjectId, blockIds: selected.value.map(id => id || null), times: times.value }
  }), 'Waktu kuliah ditambahkan')
  if (saved) open.value = false
}
</script>

<template>
  <FormModal
    v-model:open="open"
    title="Tambah ke blok"
    description="Pilih satu atau beberapa blok, lalu isi semua waktu kuliahnya dalam seminggu."
    :loading="saving"
    @submit="submit"
  >
    <div class="flex flex-col gap-8">
      <fieldset class="flex flex-col gap-3">
        <legend class="mb-3 font-bold text-highlighted">
          Blok
        </legend>
        <UCheckbox
          v-for="option in options"
          :key="option.id"
          size="xl"
          :label="option.label"
          :description="option.used ? 'Sudah ada' : option.undated ? 'Isi dulu tanggalnya di halaman Blok' : undefined"
          :disabled="option.used || option.undated"
          :model-value="selected.includes(option.id)"
          @update:model-value="toggle(option.id, $event === true)"
        />
      </fieldset>

      <fieldset
        v-for="(time, index) in times"
        :key="index"
        class="flex flex-col gap-4"
      >
        <legend class="mb-3 font-bold text-highlighted">
          Waktu kuliah {{ index + 1 }}
        </legend>
        <UFormField label="Hari">
          <USelect
            :model-value="time.day"
            :items="DAYS_LIST"
            size="xl"
            class="w-full"
            @update:model-value="updateTime(index, { day: $event })"
          />
        </UFormField>
        <DashboardTimePlaceFields
          :model-value="time"
          @update:model-value="updateTime(index, $event)"
        />
        <UButton
          v-if="times.length > 1"
          label="Hapus waktu ini"
          color="neutral"
          variant="ghost"
          size="xl"
          class="self-start"
          @click="times = times.filter((_, i) => i !== index)"
        />
      </fieldset>

      <UButton
        label="Tambah waktu kuliah lain"
        icon="i-lucide-plus"
        color="neutral"
        variant="soft"
        size="xl"
        class="self-start"
        @click="addTime"
      />
    </div>
  </FormModal>
</template>
