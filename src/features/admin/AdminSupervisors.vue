<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { DialogTitle } from '@headlessui/vue'
import AppDialog from '@/components/AppDialog.vue'
import ConfirmModal from '@/components/ConfirmModal.vue'
import {
  Plus,
  UserCheck,
  UserX,
  UserCog,
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Pencil,
  Users,
  Trash2,
} from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import AppSelect from '@/components/AppSelect.vue'
import TitleSimilarityResults from '@/components/TitleSimilarityResults.vue'
import {
  addSupervisor,
  deleteSupervisor,
  listSupervisorsWithLoad,
  setSupervisorActive,
  updateSupervisor,
  validateSupervisorInput,
  type SupervisorWithLoad,
} from '@/lib/supabase/supervisors'
import {
  assignProposalSupervisors,
  listApprovedForAssignment,
  type ProposalWithStudent,
} from '@/lib/supabase/proposals'
import { getCurrentAcademicPeriodId, listAcademicPeriods } from '@/lib/supabase/academicPeriods'
import type { AcademicPeriod } from '@/lib/supabase/types'
import { sendPushNotification } from '@/lib/supabase/notify'
import { formatSupabaseError } from '@/lib/supabase/errors'
import { useAuthStore } from '@/stores/auth'

type Panel = 'kelola' | 'penugasan'
type AssignFilter = 'all' | 'pending' | 'done'
type AssignSortKey = 'student' | 'nim' | 'title' | 'status' | 'approved_at'
type DosenSortKey = 'name' | 'nidn' | 'nuptk' | 'bidang' | 'as1' | 'as2' | 'total' | 'active'

const auth = useAuthStore()

const panel = ref<Panel>('penugasan')
const items = ref<SupervisorWithLoad[]>([])
const assignments = ref<ProposalWithStudent[]>([])
const similarityTarget = ref<ProposalWithStudent | null>(null)
const similarityButtonClass = 'inline-flex min-h-11 items-center rounded text-body-sm font-medium text-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
const periods = ref<AcademicPeriod[]>([])
const assignPeriodFilter = ref<'current' | 'all' | string>('all')
const loading = ref(true)
const name = ref('')
const nidn = ref('')
const nuptk = ref('')
const bidang = ref('')
const formError = ref('')
const busy = ref(false)
const editingId = ref<string | null>(null)
const editForm = reactive({ name: '', nidn: '', nuptk: '', bidang: '' })
const editError = ref('')
const deletionTarget = ref<SupervisorWithLoad | null>(null)
const deleting = ref(false)
const editBusy = ref(false)
const assignBusy = ref<Record<string, boolean>>({})
const assignError = ref('')
const assignOk = ref('')

const dosenQuery = ref('')
const assignQuery = ref('')
const assignFilter = ref<AssignFilter>('pending')
const assignPeriodOptions = computed(() => [
  { value: 'all', label: 'Semua periode' },
  { value: 'current', label: 'Semester berjalan' },
  ...periods.value.map((p) => ({ value: p.id, label: p.label ?? p.id })),
])
const dosenSort = ref<{ key: DosenSortKey; dir: 'asc' | 'desc' }>({ key: 'total', dir: 'asc' })
const assignSort = ref<{ key: AssignSortKey; dir: 'asc' | 'desc' }>({
  key: 'approved_at',
  dir: 'desc',
})

const draft = reactive<Record<string, { s1: string | null; s2: string | null }>>({})

const inputClass =
  'h-11 w-full rounded-xl border border-secondary bg-surface px-3 text-body-sm text-on-surface placeholder:text-outline-variant focus:border-secondary focus:ring-2 focus:ring-secondary'

const editInputClass =
  'h-9 w-full rounded-lg border border-secondary/50 bg-surface px-2.5 text-body-sm text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary'

function supervisorSelectOptions(p: ProposalWithStudent) {
  return [
    { value: null, label: '— pilih —' },
    ...optionsFor(p).map((s) => ({ value: s.id, label: optionLabel(s) })),
  ]
}

function supervisorSelectOptionsS2(p: ProposalWithStudent) {
  return [
    { value: null, label: '— belum —' },
    ...optionsFor(p).map((s) => ({ value: s.id, label: optionLabel(s) })),
  ]
}

const searchClass =
  'h-10 w-full rounded-xl border border-outline-variant bg-surface pl-10 pr-3 text-body-sm focus:border-secondary focus:ring-2 focus:ring-secondary'

const activeWithLoad = computed(() => items.value.filter((s) => s.is_active))

const nameById = computed(() => {
  const map = new Map<string, string>()
  for (const s of items.value) map.set(s.id, s.full_name)
  return map
})

const canAddDosen = computed(() => {
  const input = {
    full_name: name.value,
    nidn: nidn.value,
    nuptk: nuptk.value,
    bidang: bidang.value,
  }
  return validateSupervisorInput(input) === null
})

