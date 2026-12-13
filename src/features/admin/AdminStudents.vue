<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  Search,
  ChevronRight,
  Pencil,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-vue-next'
import { buildChecklist } from '@/composables/useEligibility'
import { getCurrentAcademicPeriodId, listAcademicPeriods, TERM_LABELS } from '@/lib/supabase/academicPeriods'
import { searchStudents, getStudentPeriodLabels } from '@/lib/supabase/profiles'
import { listApprovedForAssignment } from '@/lib/supabase/proposals'
import { listRules } from '@/lib/supabase/schedules'
import { formatSupabaseError } from '@/lib/supabase/errors'
import { listSupervisors } from '@/lib/supabase/supervisors'
import { CONCENTRATION_LABELS, type AcademicPeriod, type EligibilityRule, type Profile } from '@/lib/supabase/types'
import AppButton from '@/components/AppButton.vue'
import StudentEditModal from './StudentEditModal.vue'

type PeriodFilterKey = 'current' | 'all' | string

type SortKey =
  | 'name'
  | 'nim'
  | 'cohort'
  | 'period'
  | 'sks'
  | 'semester'
  | 'concentration'
  | 'eligibility'
  | 'supervisor'

const PAGE_SIZE = 100
const students = ref<Profile[]>([])
const rules = ref<EligibilityRule[]>([])
const page = ref(1)
const hasNextPage = ref(false)
const periods = ref<AcademicPeriod[]>([])
const periodFilter = ref<PeriodFilterKey>('current')
const periodLabels = ref(new Map<string, string>())

const currentPeriod = computed(() => periods.value.find((p) => p.is_current) ?? null)

const periodGroups = computed(() => {
  const map = new Map<string, AcademicPeriod[]>()
  for (const p of periods.value) {
    const year = p.academic_year?.label ?? 'Tanpa tahun'
    const list = map.get(year) ?? []
    list.push(p)
    map.set(year, list)
  }
  return [...map.entries()]
    .sort(([a], [b]) => b.localeCompare(a, 'id'))
    .map(([year, list]) => ({
      year,
      periods: [...list].sort((a, b) => (a.term === 'ganjil' ? -1 : 1) - (b.term === 'ganjil' ? -1 : 1)),
    }))
})

const filterCaption = computed(() => {
  if (periodFilter.value === 'all') {
    return 'Seluruh mahasiswa terdaftar di sistem'
  }
  if (periodFilter.value === 'current') {
    return currentPeriod.value
      ? `Mahasiswa dengan pengajuan di gelombang ${currentPeriod.value.label}`
      : 'Semester berjalan belum diatur — atur di tab Jadwal'
  }
  const p = periods.value.find((x) => x.id === periodFilter.value)
  return p ? `Mahasiswa dengan pengajuan di gelombang ${p.label}` : 'Gelombang terpilih'
})

function periodTabClass(active: boolean): string {
  return active
    ? 'bg-surface font-semibold text-primary shadow-sm'
    : 'text-on-surface-variant hover:text-on-surface'
}

function setPeriodFilter(key: PeriodFilterKey) {
  periodFilter.value = key
}
const loading = ref(true)
const loadError = ref('')
const query = ref('')
const totalHint = ref(0)
const editing = ref<Profile | null>(null)
const modalOpen = ref(false)
const sort = ref<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'name', dir: 'asc' })

/** student_id → { s1, s2, title, complete } */
const assignmentByStudent = ref(
  new Map<
    string,
    { s1: string | null; s2: string | null; title: string; complete: boolean }
  >(),
)
const supervisorNames = ref(new Map<string, string>())

let debounceTimer: ReturnType<typeof setTimeout> | null = null

const eligibilityById = computed(() => {
  const map = new Map<string, { ok: number; total: number; verified: boolean }>()
  for (const s of students.value) {
    const items = buildChecklist(s, { rules: rules.value })
    map.set(s.id, {
      ok: items.filter((i) => i.ok).length,
      total: items.length,
      verified: Boolean(s.eligibility_verified_at),
    })
  }
  return map
})

function eligibilitySummary(s: Profile) {
  return (
    eligibilityById.value.get(s.id) ?? {
      ok: 0,
      total: 0,
      verified: Boolean(s.eligibility_verified_at),
    }
  )
}

