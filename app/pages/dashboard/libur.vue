<script setup lang="ts">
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

    <p
      v-if="holidays.length === 0"
      class="text-muted"
    >
      Belum ada hari libur di {{ year }}. Sinkronkan untuk mengambilnya dari sumber.
    </p>
    <table
      v-else
      class="w-full text-left max-md:block"
    >
      <thead class="max-md:sr-only">
        <tr class="text-muted">
          <th
            scope="col"
            class="w-40 py-2 pr-4 pl-4 font-medium"
          >
            Tanggal
          </th>
          <th
            scope="col"
            class="py-2 pr-4 font-medium"
          >
            Nama
          </th>
          <th
            scope="col"
            class="py-2 pr-4 font-medium"
          >
            Oleh
          </th>
          <th scope="col">
            <span class="sr-only">Tindakan</span>
          </th>
        </tr>
      </thead>
      <tbody class="max-md:flex max-md:flex-col max-md:gap-1.5">
        <tr
          v-for="holiday in holidays"
          :key="holiday.id"
          :class="[
            'border-t border-default max-md:flex max-md:flex-col max-md:rounded-sm max-md:border-0 max-md:bg-elevated max-md:py-3 max-md:pr-1.5 max-md:pl-4',
            { 'text-muted': holiday.date < today }
          ]"
        >
          <td class="py-1.5 pr-4 md:pl-4">
            {{ getDayName(holiday.date) }}, {{ formatShortDate(holiday.date) }}
          </td>
          <td class="py-1.5 pr-4 max-md:-order-1 max-md:py-0">
            <span :class="['font-semibold', { 'text-highlighted': holiday.date >= today }]">{{ holiday.name }}</span>
            <span
              v-if="holiday.type === 'leave'"
              class="text-muted"
            > (cuti bersama)</span>
          </td>
          <td class="py-1.5 pr-4 wrap-anywhere max-md:py-0">
            <span class="text-muted md:hidden">Oleh </span>{{ holiday.by }}
          </td>
          <td class="py-1.5">
            <div class="flex max-md:-ml-3 md:justify-end">
              <UButton
                label="Ubah"
                :aria-label="`Ubah ${holiday.name}, ${formatShortDate(holiday.date)}`"
                color="neutral"
                variant="ghost"
                size="xl"
                @click="edit(holiday)"
              />
              <DashboardConfirmButton
                label="Hapus"
                :title="`Hapus ${holiday.name}?`"
                :description="holiday.source ? 'Sinkronisasi berikutnya akan menawarkannya lagi.' : 'Ini tidak bisa dibatalkan.'"
                confirm-label="Hapus"
                @confirm="remove(holiday.id)"
              />
            </div>
          </td>
        </tr>
      </tbody>
    </table>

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
