<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { HolidayDifference, HolidaySelect } from '#shared/types'
import { formatIndonesianDateTime, formatYMDDate } from '#shared/utils/date'
import { formatShortDate, getDayName } from '#shared/utils/week'
import { getApiErrorMessage } from '~/utils/error'

const { data, load, save } = useAdminData()
const toast = useToast()
const overview = computed(() => data.value!.holidays)
const today = formatYMDDate(new Date())
const thisYear = new Date().getFullYear()

const year = ref(thisYear)
const years = computed(() => [...new Set([
  thisYear - 1,
  thisYear,
  thisYear + 1,
  ...overview.value.holidays.map(h => Number(h.date.slice(0, 4)))
])].sort())
const holidays = computed(() => overview.value.holidays.filter(h => h.date.startsWith(`${year.value}-`)))

const columns: TableColumn<HolidaySelect>[] = [
  { accessorKey: 'date', header: 'Tanggal', meta: { class: { td: 'sm:whitespace-nowrap' } } },
  { accessorKey: 'name', header: 'Nama' },
  { accessorKey: 'by', header: 'Oleh', meta: { class: { th: 'max-md:hidden', td: 'max-md:hidden' } } },
  { id: 'actions', header: '' }
]

const showForm = ref(false)
const editing = ref<HolidaySelect | null>(null)
function edit(holiday: HolidaySelect | null) {
  editing.value = holiday
  showForm.value = true
}
const remove = (id: number) => save<unknown>(() => $fetch(`/api/holidays/${id}`, { method: 'DELETE' }), 'Hari libur dihapus')

const checking = ref(false)
const showSync = ref(false)
const differences = ref<HolidayDifference[]>([])

/** Hanya membandingkan. Penerapannya menunggu pilihan pengurus di jendela berikutnya. */
async function checkSource() {
  checking.value = true
  try {
    differences.value = await $fetch<HolidayDifference[]>('/api/holidays/sync/preview', { method: 'POST', body: { year: year.value } })
    if (differences.value.length) {
      showSync.value = true
    } else {
      toast.add({ title: `Hari libur ${year.value} sudah sama dengan sumbernya`, color: 'success' })
      await load()
    }
  } catch (err: unknown) {
    toast.add({ title: 'Belum bisa disinkronkan', description: getApiErrorMessage(err), color: 'error' })
  } finally {
    checking.value = false
  }
}
</script>

<template>
  <div>
    <DashboardPageTitle
      title="Hari libur"
      description="Tampil di beranda pada harinya. Jadwal kuliah tidak ikut berubah."
    >
      <UButton
        label="Tambah hari libur"
        color="neutral"
        variant="soft"
        size="xl"
        @click="edit(null)"
      />
    </DashboardPageTitle>

    <section
      aria-label="Sinkronisasi"
      class="mb-10 flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-sm bg-elevated px-5 py-4"
    >
      <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1">
        <dt class="text-muted">
          Sumber
        </dt>
        <dd>
          <a
            :href="`https://${overview.source.name}`"
            target="_blank"
            rel="noopener"
            class="font-semibold text-highlighted underline underline-offset-4 wrap-anywhere"
          >{{ overview.source.name }}</a>
        </dd>
        <dt class="text-muted">
          Terakhir sinkron
        </dt>
        <dd class="font-semibold text-highlighted">
          {{ overview.lastSync ? `${formatIndonesianDateTime(overview.lastSync.syncedAt)}, oleh ${overview.lastSync.by}` : 'Belum pernah' }}
          <span
            v-if="overview.lastSync"
            class="block font-normal text-muted"
          >Tahun {{ overview.lastSync.year }}, {{ overview.lastSync.changes ? `${overview.lastSync.changes} perubahan` : 'tidak ada perbedaan' }}</span>
        </dd>
      </dl>
      <UButton
        :label="`Sinkronkan ${year}`"
        icon="i-lucide-refresh-cw"
        size="xl"
        :loading="checking"
        @click="checkSource"
      />
    </section>

    <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 class="font-display text-2xl font-semibold text-highlighted">
        {{ holidays.length }} hari libur di {{ year }}
      </h2>
      <USelect
        v-model="year"
        :items="years.map(y => ({ label: String(y), value: y }))"
        aria-label="Tahun"
        size="xl"
        class="w-32"
      />
    </div>

    <UTable
      :data="holidays"
      :columns="columns"
      :empty="`Belum ada hari libur di ${year}. Sinkronkan untuk mengambilnya dari sumber.`"
      :meta="{ class: { tr: row => row.original.date < today ? 'opacity-65' : '' } }"
      :ui="{ th: 'text-base font-medium text-muted', td: 'text-base text-highlighted whitespace-normal py-1.5' }"
    >
      <template #date-cell="{ row }">
        {{ getDayName(row.original.date) }}, {{ formatShortDate(row.original.date) }}
      </template>
      <template #name-cell="{ row }">
        <span class="font-semibold">{{ row.original.name }}</span>
        <span
          v-if="row.original.type === 'leave'"
          class="text-muted"
        > (cuti bersama)</span>
        <span class="block text-sm text-muted wrap-anywhere md:hidden">Oleh {{ row.original.by }}</span>
      </template>
      <template #actions-cell="{ row }">
        <div class="flex justify-end max-sm:flex-col">
          <UButton
            label="Ubah"
            :aria-label="`Ubah ${row.original.name}, ${formatShortDate(row.original.date)}`"
            color="neutral"
            variant="ghost"
            size="xl"
            @click="edit(row.original)"
          />
          <DashboardConfirmButton
            label="Hapus"
            :title="`Hapus ${row.original.name}?`"
            :description="row.original.source ? 'Sinkronisasi berikutnya akan menawarkannya lagi.' : 'Ini tidak bisa dibatalkan.'"
            confirm-label="Hapus"
            @confirm="remove(row.original.id)"
          />
        </div>
      </template>
    </UTable>

    <DashboardHolidayModal
      v-model:open="showForm"
      :holiday="editing"
      :default-date="year === thisYear ? today : `${year}-01-01`"
    />
    <DashboardHolidaySyncModal
      v-model:open="showSync"
      :year="year"
      :source-name="overview.source.name"
      :differences="differences"
    />
  </div>
</template>