const canSaveEdit = computed(() => {
  const input = {
    full_name: editForm.name,
    nidn: editForm.nidn,
    nuptk: editForm.nuptk,
    bidang: editForm.bidang,
  }
  return validateSupervisorInput(input) === null
})

function optionsFor(p: ProposalWithStudent): SupervisorWithLoad[] {
  const byId = new Map(items.value.map((s) => [s.id, s]))
  const selected = [draft[p.id]?.s1, draft[p.id]?.s2, p.supervisor_1_id, p.supervisor_2_id]
  const extras = selected
    .filter((id): id is string => Boolean(id))
    .map((id) => byId.get(id))
    .filter((s): s is SupervisorWithLoad => s != null && !s.is_active)
  const seen = new Set<string>()
  const out: SupervisorWithLoad[] = []
  for (const s of [...activeWithLoad.value, ...extras]) {
    if (seen.has(s.id)) continue
    seen.add(s.id)
    out.push(s)
  }
  return out
}

function ensureDraft(p: ProposalWithStudent) {
  if (!draft[p.id]) {
    draft[p.id] = { s1: p.supervisor_1_id, s2: p.supervisor_2_id }
  }
}

function identityLabel(s: SupervisorWithLoad): string {
  const parts: string[] = []
  if (s.nidn) parts.push(`NIDN ${s.nidn}`)
  if (s.nuptk) parts.push(`NUPTK ${s.nuptk}`)
  return parts.join(' · ')
}

function optionLabel(s: SupervisorWithLoad): string {
  const idPart = identityLabel(s)
  const base = `${s.full_name} — ${s.bidang}`
  const suffix = idPart ? ` (${idPart})` : ''
  return `${base}${suffix} · ${s.total} mhs`
}

function isPending(p: ProposalWithStudent): boolean {
  return !p.supervisor_1_id || !p.supervisor_2_id
}

function toggleDosenSort(key: DosenSortKey) {
  if (dosenSort.value.key === key) {
    dosenSort.value = { key, dir: dosenSort.value.dir === 'asc' ? 'desc' : 'asc' }
  } else {
    dosenSort.value = { key, dir: key === 'name' || key === 'nidn' || key === 'nuptk' || key === 'bidang' ? 'asc' : 'asc' }
  }
}

function toggleAssignSort(key: AssignSortKey) {
  if (assignSort.value.key === key) {
    assignSort.value = { key, dir: assignSort.value.dir === 'asc' ? 'desc' : 'asc' }
  } else {
    assignSort.value = { key, dir: key === 'approved_at' ? 'desc' : 'asc' }
  }
}

function sortIcon(active: boolean, dir: 'asc' | 'desc') {
  if (!active) return ArrowUpDown
  return dir === 'asc' ? ArrowUp : ArrowDown
}

const filteredDosen = computed(() => {
  const q = dosenQuery.value.trim().toLowerCase()
  let rows = items.value
  if (q) {
    rows = rows.filter(
      (s) =>
        s.full_name.toLowerCase().includes(q) ||
        (s.nidn || '').toLowerCase().includes(q) ||
        (s.nuptk || '').toLowerCase().includes(q) ||
        s.bidang.toLowerCase().includes(q),
    )
  }
  const { key, dir } = dosenSort.value
  const mul = dir === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    switch (key) {
      case 'name':
        return mul * a.full_name.localeCompare(b.full_name, 'id')
      case 'nidn':
        return mul * (a.nidn || '').localeCompare(b.nidn || '', 'id')
      case 'nuptk':
        return mul * (a.nuptk || '').localeCompare(b.nuptk || '', 'id')
      case 'bidang':
        return mul * a.bidang.localeCompare(b.bidang, 'id')
      case 'as1':
        return mul * (a.as_pembimbing_1 - b.as_pembimbing_1)
      case 'as2':
        return mul * (a.as_pembimbing_2 - b.as_pembimbing_2)
      case 'total':
        return mul * (a.total - b.total) || a.full_name.localeCompare(b.full_name, 'id')
      case 'active':
        return mul * (Number(b.is_active) - Number(a.is_active))
      default:
        return 0
    }
  })
})

