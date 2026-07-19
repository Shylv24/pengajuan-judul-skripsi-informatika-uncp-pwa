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
import { searchStudents } from '@/lib/supabase/profiles'
import { listApprovedForAssignment } from '@/lib/supabase/proposals'
import { listSupervisors } from '@/lib/supabase/supervisors'
import { CONCENTRATION_LABELS, type Profile } from '@/lib/supabase/types'
import StudentEditModal from './StudentEditModal.vue'

type SortKey =
  | 'name'
  | 'nim'
  | 'cohort'
  | 'sks'
  | 'semester'
  | 'concentration'
  | 'eligibility'
  | 'supervisor'

const students = ref<Profile[]>([])
const loading = ref(true)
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
    const items = buildChecklist(s)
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

async function loadAssignments() {
  try {
    const [proposals, supervisors] = await Promise.all([
      listApprovedForAssignment({ limit: 500 }),
      listSupervisors(false),
    ])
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

async function load(q = '') {
  loading.value = true
  try {
    students.value = await searchStudents(q, { limit: 100 })
    if (!q) totalHint.value = students.value.length
  } finally {
    loading.value = false
  }
}

watch(query, (q) => {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    void load(q)
  }, 300)
})

onMounted(() => {
  void load()
  void loadAssignments()
})
onUnmounted(() => {
  if (debounceTimer) clearTimeout(debounceTimer)
})
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h2 class="text-headline-md text-primary">Data mahasiswa</h2>
        <p class="text-body-sm text-on-surface-variant">
          Menampilkan {{ displayed.length }} mahasiswa
          <span v-if="query.trim()">untuk pencarian</span>
          <span v-else-if="totalHint">(maks. 100 per halaman)</span>
          — klik baris untuk mengedit. Kolom dapat diurutkan.
        </p>
      </div>
      <div class="relative w-full sm:max-w-md">
        <Search
          class="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-outline"
          :stroke-width="1.75"
        />
        <input
          v-model="query"
          type="search"
          placeholder="Cari nama, NIM, telepon, email, atau angkatan…"
          class="h-10 w-full rounded-xl border border-outline-variant bg-surface pl-10 pr-3 text-body-sm focus:border-secondary focus:ring-2 focus:ring-secondary"
        />
      </div>
    </div>

    <div v-if="loading" class="space-y-2">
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
              <th class="px-3 py-3 font-medium text-right">Aksi</th>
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
                <p class="font-semibold text-primary">{{ s.full_name || '—' }}</p>
                <p v-if="s.phone" class="text-caption text-on-surface-variant">{{ s.phone }}</p>
              </td>
              <td class="px-3 py-3 text-on-surface-variant">{{ s.nim || '—' }}</td>
              <td class="px-3 py-3 text-on-surface-variant">{{ s.cohort_year ?? '—' }}</td>
              <td class="px-3 py-3 text-on-surface-variant">{{ s.total_sks }}</td>
              <td class="px-3 py-3 text-on-surface-variant">{{ s.current_semester }}</td>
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
                  <Pencil class="h-3.5 w-3.5" :stroke-width="2" />
                  Edit
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Mobile compact list -->
    <ul v-if="!loading && displayed.length" class="space-y-2 lg:hidden">
      <li v-for="s in displayed" :key="s.id">
        <button
          type="button"
          class="flex w-full items-center gap-3 rounded-xl border border-secondary/25 bg-surface px-3 py-3 text-left active:scale-[0.99] motion-reduce:transform-none"
          @click="openEdit(s)"
        >
          <div class="min-w-0 flex-1">
            <p class="truncate font-semibold text-primary">{{ s.full_name }}</p>
            <p class="truncate text-caption text-on-surface-variant">
              {{ s.nim || 'Tanpa NIM' }}
              <span v-if="s.cohort_year"> · Angkatan {{ s.cohort_year }}</span>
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
          <ChevronRight class="h-5 w-5 shrink-0 text-outline" :stroke-width="1.75" />
        </button>
      </li>
    </ul>

    <p v-else-if="!loading" class="py-10 text-center text-body-sm text-on-surface-variant">
      Tidak ada mahasiswa yang cocok.
    </p>

    <StudentEditModal
      :open="modalOpen"
      :student="editing"
      @close="modalOpen = false"
      @saved="onSaved"
    />
  </div>
</template>