function supervisorLabel(studentId: string): string {
  const a = assignmentByStudent.value.get(studentId)
  if (!a) return '—'
  const n1 = a.s1 ? supervisorNames.value.get(a.s1) : null
  const n2 = a.s2 ? supervisorNames.value.get(a.s2) : null
  if (n1 && n2) return `${n1} · ${n2}`
  if (n1) return `${n1} (II belum)`
  return 'Belum ditugaskan'
}

function openEdit(s: Profile) {
  editing.value = s
  modalOpen.value = true
}

function onSaved(updated: Profile) {
  const idx = students.value.findIndex((x) => x.id === updated.id)
  if (idx >= 0) students.value[idx] = updated
}

function toggleSort(key: SortKey) {
  if (sort.value.key === key) {
    sort.value = { key, dir: sort.value.dir === 'asc' ? 'desc' : 'asc' }
  } else {
    sort.value = { key, dir: 'asc' }
  }
}

function sortIcon(active: boolean, dir: 'asc' | 'desc') {
  if (!active) return ArrowUpDown
  return dir === 'asc' ? ArrowUp : ArrowDown
}

const displayed = computed(() => {
  const { key, dir } = sort.value
  const mul = dir === 'asc' ? 1 : -1
  return [...students.value].sort((a, b) => {
    switch (key) {
      case 'name':
        return mul * (a.full_name || '').localeCompare(b.full_name || '', 'id')
      case 'nim':
        return mul * (a.nim || '').localeCompare(b.nim || '', 'id')
      case 'cohort':
        return mul * ((a.cohort_year ?? 0) - (b.cohort_year ?? 0))
      case 'period':
        return mul * (periodLabels.value.get(a.id) ?? '').localeCompare(
          periodLabels.value.get(b.id) ?? '',
          'id',
        )
      case 'sks':
        return mul * (a.total_sks - b.total_sks)
      case 'semester':
        return mul * (a.current_semester - b.current_semester)
      case 'concentration': {
        const la = a.concentration ? CONCENTRATION_LABELS[a.concentration] : ''
        const lb = b.concentration ? CONCENTRATION_LABELS[b.concentration] : ''
        return mul * la.localeCompare(lb, 'id')
      }
      case 'eligibility': {
        const ea = eligibilitySummary(a)
        const eb = eligibilitySummary(b)
        const sa = ea.verified ? 100 : ea.ok
        const sb = eb.verified ? 100 : eb.ok
        return mul * (sa - sb)
      }
      case 'supervisor':
        return mul * supervisorLabel(a.id).localeCompare(supervisorLabel(b.id), 'id')
      default:
        return 0
    }
  })
})

function periodLabelForStudent(studentId: string): string {
  if (periodFilter.value === 'all') {
    return periodLabels.value.get(studentId) ?? 'Belum ajukan'
  }
  if (periodFilter.value === 'current') {
    return periodLabels.value.get(studentId) ?? periods.value.find((p) => p.is_current)?.label ?? '—'
  }
  return periods.value.find((p) => p.id === periodFilter.value)?.label ?? '—'
}

let assignmentsRequest = 0
let studentsRequest = 0

async function loadAssignments() {
  const request = ++assignmentsRequest
  const filter = periodFilter.value
  try {
    let periodId: string | null | undefined
    if (filter === 'current') {
      periodId = await getCurrentAcademicPeriodId()
    } else if (filter !== 'all') {
      periodId = filter
    }

    const [proposals, supervisors] = await Promise.all([
      listApprovedForAssignment({
        limit: 500,
        allPeriods: filter === 'all',
        periodId,
      }),
      listSupervisors(false),
    ])
    if (request !== assignmentsRequest) return
    const names = new Map<string, string>()
    for (const s of supervisors) names.set(s.id, s.full_name)
    supervisorNames.value = names

    const map = new Map<
      string,
      { s1: string | null; s2: string | null; title: string; complete: boolean }
    >()
    for (const p of proposals) {
      map.set(p.student_id, {
        s1: p.supervisor_1_id,
        s2: p.supervisor_2_id,
        title: p.proposed_title,
        complete: Boolean(p.supervisor_1_id && p.supervisor_2_id),
      })
    }
    assignmentByStudent.value = map
  } catch {
    // Non-blocking — table still works without supervisor column data.
  }
}