const filteredAssignments = computed(() => {
  const q = assignQuery.value.trim().toLowerCase()
  let rows = assignments.value
  if (assignFilter.value === 'pending') rows = rows.filter(isPending)
  if (assignFilter.value === 'done') rows = rows.filter((p) => !isPending(p))
  if (q) {
    rows = rows.filter((p) => {
      const name = (p.student?.full_name || '').toLowerCase()
      const nim = (p.student?.nim || '').toLowerCase()
      const title = (p.proposed_title || '').toLowerCase()
      const s1 = (nameById.value.get(p.supervisor_1_id || '') || '').toLowerCase()
      const s2 = (nameById.value.get(p.supervisor_2_id || '') || '').toLowerCase()
      return (
        name.includes(q) ||
        nim.includes(q) ||
        title.includes(q) ||
        s1.includes(q) ||
        s2.includes(q)
      )
    })
  }
  const { key, dir } = assignSort.value
  const mul = dir === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    switch (key) {
      case 'student':
        return (
          mul *
          (a.student?.full_name || '').localeCompare(b.student?.full_name || '', 'id')
        )
      case 'nim':
        return mul * (a.student?.nim || '').localeCompare(b.student?.nim || '', 'id')
      case 'title':
        return mul * a.proposed_title.localeCompare(b.proposed_title, 'id')
      case 'status':
        return mul * (Number(isPending(a)) - Number(isPending(b)))
      case 'approved_at':
        return mul * (a.approved_at || '').localeCompare(b.approved_at || '')
      default:
        return 0
    }
  })
})

const pendingCount = computed(() => assignments.value.filter(isPending).length)
const doneCount = computed(() => assignments.value.length - pendingCount.value)

async function loadAssignments() {
  let periodId: string | null | undefined
  if (assignPeriodFilter.value === 'current') {
    periodId = await getCurrentAcademicPeriodId()
  } else if (assignPeriodFilter.value !== 'all') {
    periodId = assignPeriodFilter.value
  }

  const proposals = await listApprovedForAssignment({
    limit: 500,
    allPeriods: assignPeriodFilter.value === 'all',
    periodId: assignPeriodFilter.value === 'all' ? undefined : periodId,
  })
  assignments.value = proposals
  for (const p of proposals) ensureDraft(p)
}

async function load() {
  loading.value = true
  assignError.value = ''
  try {
    const supervisors = await listSupervisorsWithLoad()
    items.value = supervisors
    await loadAssignments()
  } catch (e) {
    assignError.value = formatSupabaseError(e)
  } finally {
    loading.value = false
  }
}

function resetAddForm() {
  name.value = ''
  nidn.value = ''
  nuptk.value = ''
  bidang.value = ''
  formError.value = ''
}

async function add() {
  formError.value = ''
  const input = {
    full_name: name.value,
    nidn: nidn.value,
    nuptk: nuptk.value,
    bidang: bidang.value,
  }
  const validationError = validateSupervisorInput(input)
  if (validationError) {
    formError.value = validationError
    return
  }

  busy.value = true
  try {
    await addSupervisor(input)
    resetAddForm()
    await load()
  } catch (e) {
    formError.value = formatSupabaseError(e)
  } finally {
    busy.value = false
  }
}

function startEdit(s: SupervisorWithLoad) {
  editingId.value = s.id
  editForm.name = s.full_name
  editForm.nidn = s.nidn || ''
  editForm.nuptk = s.nuptk || ''
  editForm.bidang = s.bidang
  editError.value = ''
}

function cancelEdit() {
  editingId.value = null
  editError.value = ''
}

async function saveEdit() {
  if (!editingId.value) return
  editError.value = ''
  const input = {
    full_name: editForm.name,
    nidn: editForm.nidn,
    nuptk: editForm.nuptk,
    bidang: editForm.bidang,
  }
  const validationError = validateSupervisorInput(input)
  if (validationError) {
    editError.value = validationError
    return
  }

  editBusy.value = true
  try {
    await updateSupervisor(editingId.value, input)
    editingId.value = null
    await load()
  } catch (e) {
    editError.value = formatSupabaseError(e)
  } finally {
    editBusy.value = false
  }
}

async function toggle(s: SupervisorWithLoad) {
  await setSupervisorActive(s.id, !s.is_active)
  await load()
}

async function removeDosen() {
  const supervisor = deletionTarget.value
  if (!supervisor || deleting.value) return

  deleting.value = true
  editError.value = ''
  try {
    await deleteSupervisor(supervisor.id)
    await load()
  } catch (e) {
    editError.value = formatSupabaseError(e)
  } finally {
    deleting.value = false
    deletionTarget.value = null
  }
}

async function saveAssignment(p: ProposalWithStudent) {
  if (!auth.userId) return
  ensureDraft(p)
  const d = draft[p.id]
  const s1 = d.s1
  const s2 = d.s2
  assignError.value = ''
  assignOk.value = ''

  if (!s1) {
    assignError.value = 'Pembimbing I wajib dipilih.'
    return
  }
  if (s2 && s1 === s2) {
    assignError.value = 'Pembimbing I dan II tidak boleh orang yang sama.'
    return
  }

  assignBusy.value[p.id] = true
  try {
    await assignProposalSupervisors({
      id: p.id,
      supervisor1Id: s1,
      supervisor2Id: s2,
      actorId: auth.userId,
    })
    try {
      await sendPushNotification({
        userId: p.student_id,
        title: 'Pembimbing Ditetapkan',
        body: s2
          ? 'Admin telah menetapkan Pembimbing I & II untuk judul Anda.'
          : 'Admin telah menetapkan Pembimbing I. Pembimbing II menyusul.',
      })
    } catch {
      // Best-effort
    }
    assignOk.value = `Penugasan untuk ${p.student?.full_name || 'mahasiswa'} disimpan.`
    await load()
  } catch (e) {
    assignError.value = formatSupabaseError(e)
  } finally {
    assignBusy.value[p.id] = false
  }
}

