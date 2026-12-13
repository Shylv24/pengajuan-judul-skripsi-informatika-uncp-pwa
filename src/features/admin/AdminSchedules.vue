<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { CalendarClock, Info, CalendarCheck, Plus, CheckCircle2 } from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import AppToggle from '@/components/AppToggle.vue'
import AppSelect from '@/components/AppSelect.vue'
import {
  createAcademicPeriod,
  createAcademicYear,
  getCurrentAcademicPeriod,
  listAcademicPeriods,
  listAcademicYears,
  setCurrentPeriod,
  TERM_LABELS,
} from '@/lib/supabase/academicPeriods'
import { listSchedules, setScheduleDay } from '@/lib/supabase/schedules'
import { formatSupabaseError } from '@/lib/supabase/errors'
import type { AcademicPeriod, AcademicTerm, AcademicYear } from '@/lib/supabase/types'

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

const periods = ref<AcademicPeriod[]>([])
const years = ref<AcademicYear[]>([])
const currentPeriod = ref<AcademicPeriod | null>(null)
const selectedPeriodId = ref<string | null>(null)
const active = ref<Set<number>>(new Set())
const loading = ref(true)
const saving = ref<number | null>(null)
const activating = ref<string | null>(null)
const message = ref('')
const error = ref('')

const showYearForm = ref(false)
const showPeriodForm = ref(false)
const newYearLabel = ref('')
const newPeriodYearId = ref<string | null>(null)
const newPeriodTerm = ref<AcademicTerm>('ganjil')
const creating = ref(false)

const yearSelectOptions = computed(() => [
  { value: null, label: 'Pilih tahun', disabled: true },
  ...years.value.map((y) => ({ value: y.id, label: y.label })),
])

const termSelectOptions = computed(() => [
  { value: 'ganjil' as const, label: TERM_LABELS.ganjil },
  { value: 'genap' as const, label: TERM_LABELS.genap },
])

const selectedPeriod = computed(
  () => periods.value.find((p) => p.id === selectedPeriodId.value) ?? null,
)

const activeCount = computed(() => active.value.size)

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [periodRows, yearRows, current] = await Promise.all([
      listAcademicPeriods(),
      listAcademicYears(),
      getCurrentAcademicPeriod(),
    ])
    periods.value = periodRows.sort((a, b) => {
      const ya = a.academic_year?.label ?? ''
      const yb = b.academic_year?.label ?? ''
      if (ya !== yb) return yb.localeCompare(ya, 'id')
      if (a.term !== b.term) return a.term === 'ganjil' ? -1 : 1
      return 0
    })
    years.value = yearRows
    currentPeriod.value = current
    if (!selectedPeriodId.value) {
      selectedPeriodId.value = current?.id ?? periods.value[0]?.id ?? null
    }
    await loadSchedules()
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    loading.value = false
  }
}

async function loadSchedules() {
  if (!selectedPeriodId.value) {
    active.value = new Set()
    return
  }
  const rows = await listSchedules(selectedPeriodId.value)
  active.value = new Set(rows.filter((r) => r.is_active).map((r) => r.day_of_week))
}

async function toggle(day: number) {
  if (!selectedPeriodId.value || saving.value !== null) return
  saving.value = day
  error.value = ''
  message.value = ''
  const nextActive = !active.value.has(day)
  try {
    await setScheduleDay(selectedPeriodId.value, day, nextActive)
    if (nextActive) active.value.add(day)
    else active.value.delete(day)
    active.value = new Set(active.value)
    message.value = 'Jadwal diperbarui.'
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    saving.value = null
  }
}

async function activatePeriod(periodId: string) {
  if (activating.value) return
  activating.value = periodId
  error.value = ''
  message.value = ''
  try {
    await setCurrentPeriod(periodId)
    message.value = 'Semester berjalan diperbarui.'
    await load()
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    activating.value = null
  }
}

async function selectPeriod(periodId: string) {
  selectedPeriodId.value = periodId
  error.value = ''
  try {
    await loadSchedules()
  } catch (e) {
    error.value = formatSupabaseError(e)
  }
}