async function load(q = '', targetPage = page.value) {
  const request = ++studentsRequest
  const filter = periodFilter.value
  loading.value = true
  loadError.value = ''
  try {
    let periodId: string | null | undefined
    if (filter === 'current') {
      periodId = await getCurrentAcademicPeriodId()
    } else if (filter !== 'all') {
      periodId = filter
    }

    const offset = (targetPage - 1) * PAGE_SIZE
    const fetched = await searchStudents(q, {
      limit: PAGE_SIZE + 1,
      offset,
      periodId,
    })
    const nextExists = fetched.length > PAGE_SIZE
    const rows = nextExists ? fetched.slice(0, PAGE_SIZE) : fetched
    const labels = rows.length ? await getStudentPeriodLabels(rows.map((s) => s.id)) : new Map()
    if (request !== studentsRequest) return
    students.value = rows
    hasNextPage.value = nextExists
    page.value = targetPage
    periodLabels.value = labels
    if (!q) totalHint.value = rows.length
  } catch (e) {
    if (request !== studentsRequest) return
    loadError.value = formatSupabaseError(e)
    students.value = []
    hasNextPage.value = false
  } finally {
    if (request === studentsRequest) loading.value = false
  }
}

function goToPage(nextPage: number) {
  if (nextPage < 1 || loading.value) return
  void load(query.value, nextPage)
}

async function loadPeriods() {
  periods.value = await listAcademicPeriods().catch(() => [])
  if (!periods.value.some((p) => p.is_current)) {
    periodFilter.value = 'all'
  }
}

watch(query, (q) => {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    void load(q, 1)
  }, 300)
})

watch(periodFilter, () => {
  void load(query.value, 1)
  void loadAssignments()
})