onMounted(() => {
  void listAcademicPeriods()
    .then((rows) => {
      periods.value = rows
    })
    .catch(() => {})
  void load()
})

watch(assignPeriodFilter, () => {
  void loadAssignments().catch((e) => {
    assignError.value = formatSupabaseError(e)
  })
})
</script>

<template>
  <div class="space-y-6">
    <header class="space-y-3">
      <p class="text-body-sm text-on-surface-variant">
        Kelola data dosen pembimbing atau tetapkan Pembimbing I &amp; II setelah judul disetujui.
        Badge beban membantu pembagian merata (tanpa kuota keras).
      </p>

      <div
        class="inline-flex rounded-xl border border-outline-variant bg-surface-container-low p-1"
        role="group"
        aria-label="Bagian dosen"
      >
        <button
          type="button"
          :aria-pressed="panel === 'penugasan'"
          class="min-h-11 rounded-lg px-4 py-2 text-label-sm transition-colors"
          :class="
            panel === 'penugasan'
              ? 'bg-surface font-semibold text-primary shadow-sm'
              : 'text-on-surface-variant hover:text-on-surface'
          "
          @click="panel = 'penugasan'"
        >
          Penugasan
        </button>
        <button
          type="button"
          :aria-pressed="panel === 'kelola'"
          class="min-h-11 rounded-lg px-4 py-2 text-label-sm transition-colors"
          :class="
            panel === 'kelola'
              ? 'bg-surface font-semibold text-primary shadow-sm'
              : 'text-on-surface-variant hover:text-on-surface'
          "
          @click="panel = 'kelola'"
        >
          Kelola Dosen
        </button>
      </div>
    </header>

    <!-- Penugasan -->
    <section
      v-if="panel === 'penugasan'"
      class="panel-enter space-y-3"
    >
      <div class="flex flex-wrap items-center gap-2">
        <UserCog
          class="h-5 w-5 text-secondary"
          :stroke-width="2"
        />
        <h3 class="text-body-md font-semibold text-primary">
          Penugasan pembimbing
        </h3>
      </div>

      <div class="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="f in [
              { id: 'pending' as const, label: `Belum lengkap (${pendingCount})` },
              { id: 'done' as const, label: `Sudah lengkap (${doneCount})` },
              { id: 'all' as const, label: `Semua (${assignments.length})` },
            ]"
            :key="f.id"
            type="button"
            class="min-h-11 rounded-full px-3 py-1.5 text-label-sm font-semibold transition-colors"
            :class="
              assignFilter === f.id
                ? 'bg-secondary text-on-secondary'
                : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
            "
            :aria-pressed="assignFilter === f.id"
            @click="assignFilter = f.id"
          >
            {{ f.label }}
          </button>
        </div>
        <div class="flex w-full flex-col gap-3 sm:flex-row sm:items-end lg:w-auto">
          <AppSelect
            v-model="assignPeriodFilter"
            label="Gelombang"
            :options="assignPeriodOptions"
            size="sm"
            class="w-full sm:w-52"
          />
          <div class="relative w-full sm:min-w-[14rem] lg:max-w-sm">
            <Search
              class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-outline"
              :stroke-width="1.75"
            />
            <input
              v-model="assignQuery"
              type="search"
              placeholder="Cari nama, NIM, judul, atau dosen…"
              :class="searchClass"
            >
          </div>
        </div>
      </div>

      <p
        v-if="assignError"
        class="rounded-xl bg-error-container px-4 py-3 text-body-sm text-on-error-container"
        role="alert"
      >
        {{ assignError }}
      </p>
      <p
        v-if="assignOk"
        class="rounded-xl bg-secondary-container/50 px-4 py-3 text-body-sm text-on-secondary-container"
        role="status"
      >
        {{ assignOk }}
      </p>

      <div
        v-if="loading"
        class="space-y-2"
      >
        <div
          v-for="i in 3"
          :key="i"
          class="h-16 animate-pulse rounded-xl border border-secondary/20 bg-surface"
        />
      </div>

      <div
        v-else-if="filteredAssignments.length"
        class="hidden overflow-hidden rounded-xl border border-secondary/25 bg-surface lg:block"
      >
        <div class="scrollbar-hide overflow-x-auto">
          <table class="w-full min-w-[720px] text-left text-body-sm">
            <thead class="bg-surface-container-low text-label-sm text-on-surface-variant">
              <tr>
                <th class="px-3 py-3">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 font-medium hover:text-primary"
                    @click="toggleAssignSort('student')"
                  >
                    Mahasiswa
                    <component
                      :is="sortIcon(assignSort.key === 'student', assignSort.dir)"
                      class="h-3.5 w-3.5"
                      :stroke-width="2"
                    />
                  </button>
                </th>
                <th class="px-3 py-3">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 font-medium hover:text-primary"
                    @click="toggleAssignSort('nim')"
                  >
                    NIM
                    <component
                      :is="sortIcon(assignSort.key === 'nim', assignSort.dir)"
                      class="h-3.5 w-3.5"
                      :stroke-width="2"
                    />
                  </button>
                </th>
                <th class="px-3 py-3">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 font-medium hover:text-primary"
                    @click="toggleAssignSort('title')"
                  >
                    Judul
                    <component
                      :is="sortIcon(assignSort.key === 'title', assignSort.dir)"
                      class="h-3.5 w-3.5"
                      :stroke-width="2"
                    />
                  </button>
                </th>
                <th class="px-3 py-3">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 font-medium hover:text-primary"
                    @click="toggleAssignSort('status')"
                  >
                    Status
                    <component
                      :is="sortIcon(assignSort.key === 'status', assignSort.dir)"
                      class="h-3.5 w-3.5"
                      :stroke-width="2"
                    />
                  </button>
                </th>
                <th class="px-3 py-3 font-medium">
                  Pembimbing I
                </th>
                <th class="px-3 py-3 font-medium">
                  Pembimbing II
                </th>
                <th class="px-3 py-3 font-medium text-right">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-outline-variant/40">
              <tr
                v-for="p in filteredAssignments"
                :key="p.id"
                class="align-top"
              >
                <td class="px-3 py-3 font-semibold text-primary">
                  {{ p.student?.full_name || '—' }}
                </td>
                <td class="px-3 py-3 text-on-surface-variant">
                  {{ p.student?.nim || '—' }}
                </td>
                <td class="max-w-[14rem] px-3 py-3 text-on-surface-variant">
                  <span class="line-clamp-2">{{ p.proposed_title }}</span>
                  <button
                    type="button"
                    :class="similarityButtonClass"
                    @click="similarityTarget = p"
                  >
                    Lihat kemiripan
                  </button>
                </td>
                <td class="px-3 py-3">
                  <span
                    class="rounded-full px-2 py-0.5 text-caption font-semibold"
                    :class="
                      isPending(p)
                        ? 'bg-tertiary-fixed-dim/30 text-on-tertiary-fixed-variant'
                        : 'bg-secondary-container text-on-secondary-container'
                    "
                  >
                    {{ isPending(p) ? 'Belum lengkap' : 'Lengkap' }}
                  </span>
                </td>
                <td
                  v-if="draft[p.id]"
                  class="px-3 py-3"
                >
                  <AppSelect
                    v-model="draft[p.id].s1"
                    :options="supervisorSelectOptions(p)"
                    size="sm"
                    @open="ensureDraft(p)"
                  />
                </td>
                <td
                  v-if="draft[p.id]"
                  class="px-3 py-3"
                >
                  <AppSelect
                    v-model="draft[p.id].s2"
                    :options="supervisorSelectOptionsS2(p)"
                    size="sm"
                    @open="ensureDraft(p)"
                  />
                </td>
                <td class="px-3 py-3 text-right">
                  <AppButton
                    size="sm"
                    variant="tonal"
                    :loading="Boolean(assignBusy[p.id])"
                    @click="saveAssignment(p)"
                  >
                    Simpan
                  </AppButton>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <ul
        v-if="!loading && filteredAssignments.length"
        class="space-y-3 lg:hidden"
      >
        <li
          v-for="p in filteredAssignments"
          :key="p.id"
          class="space-y-3 rounded-2xl border border-secondary/20 bg-surface p-4"
        >
          <template v-if="draft[p.id]">
            <div>
              <p class="font-semibold text-primary">
                {{ p.student?.full_name || 'Mahasiswa' }}
              </p>
              <p class="text-caption text-on-surface-variant">
                {{ p.student?.nim || 'Tanpa NIM' }}
              </p>
              <p class="mt-1 line-clamp-2 text-body-sm text-on-surface-variant">
                {{ p.proposed_title }}
              </p>
              <button
                type="button"
                :class="similarityButtonClass"
                @click="similarityTarget = p"
              >
                Lihat kemiripan
              </button>
            </div>
            <div class="grid grid-cols-1 gap-2">
              <AppSelect
                v-model="draft[p.id].s1"
                label="Pembimbing I *"
                :options="supervisorSelectOptions(p)"
                @open="ensureDraft(p)"
              />
              <AppSelect
                v-model="draft[p.id].s2"
                label="Pembimbing II"
                :options="supervisorSelectOptionsS2(p)"
                @open="ensureDraft(p)"
              />
            </div>
            <AppButton
              size="sm"
              variant="tonal"
              block
              :loading="Boolean(assignBusy[p.id])"
              @click="saveAssignment(p)"
            >
              Simpan penugasan
            </AppButton>
          </template>
        </li>
      </ul>

      <p
        v-else-if="!loading"
        class="py-8 text-center text-body-sm text-on-surface-variant"
      >
        Tidak ada data penugasan yang cocok.
      </p>
    </section>

    <!-- Kelola Dosen -->
    <section
      v-else
      class="panel-enter space-y-3"
    >
      <div class="flex flex-wrap items-center gap-2">
        <Users
          class="h-5 w-5 text-secondary"
          :stroke-width="2"
        />
        <h3 class="text-body-md font-semibold text-primary">
          Kelola dosen
        </h3>
      </div>

      <div class="space-y-2.5 rounded-2xl border border-secondary/20 bg-surface p-4">
        <p class="text-label-sm font-semibold text-primary">
          Tambah dosen
        </p>
        <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <input
            v-model="name"
            type="text"
            placeholder="Nama lengkap *"
            :class="inputClass"
          >
          <input
            v-model="nidn"
            type="text"
            placeholder="NIDN"
            :class="inputClass"
          >
          <input
            v-model="nuptk"
            type="text"
            placeholder="NUPTK"
            :class="inputClass"
          >
          <input
            v-model="bidang"
            type="text"
            placeholder="Bidang * (mis. Machine Learning)"
            :class="inputClass"
          >
        </div>
        <p class="text-caption text-on-surface-variant">
          Isi minimal NIDN atau NUPTK. Bidang wajib diisi.
        </p>
        <p
          v-if="formError"
          class="rounded-xl bg-error-container px-4 py-2 text-body-sm text-on-error-container"
          role="alert"
        >
          {{ formError }}
        </p>
        <div class="flex justify-end">
          <AppButton
            variant="ghost"
            :loading="busy"
            :disabled="!canAddDosen"
            @click="add"
          >
            <Plus
              class="h-4 w-4"
              :stroke-width="2"
            /> Tambah
          </AppButton>
        </div>
      </div>

      <p
        v-if="editError"
        class="rounded-xl bg-error-container px-4 py-3 text-body-sm text-on-error-container"
        role="alert"
      >
        {{ editError }}
      </p>

      <div class="relative w-full sm:max-w-sm">
        <Search
          class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-outline"
          :stroke-width="1.75"
        />
        <input
          v-model="dosenQuery"
          type="search"
          placeholder="Cari nama, NIDN, NUPTK, atau bidang…"
          :class="searchClass"
        >
      </div>

      <div
        v-if="!loading && filteredDosen.length"
        class="hidden overflow-hidden rounded-xl border border-secondary/25 bg-surface lg:block"
      >
        <div class="scrollbar-hide overflow-x-auto">
          <table class="w-full min-w-[900px] text-left text-body-sm">
            <thead class="bg-surface-container-low text-label-sm text-on-surface-variant">
              <tr>
                <th class="px-4 py-3 align-middle font-medium min-w-[150px]">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 hover:text-primary"
                    @click="toggleDosenSort('name')"
                  >
                    Nama
                    <component
                      :is="sortIcon(dosenSort.key === 'name', dosenSort.dir)"
                      class="h-3.5 w-3.5"
                      :stroke-width="2"
                    />
                  </button>
                </th>
                <th class="px-3 py-3 align-middle font-medium min-w-[110px]">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 hover:text-primary"
                    @click="toggleDosenSort('nidn')"
                  >
                    NIDN
                    <component
                      :is="sortIcon(dosenSort.key === 'nidn', dosenSort.dir)"
                      class="h-3.5 w-3.5"
                      :stroke-width="2"
                    />
                  </button>
                </th>
                <th class="px-3 py-3 align-middle font-medium min-w-[110px]">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 hover:text-primary"
                    @click="toggleDosenSort('nuptk')"
                  >
                    NUPTK
                    <component
                      :is="sortIcon(dosenSort.key === 'nuptk', dosenSort.dir)"
                      class="h-3.5 w-3.5"
                      :stroke-width="2"
                    />
                  </button>
                </th>
                <th class="px-3 py-3 align-middle font-medium min-w-[140px]">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 hover:text-primary"
                    @click="toggleDosenSort('bidang')"
                  >
                    Bidang
                    <component
                      :is="sortIcon(dosenSort.key === 'bidang', dosenSort.dir)"
                      class="h-3.5 w-3.5"
                      :stroke-width="2"
                    />
                  </button>
                </th>
                <th class="px-2 py-3 align-middle font-medium text-center whitespace-nowrap min-w-[75px]">
                  <button
                    type="button"
                    class="inline-flex items-center justify-center gap-1 hover:text-primary"
                    @click="toggleDosenSort('as1')"
                  >
                    Pemb. I
                    <component
                      :is="sortIcon(dosenSort.key === 'as1', dosenSort.dir)"
                      class="h-3.5 w-3.5"
                      :stroke-width="2"
                    />
                  </button>
                </th>
                <th class="px-2 py-3 align-middle font-medium text-center whitespace-nowrap min-w-[75px]">
                  <button
                    type="button"
                    class="inline-flex items-center justify-center gap-1 hover:text-primary"
                    @click="toggleDosenSort('as2')"
                  >
                    Pemb. II
                    <component
                      :is="sortIcon(dosenSort.key === 'as2', dosenSort.dir)"
                      class="h-3.5 w-3.5"
                      :stroke-width="2"
                    />
                  </button>
                </th>
                <th class="px-3 py-3 align-middle font-medium text-center min-w-[90px]">
                  <button
                    type="button"
                    class="inline-flex items-center justify-center gap-1 hover:text-primary"
                    @click="toggleDosenSort('total')"
                  >
                    Total
                    <component
                      :is="sortIcon(dosenSort.key === 'total', dosenSort.dir)"
                      class="h-3.5 w-3.5"
                      :stroke-width="2"
                    />
                  </button>
                </th>
                <th class="px-4 py-3 align-middle text-right font-medium min-w-[210px]">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-outline-variant/40">
              <template
                v-for="s in filteredDosen"
                :key="s.id"
              >
                <tr
                  v-if="editingId === s.id"
                  class="bg-secondary-container/20"
                >
                  <td class="px-4 py-2 align-middle">
                    <input
                      v-model="editForm.name"
                      type="text"
                      placeholder="Nama"
                      :class="editInputClass"
                    >
                  </td>
                  <td class="px-3 py-2 align-middle">
                    <input
                      v-model="editForm.nidn"
                      type="text"
                      placeholder="NIDN"
                      :class="editInputClass"
                    >
                  </td>
                  <td class="px-3 py-2 align-middle">
                    <input
                      v-model="editForm.nuptk"
                      type="text"
                      placeholder="NUPTK"
                      :class="editInputClass"
                    >
                  </td>
                  <td class="px-3 py-2 align-middle">
                    <input
                      v-model="editForm.bidang"
                      type="text"
                      placeholder="Bidang"
                      :class="editInputClass"
                    >
                  </td>
                  <td class="px-2 py-2 align-middle text-center font-medium text-on-surface-variant">
                    {{ s.as_pembimbing_1 }}
                  </td>
                  <td class="px-2 py-2 align-middle text-center font-medium text-on-surface-variant">
                    {{ s.as_pembimbing_2 }}
                  </td>
                  <td class="px-3 py-2 align-middle text-center font-medium text-on-surface-variant">
                    {{ s.total }} mhs
                  </td>
                  <td class="px-4 py-2 align-middle">
                    <div class="flex items-center justify-end gap-1.5">
                      <AppButton
                        size="sm"
                        variant="ghost"
                        @click="cancelEdit"
                      >
                        Batal
                      </AppButton>
                      <AppButton
                        size="sm"
                        variant="tonal"
                        :loading="editBusy"
                        :disabled="!canSaveEdit"
                        @click="saveEdit"
                      >
                        Simpan
                      </AppButton>
                    </div>
                  </td>
                </tr>
                <tr
                  v-else
                  class="hover:bg-surface-container-lowest/50 transition-colors"
                >
                  <td class="px-4 py-3 align-middle font-semibold text-primary">
                    {{ s.full_name }}
                  </td>
                  <td class="px-3 py-3 align-middle text-on-surface-variant whitespace-nowrap">
                    {{ s.nidn || '—' }}
                  </td>
                  <td class="px-3 py-3 align-middle text-on-surface-variant whitespace-nowrap">
                    {{ s.nuptk || '—' }}
                  </td>
                  <td class="px-3 py-3 align-middle text-on-surface-variant">
                    {{ s.bidang }}
                  </td>
                  <td class="px-2 py-3 align-middle text-center text-on-surface-variant">
                    {{ s.as_pembimbing_1 }}
                  </td>
                  <td class="px-2 py-3 align-middle text-center text-on-surface-variant">
                    {{ s.as_pembimbing_2 }}
                  </td>
                  <td class="px-3 py-3 align-middle text-center">
                    <span
                      class="inline-block rounded-full bg-surface-container-low px-2.5 py-0.5 text-label-sm font-semibold text-primary"
                    >
                      {{ s.total }} mhs
                    </span>
                  </td>
                  <td class="px-4 py-3 align-middle">
                    <div class="flex items-center justify-end gap-1.5">
                      <AppButton
                        size="sm"
                        variant="ghost"
                        @click="startEdit(s)"
                      >
                        <Pencil
                          class="h-4 w-4"
                          :stroke-width="2"
                        />
                        Edit
                      </AppButton>
                      <AppButton
                        size="sm"
                        :variant="s.is_active ? 'danger' : 'tonal'"
                        @click="toggle(s)"
                      >
                        <component
                          :is="s.is_active ? UserX : UserCheck"
                          class="h-4 w-4"
                          :stroke-width="2"
                        />
                        {{ s.is_active ? 'Nonaktifkan' : 'Aktifkan' }}
                      </AppButton>
                      <AppButton
                        size="sm"
                        variant="ghost"
                        class="text-error hover:bg-error-container hover:text-on-error-container"
                        @click="deletionTarget = s"
                      >
                        <Trash2
                          class="h-4 w-4"
                          :stroke-width="2"
                        />
                        Hapus
                      </AppButton>
                    </div>
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
      </div>

      <ul
        v-if="!loading && filteredDosen.length"
        class="space-y-2 lg:hidden"
      >
        <li
          v-for="s in filteredDosen"
          :key="s.id"
          class="space-y-3 rounded-xl border border-secondary/20 bg-surface px-4 py-3"
        >
          <template v-if="editingId === s.id">
            <input
              v-model="editForm.name"
              type="text"
              placeholder="Nama"
              :class="inputClass"
            >
            <input
              v-model="editForm.nidn"
              type="text"
              placeholder="NIDN"
              :class="inputClass"
            >
            <input
              v-model="editForm.nuptk"
              type="text"
              placeholder="NUPTK"
              :class="inputClass"
            >
            <input
              v-model="editForm.bidang"
              type="text"
              placeholder="Bidang"
              :class="inputClass"
            >
            <div class="flex gap-2">
              <AppButton
                size="sm"
                variant="ghost"
                block
                @click="cancelEdit"
              >
                Batal
              </AppButton>
              <AppButton
                size="sm"
                variant="tonal"
                block
                :loading="editBusy"
                :disabled="!canSaveEdit"
                @click="saveEdit"
              >
                Simpan
              </AppButton>
            </div>
          </template>
          <template v-else>
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <p class="truncate font-medium text-on-surface">
                  {{ s.full_name }}
                </p>
                <p class="text-caption text-on-surface-variant">
                  {{ s.bidang }}
                  <span v-if="s.nidn"> · NIDN {{ s.nidn }}</span>
                  <span v-if="s.nuptk"> · NUPTK {{ s.nuptk }}</span>
                </p>
                <p class="text-caption text-on-surface-variant">
                  I: {{ s.as_pembimbing_1 }} · II: {{ s.as_pembimbing_2 }} · Total {{ s.total }}
                </p>
              </div>
              <div class="flex shrink-0 flex-col gap-1">
                <AppButton
                  size="sm"
                  variant="ghost"
                  @click="startEdit(s)"
                >
                  Edit
                </AppButton>
                <AppButton
                  size="sm"
                  :variant="s.is_active ? 'danger' : 'tonal'"
                  @click="toggle(s)"
                >
                  {{ s.is_active ? 'Nonaktif' : 'Aktif' }}
                </AppButton>
                <AppButton
                  size="sm"
                  variant="ghost"
                  class="text-error hover:bg-error-container hover:text-on-error-container"
                  @click="deletionTarget = s"
                >
                  Hapus
                </AppButton>
              </div>
            </div>
          </template>
        </li>
      </ul>

      <p
        v-else-if="!loading"
        class="py-6 text-center text-body-sm text-on-surface-variant"
      >
        Belum ada dosen terdaftar / cocok dengan pencarian.
      </p>
    </section>
    <AppDialog
      :open="Boolean(similarityTarget)"
      panel-class="max-w-xl p-5"
      @close="similarityTarget = null"
    >
      <DialogTitle class="text-headline-md text-primary">
        Kemiripan judul
      </DialogTitle>
      <template v-if="similarityTarget">
        <p class="mb-4 mt-1 wrap-anywhere text-body-md font-medium text-on-surface">
          {{ similarityTarget.proposed_title }}
        </p>
        <TitleSimilarityResults :proposal-id="similarityTarget.id" />
      </template>
      <div class="mt-5 flex justify-end">
        <AppButton variant="ghost" @click="similarityTarget = null">
          Tutup
        </AppButton>
      </div>
    </AppDialog>
    <ConfirmModal
      :open="Boolean(deletionTarget)"
      :loading="deleting"
      title="Hapus dosen"
      confirm-label="Hapus dosen"
      variant="danger"
      @cancel="deletionTarget = null"
      @confirm="removeDosen"
    >
      Data <strong>{{ deletionTarget?.full_name }}</strong> akan dihapus secara permanen.
      <span v-if="deletionTarget?.total" class="mt-2 block">
        Penugasan dosen sebagai pembimbing untuk {{ deletionTarget.total }} pengajuan juga akan dihapus.
      </span>
    </ConfirmModal>
  </div>
</template>