async function submitYear() {
  if (creating.value) return
  if (!newYearLabel.value.trim()) {
    error.value = 'Label tahun ajaran wajib diisi.'
    return
  }
  creating.value = true
  error.value = ''
  try {
    await createAcademicYear(newYearLabel.value.trim(), { createPeriods: true })
    newYearLabel.value = ''
    showYearForm.value = false
    message.value = 'Tahun ajaran ditambahkan (Ganjil & Genap).'
    await load()
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    creating.value = false
  }
}

async function submitPeriod() {
  if (creating.value) return
  if (!newPeriodYearId.value) {
    error.value = 'Pilih tahun ajaran.'
    return
  }
  creating.value = true
  error.value = ''
  try {
    await createAcademicPeriod(newPeriodYearId.value, newPeriodTerm.value)
    showPeriodForm.value = false
    message.value = 'Periode ditambahkan.'
    await load()
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    creating.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-5">
    <section
      class="rounded-2xl border p-4"
      :class="
        currentPeriod
          ? 'border-secondary/30 bg-secondary-container/20'
          : 'border-error/30 bg-error-container/20'
      "
    >
      <div class="flex items-start gap-3">
        <CalendarClock
          class="mt-0.5 h-6 w-6 shrink-0"
          :class="currentPeriod ? 'text-secondary' : 'text-error'"
          :stroke-width="1.75"
        />
        <div class="min-w-0 flex-1">
          <h3 class="text-headline-md text-on-surface">
            Semester Berjalan
          </h3>
          <p
            v-if="currentPeriod"
            class="text-body-md font-medium text-on-surface"
          >
            {{ currentPeriod.label }}
          </p>
          <p
            v-else
            class="text-body-sm text-on-error-container"
          >
            Belum diatur — mahasiswa tidak dapat mengirim pengajuan.
          </p>
          <p class="mt-1 text-body-sm text-on-surface-variant">
            Pengajuan mahasiswa saat ini masuk ke gelombang semester ini.
          </p>
        </div>
      </div>
    </section>

    <p
      v-if="message"
      class="rounded-xl bg-secondary-container/30 px-4 py-3 text-body-sm text-on-surface"
    >
      {{ message }}
    </p>
    <p
      v-if="error"
      class="rounded-xl bg-error-container px-4 py-3 text-body-sm text-on-error-container"
    >
      {{ error }}
    </p>

    <section class="space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h4 class="text-headline-md text-on-surface">
          Daftar Periode Akademik
        </h4>
        <div class="flex flex-wrap gap-2">
          <AppButton
            variant="tonal"
            size="sm"
            @click="showYearForm = !showYearForm"
          >
            <Plus
              class="h-4 w-4"
              :stroke-width="2"
            />
            Tahun ajaran
          </AppButton>
          <AppButton
            variant="tonal"
            size="sm"
            @click="showPeriodForm = !showPeriodForm"
          >
            <Plus
              class="h-4 w-4"
              :stroke-width="2"
            />
            Periode
          </AppButton>
        </div>
      </div>

      <form
        v-if="showYearForm"
        class="panel-enter flex flex-col gap-3 rounded-xl border border-secondary/20 bg-surface p-4 sm:flex-row sm:items-end"
        @submit.prevent="submitYear"
      >
        <label class="flex min-w-0 flex-1 flex-col gap-1">
          <span class="text-label-sm text-on-surface-variant">Tahun ajaran</span>
          <input
            v-model="newYearLabel"
            type="text"
            placeholder="2026/2027"
            class="rounded-lg border border-outline-variant bg-surface px-3 py-2 text-body-md"
          >
        </label>
        <AppButton
          type="submit"
          size="sm"
          :disabled="creating"
        >
          Simpan
        </AppButton>
      </form>

      <form
        v-if="showPeriodForm"
        class="panel-enter flex flex-col gap-3 rounded-xl border border-secondary/20 bg-surface p-4 sm:flex-row sm:items-end"
        @submit.prevent="submitPeriod"
      >
        <AppSelect
          v-model="newPeriodYearId"
          label="Tahun ajaran"
          :options="yearSelectOptions"
          placeholder="Pilih tahun"
          class="min-w-0 flex-1"
        />
        <AppSelect
          v-model="newPeriodTerm"
          label="Semester"
          :options="termSelectOptions"
          class="sm:w-44"
        />
        <AppButton
          type="submit"
          size="sm"
          :disabled="creating"
        >
          Simpan
        </AppButton>
      </form>

      <div
        v-if="loading"
        class="space-y-2"
      >
        <div
          v-for="i in 3"
          :key="i"
          class="h-14 animate-pulse rounded-xl border border-secondary/20 bg-surface"
        />
      </div>

      <ul
        v-else-if="periods.length"
        class="space-y-2"
      >
        <li
          v-for="p in periods"
          :key="p.id"
          class="flex flex-col gap-3 rounded-xl border border-secondary/20 bg-surface px-4 py-3.5 sm:flex-row sm:items-center"
          :class="selectedPeriodId === p.id ? 'ring-2 ring-secondary/40' : ''"
        >
          <div class="min-w-0 flex-1">
            <p class="text-body-md font-medium text-on-surface">
              {{ p.label }}
            </p>
            <p
              v-if="p.is_current"
              class="text-label-sm text-secondary"
            >
              Semester berjalan
            </p>
          </div>
          <div class="flex flex-wrap gap-2">
            <AppButton
              variant="tonal"
              size="sm"
              @click="selectPeriod(p.id)"
            >
              Atur jadwal
            </AppButton>
            <AppButton
              v-if="!p.is_current"
              variant="primary"
              size="sm"
              :disabled="activating === p.id"
              @click="activatePeriod(p.id)"
            >
              <CheckCircle2
                class="h-4 w-4"
                :stroke-width="2"
              />
              Aktifkan
            </AppButton>
          </div>
        </li>
      </ul>

      <p
        v-else
        class="rounded-xl bg-surface-variant/40 px-4 py-3 text-body-sm text-on-surface-variant"
      >
        Belum ada periode. Tambahkan tahun ajaran terlebih dahulu.
      </p>
    </section>

    <section class="space-y-3">
      <div class="flex items-center gap-3 rounded-2xl border border-secondary/20 bg-surface p-4">
        <div class="flex h-11 w-11 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container">
          <CalendarClock
            class="h-6 w-6"
            :stroke-width="1.75"
          />
        </div>
        <div>
          <h3 class="text-headline-md text-on-surface">
            Jadwal Pengajuan
          </h3>
          <p class="text-body-sm text-on-surface-variant">
            <template v-if="selectedPeriod">
              {{ selectedPeriod.label }} —
            </template>
            {{ activeCount }} hari aktif dalam seminggu.
          </p>
        </div>
      </div>

      <p
        v-if="!selectedPeriodId"
        class="rounded-xl bg-error-container px-4 py-3 text-body-sm text-on-error-container"
      >
        Pilih periode untuk mengatur jadwal hari.
      </p>

      <ul
        v-else
        class="space-y-2"
      >
        <li
          v-for="(name, idx) in DAYS"
          :key="idx"
          class="flex items-center gap-3 rounded-xl border border-secondary/20 bg-surface px-4 py-3.5"
        >
          <span class="flex min-w-0 flex-1 items-center gap-2.5">
            <CalendarCheck
              class="h-5 w-5"
              :class="active.has(idx) ? 'text-secondary' : 'text-outline'"
              :stroke-width="1.75"
            />
            <span class="text-body-md font-medium text-on-surface">{{ name }}</span>
          </span>
          <AppToggle
            :model-value="active.has(idx)"
            :aria-label="'Buka pengajuan hari ' + name"
            :disabled="saving === idx"
            @update:model-value="toggle(idx)"
          />
        </li>
      </ul>
    </section>

    <section class="flex items-start gap-3 rounded-2xl border border-tertiary-container/20 bg-tertiary-fixed-dim/15 p-4">
      <Info
        class="mt-0.5 h-5 w-5 shrink-0 text-on-tertiary-container"
        :stroke-width="2"
      />
      <p class="text-body-sm italic text-on-surface-variant">
        Perubahan jadwal langsung berdampak pada akses mahasiswa saat semester berjalan aktif.
        Siapkan periode mendatang tanpa mengaktifkan agar tidak mengganggu gelombang saat ini.
      </p>
    </section>
  </div>
</template>