onMounted(async () => {
  await Promise.all([
    loadPeriods(),
    listRules().then((r) => { rules.value = r }).catch(() => {}),
  ])
  void load('', 1)
  void loadAssignments()
})
onUnmounted(() => {
  if (debounceTimer) clearTimeout(debounceTimer)
})
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div class="min-w-0 flex-1">
        <h2 class="text-headline-md text-primary">
          Data mahasiswa
        </h2>
        <p class="text-body-sm text-on-surface-variant">
          Menampilkan {{ displayed.length }} mahasiswa
          <span v-if="query.trim()">untuk pencarian</span>
          <span v-else-if="totalHint">(maks. 100 per halaman)</span>
          — klik baris untuk mengedit. Kolom dapat diurutkan.
        </p>
        <p class="mt-1 text-caption text-outline">
          {{ filterCaption }}
        </p>
      </div>
      <div class="relative w-full shrink-0 sm:max-w-md">
        <Search
          class="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-outline"
          :stroke-width="1.75"
        />
        <input
          v-model="query"
          type="search"
          aria-label="Cari mahasiswa"
          placeholder="Cari nama, NIM, email, atau angkatan"
          class="h-11 w-full rounded-xl border border-outline-variant bg-surface pl-10 pr-3 text-body-md placeholder:text-on-surface-variant focus:border-secondary focus:ring-2 focus:ring-secondary"
        >
      </div>
    </div>

    <section class="space-y-3 rounded-2xl border border-secondary/20 bg-surface p-3 sm:p-4">
      <p class="text-label-sm font-semibold text-primary">
        Gelombang pengajuan
      </p>

      <div
        class="inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-outline-variant bg-surface-container-low p-1"
        role="tablist"
        aria-label="Kategori gelombang"
      >
        <button
          type="button"
          role="tab"
          class="min-h-11 rounded-lg px-3 py-2 text-label-sm transition-colors"
          :class="periodTabClass(periodFilter === 'current')"
          :aria-selected="periodFilter === 'current'"
          @click="setPeriodFilter('current')"
        >
          Semester berjalan
          <span
            v-if="currentPeriod"
            class="ml-1 rounded-full bg-secondary-container px-1.5 py-0.5 text-caption font-semibold text-on-secondary-container"
          >
            {{ TERM_LABELS[currentPeriod.term] }}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          class="min-h-11 rounded-lg px-3 py-2 text-label-sm transition-colors"
          :class="periodTabClass(periodFilter === 'all')"
          :aria-selected="periodFilter === 'all'"
          @click="setPeriodFilter('all')"
        >
          Semua mahasiswa
        </button>
      </div>

      <div
        v-if="periodGroups.length"
        class="space-y-2.5"
      >
        <div
          v-for="group in periodGroups"
          :key="group.year"
          class="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3"
        >
          <span class="shrink-0 text-label-sm text-on-surface-variant sm:w-24">{{ group.year }}</span>
          <div
            class="inline-flex flex-wrap gap-1 rounded-xl border border-outline-variant/70 bg-surface-container-lowest p-1"
            role="tablist"
            :aria-label="`Periode ${group.year}`"
          >
            <button
              v-for="p in group.periods"
              :key="p.id"
              type="button"
              role="tab"
              class="min-h-11 rounded-lg px-3 py-1.5 text-label-sm transition-colors"
              :class="periodTabClass(periodFilter === p.id)"
              :aria-selected="periodFilter === p.id"
              @click="setPeriodFilter(p.id)"
            >
              {{ TERM_LABELS[p.term] }}
              <span
                v-if="p.is_current"
                class="ml-1 text-caption text-secondary"
              >· aktif</span>
            </button>
          </div>
        </div>
      </div>
    </section>

    <p
      v-if="loadError"
      class="rounded-xl bg-error-container px-4 py-3 text-body-sm text-on-error-container"
      role="alert"
    >
      {{ loadError }}
    </p>

    <div
      v-if="loading"
      class="space-y-2"
    >
      <div
        v-for="i in 5"
        :key="i"
        class="h-12 animate-pulse rounded-xl border border-secondary/20 bg-surface"
      />
    </div>

    <!-- Desktop table -->
    <div
      v-else-if="displayed.length"
      class="hidden overflow-hidden rounded-xl border border-secondary/25 bg-surface lg:block"
    >
      <div class="scrollbar-hide overflow-x-auto">
        <table class="w-full min-w-[900px] text-left text-body-sm">
          <thead class="bg-surface-container-low text-label-sm text-on-surface-variant">
            <tr>
              <th
                v-for="col in [
                  { key: 'name' as const, label: 'Mahasiswa' },
                  { key: 'nim' as const, label: 'NIM' },
                  { key: 'cohort' as const, label: 'Angkatan' },
                  { key: 'period' as const, label: 'Periode' },
                  { key: 'sks' as const, label: 'SKS' },
                  { key: 'semester' as const, label: 'Sem' },
                  { key: 'concentration' as const, label: 'Konsentrasi' },
                  { key: 'eligibility' as const, label: 'Kelayakan' },
                  { key: 'supervisor' as const, label: 'Pembimbing' },
                ]"
                :key="col.key"
                class="px-3 py-3"
              >
                <button
                  type="button"
                  class="inline-flex items-center gap-1 font-medium hover:text-primary"
                  @click="toggleSort(col.key)"
                >
                  {{ col.label }}
                  <component
                    :is="sortIcon(sort.key === col.key, sort.dir)"
                    class="h-3.5 w-3.5"
                    :stroke-width="2"
                  />
                </button>
              </th>
              <th class="px-3 py-3 font-medium text-right">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-outline-variant/40">
            <tr
              v-for="s in displayed"
              :key="s.id"
              class="cursor-pointer hover:bg-surface-container-lowest/80"
              @click="openEdit(s)"
            >
              <td class="px-3 py-3">
                <p class="font-semibold text-primary">
                  {{ s.full_name || '—' }}
                </p>
                <p
                  v-if="s.phone"
                  class="text-caption text-on-surface-variant"
                >
                  {{ s.phone }}
                </p>
              </td>
              <td class="px-3 py-3 text-on-surface-variant">
                {{ s.nim || '—' }}
              </td>
              <td class="px-3 py-3 text-on-surface-variant">
                {{ s.cohort_year ?? '—' }}
              </td>
              <td class="px-3 py-3 text-on-surface-variant">
                {{ periodLabelForStudent(s.id) }}
              </td>
              <td class="px-3 py-3 text-on-surface-variant">
                {{ s.total_sks }}
              </td>
              <td class="px-3 py-3 text-on-surface-variant">
                {{ s.current_semester }}
              </td>
              <td class="px-3 py-3 text-on-surface-variant">
                {{ s.concentration ? CONCENTRATION_LABELS[s.concentration] : '—' }}
              </td>
              <td class="px-3 py-3">
                <span
                  v-if="eligibilitySummary(s).verified"
                  class="rounded-full bg-secondary-container px-2 py-0.5 text-caption font-semibold text-on-secondary-container"
                >
                  Terverifikasi
                </span>
                <span
                  v-else
                  class="rounded-full bg-surface-container-high px-2 py-0.5 text-caption font-semibold text-on-surface-variant"
                >
                  {{ eligibilitySummary(s).ok }}/{{ eligibilitySummary(s).total }} syarat
                </span>
              </td>
              <td class="max-w-[12rem] px-3 py-3 text-caption text-on-surface-variant">
                <span class="line-clamp-2">{{ supervisorLabel(s.id) }}</span>
              </td>
              <td class="px-3 py-3 text-right">
                <button
                  type="button"
                  class="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-label-sm font-semibold text-secondary hover:bg-secondary-container/40"
                  @click.stop="openEdit(s)"
                >
                  <Pencil
                    class="h-3.5 w-3.5"
                    :stroke-width="2"
                  />
                  Edit
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Mobile compact list -->
    <ul
      v-if="!loading && displayed.length"
      class="space-y-2 lg:hidden"
    >
      <li
        v-for="s in displayed"
        :key="s.id"
      >
        <button
          type="button"
          class="flex w-full items-center gap-3 rounded-xl border border-secondary/25 bg-surface px-3 py-3 text-left active:scale-[0.99] motion-reduce:transform-none"
          @click="openEdit(s)"
        >
          <div class="min-w-0 flex-1">
            <p class="truncate font-semibold text-primary">
              {{ s.full_name }}
            </p>
            <p class="truncate text-caption text-on-surface-variant">
              {{ s.nim || 'Tanpa NIM' }}
              <span v-if="s.cohort_year"> · Angkatan {{ s.cohort_year }}</span>
              <span v-if="s.concentration"> · {{ CONCENTRATION_LABELS[s.concentration] }}</span>
            </p>
            <p class="mt-1 text-caption text-outline">
              SKS {{ s.total_sks }} · Sem {{ s.current_semester }}
              <span v-if="eligibilitySummary(s).verified"> · Terverifikasi</span>
            </p>
            <p
              v-if="assignmentByStudent.has(s.id)"
              class="mt-0.5 truncate text-caption text-secondary"
            >
              {{ supervisorLabel(s.id) }}
            </p>
          </div>
          <ChevronRight
            class="h-5 w-5 shrink-0 text-outline"
            :stroke-width="1.75"
          />
        </button>
      </li>
    </ul>

    <p
      v-else-if="!loading"
      class="py-10 text-center text-body-sm text-on-surface-variant"
    >
      <template v-if="periodFilter === 'current' && !currentPeriod">
        Semester berjalan belum diatur. Buka tab <strong>Jadwal</strong> untuk mengaktifkan periode.
      </template>
      <template v-else-if="periodFilter !== 'all'">
        Tidak ada mahasiswa dengan pengajuan di gelombang ini.
        <span class="mt-2 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            class="font-semibold text-secondary underline-offset-2 hover:underline"
            @click="setPeriodFilter('current')"
          >
            Semester berjalan
          </button>
          <span class="text-outline">·</span>
          <button
            type="button"
            class="font-semibold text-secondary underline-offset-2 hover:underline"
            @click="setPeriodFilter('all')"
          >
            Semua mahasiswa
          </button>
        </span>
      </template>
      <template v-else>
        Tidak ada mahasiswa yang cocok.
      </template>
    </p>

    <div
      v-if="!loading && (page > 1 || hasNextPage)"
      class="flex items-center justify-between gap-3 pt-1"
    >
      <AppButton
        variant="ghost"
        size="sm"
        :disabled="page <= 1"
        @click="goToPage(page - 1)"
      >
        Sebelumnya
      </AppButton>
      <span class="text-caption text-on-surface-variant">
        Halaman {{ page }}
      </span>
      <AppButton
        variant="ghost"
        size="sm"
        :disabled="!hasNextPage"
        @click="goToPage(page + 1)"
      >
        Berikutnya
      </AppButton>
    </div>

    <StudentEditModal
      :open="modalOpen"
      :student="editing"
      @close="modalOpen = false"
      @saved="onSaved"
    />
  </div>
</template>
