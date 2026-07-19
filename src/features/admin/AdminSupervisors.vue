<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import {
  Plus,
  UserCheck,
  UserX,
  UserCog,
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import {
  addSupervisor,
  listSupervisorsWithLoad,
  setSupervisorActive,
  type SupervisorWithLoad,
} from '@/lib/supabase/supervisors'
import {
  assignProposalSupervisors,
  listApprovedForAssignment,
  type ProposalWithStudent,
} from '@/lib/supabase/proposals'
import { sendPushNotification } from '@/lib/supabase/notify'
import { useAuthStore } from '@/stores/auth'

type AssignFilter = 'all' | 'pending' | 'done'
type AssignSortKey = 'student' | 'nim' | 'title' | 'status' | 'approved_at'
type DosenSortKey = 'name' | 'nidn' | 'as1' | 'as2' | 'total' | 'active'

const auth = useAuthStore()

const items = ref<SupervisorWithLoad[]>([])
const assignments = ref<ProposalWithStudent[]>([])
const loading = ref(true)
const name = ref('')
const nidn = ref('')
const busy = ref(false)
const assignBusy = ref<Record<string, boolean>>({})
const assignError = ref('')
const assignOk = ref('')

const dosenQuery = ref('')
const assignQuery = ref('')
const assignFilter = ref<AssignFilter>('pending')
const dosenSort = ref<{ key: DosenSortKey; dir: 'asc' | 'desc' }>({ key: 'total', dir: 'asc' })
const assignSort = ref<{ key: AssignSortKey; dir: 'asc' | 'desc' }>({
  key: 'approved_at',
  dir: 'desc',
})

const draft = reactive<Record<string, { s1: string | null; s2: string | null }>>({})

const inputClass =
  'h-11 w-full rounded-xl border border-secondary bg-surface px-3 text-body-sm text-on-surface placeholder:text-outline-variant focus:border-secondary focus:ring-2 focus:ring-secondary'

const selectClass =
  'h-10 w-full rounded-xl border border-secondary bg-surface px-3 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary'

const searchClass =
  'h-10 w-full rounded-xl border border-outline-variant bg-surface pl-10 pr-3 text-body-sm focus:border-secondary focus:ring-2 focus:ring-secondary'

const activeWithLoad = computed(() => items.value.filter((s) => s.is_active))

const nameById = computed(() => {
  const map = new Map<string, string>()
  for (const s of items.value) map.set(s.id, s.full_name)
  return map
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

function optionLabel(s: SupervisorWithLoad): string {
  return `${s.full_name} (${s.total} mhs)`
}

function isPending(p: ProposalWithStudent): boolean {
  return !p.supervisor_1_id || !p.supervisor_2_id
}

function toggleDosenSort(key: DosenSortKey) {
  if (dosenSort.value.key === key) {
    dosenSort.value = { key, dir: dosenSort.value.dir === 'asc' ? 'desc' : 'asc' }
  } else {
    dosenSort.value = { key, dir: key === 'name' || key === 'nidn' ? 'asc' : 'asc' }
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
        (s.nidn || '').toLowerCase().includes(q),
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

async function load() {
  loading.value = true
  assignError.value = ''
  try {
    const [supervisors, proposals] = await Promise.all([
      listSupervisorsWithLoad(),
      listApprovedForAssignment(),
    ])
    items.value = supervisors
    assignments.value = proposals
    for (const p of proposals) ensureDraft(p)
  } finally {
    loading.value = false
  }
}

async function add() {
  if (!name.value.trim()) return
  busy.value = true
  try {
    await addSupervisor({ full_name: name.value.trim(), nidn: nidn.value.trim() || null })
    name.value = ''
    nidn.value = ''
    await load()
  } finally {
    busy.value = false
  }
}

async function toggle(s: SupervisorWithLoad) {
  await setSupervisorActive(s.id, !s.is_active)
  await load()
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
    assignError.value = e instanceof Error ? e.message : 'Gagal menyimpan penugasan.'
  } finally {
    assignBusy.value[p.id] = false
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-8">
    <p class="text-body-sm text-on-surface-variant">
      Kelola dosen dan tetapkan Pembimbing I &amp; II setelah judul disetujui. Badge beban membantu
      pembagian merata (tanpa kuota keras).
    </p>

    <!-- Assignment first (primary admin task) -->
    <section class="space-y-3">
      <div class="flex flex-wrap items-center gap-2">
        <UserCog class="h-5 w-5 text-secondary" :stroke-width="2" />
        <h3 class="text-body-md font-semibold text-primary">Penugasan pembimbing</h3>
      </div>

      <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="f in [
              { id: 'pending' as const, label: `Belum lengkap (${pendingCount})` },
              { id: 'done' as const, label: `Sudah lengkap (${doneCount})` },
              { id: 'all' as const, label: `Semua (${assignments.length})` },
            ]"
            :key="f.id"
            type="button"
            class="rounded-full px-3 py-1.5 text-label-sm font-semibold transition-colors"
            :class="
              assignFilter === f.id
                ? 'bg-secondary text-on-secondary'
                : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
            "
            @click="assignFilter = f.id"
          >
            {{ f.label }}
          </button>
        </div>
        <div class="relative w-full lg:max-w-sm">
          <Search
            class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-outline"
            :stroke-width="1.75"
          />
          <input
            v-model="assignQuery"
            type="search"
            placeholder="Cari nama, NIM, judul, atau dosen…"
            :class="searchClass"
          />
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

      <div v-if="loading" class="space-y-2">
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
                <th class="px-3 py-3 font-medium">Pembimbing I</th>
                <th class="px-3 py-3 font-medium">Pembimbing II</th>
                <th class="px-3 py-3 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-outline-variant/40">
              <tr v-for="p in filteredAssignments" :key="p.id" class="align-top">
                <td class="px-3 py-3 font-semibold text-primary">
                  {{ p.student?.full_name || '—' }}
                </td>
                <td class="px-3 py-3 text-on-surface-variant">{{ p.student?.nim || '—' }}</td>
                <td class="max-w-[14rem] px-3 py-3 text-on-surface-variant">
                  <span class="line-clamp-2">{{ p.proposed_title }}</span>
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
                <td class="px-3 py-3" v-if="draft[p.id]">
                  <select v-model="draft[p.id].s1" :class="selectClass" @focus="ensureDraft(p)">
                    <option :value="null">— pilih —</option>
                    <option v-for="s in optionsFor(p)" :key="s.id" :value="s.id">
                      {{ optionLabel(s) }}
                    </option>
                  </select>
                </td>
                <td class="px-3 py-3" v-if="draft[p.id]">
                  <select v-model="draft[p.id].s2" :class="selectClass" @focus="ensureDraft(p)">
                    <option :value="null">— belum —</option>
                    <option v-for="s in optionsFor(p)" :key="s.id" :value="s.id">
                      {{ optionLabel(s) }}
                    </option>
                  </select>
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

      <!-- Mobile assignment cards -->
      <ul v-if="!loading && filteredAssignments.length" class="space-y-3 lg:hidden">
        <li
          v-for="p in filteredAssignments"
          :key="p.id"
          class="space-y-3 rounded-2xl border border-secondary/20 bg-surface p-4"
        >
          <template v-if="draft[p.id]">
            <div>
              <p class="font-semibold text-primary">{{ p.student?.full_name || 'Mahasiswa' }}</p>
              <p class="text-caption text-on-surface-variant">
                {{ p.student?.nim || 'Tanpa NIM' }}
              </p>
              <p class="mt-1 line-clamp-2 text-body-sm text-on-surface-variant">
                {{ p.proposed_title }}
              </p>
            </div>
            <div class="grid grid-cols-1 gap-2">
              <div class="space-y-1">
                <label class="text-label-sm text-primary">Pembimbing I *</label>
                <select v-model="draft[p.id].s1" :class="selectClass">
                  <option :value="null">— pilih —</option>
                  <option v-for="s in optionsFor(p)" :key="s.id" :value="s.id">
                    {{ optionLabel(s) }}
                  </option>
                </select>
              </div>
              <div class="space-y-1">
                <label class="text-label-sm text-primary">Pembimbing II</label>
                <select v-model="draft[p.id].s2" :class="selectClass">
                  <option :value="null">— belum —</option>
                  <option v-for="s in optionsFor(p)" :key="s.id" :value="s.id">
                    {{ optionLabel(s) }}
                  </option>
                </select>
              </div>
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

    <!-- Dosen directory -->
    <section class="space-y-3">
      <h3 class="text-body-md font-semibold text-primary">Daftar &amp; beban dosen</h3>

      <div class="space-y-2.5 rounded-2xl border border-secondary/20 bg-surface p-4">
        <p class="text-label-sm font-semibold text-primary">Tambah dosen</p>
        <div class="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <input v-model="name" type="text" placeholder="Nama lengkap" :class="inputClass" />
          <input v-model="nidn" type="text" placeholder="NIDN (opsional)" :class="inputClass" />
          <AppButton
            variant="ghost"
            class="sm:self-stretch"
            :loading="busy"
            :disabled="!name.trim()"
            @click="add"
          >
            <Plus class="h-4 w-4" :stroke-width="2" /> Tambah
          </AppButton>
        </div>
      </div>

      <div class="relative w-full sm:max-w-sm">
        <Search
          class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-outline"
          :stroke-width="1.75"
        />
        <input
          v-model="dosenQuery"
          type="search"
          placeholder="Cari nama / NIDN dosen…"
          :class="searchClass"
        />
      </div>

      <div
        v-if="!loading && filteredDosen.length"
        class="hidden overflow-hidden rounded-xl border border-secondary/25 bg-surface lg:block"
      >
        <div class="scrollbar-hide overflow-x-auto">
          <table class="w-full text-left text-body-sm">
            <thead class="bg-surface-container-low text-label-sm text-on-surface-variant">
              <tr>
                <th class="px-4 py-3">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 font-medium hover:text-primary"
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
                <th class="px-4 py-3">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 font-medium hover:text-primary"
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
                <th class="px-4 py-3">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 font-medium hover:text-primary"
                    @click="toggleDosenSort('as1')"
                  >
                    sbg I
                    <component
                      :is="sortIcon(dosenSort.key === 'as1', dosenSort.dir)"
                      class="h-3.5 w-3.5"
                      :stroke-width="2"
                    />
                  </button>
                </th>
                <th class="px-4 py-3">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 font-medium hover:text-primary"
                    @click="toggleDosenSort('as2')"
                  >
                    sbg II
                    <component
                      :is="sortIcon(dosenSort.key === 'as2', dosenSort.dir)"
                      class="h-3.5 w-3.5"
                      :stroke-width="2"
                    />
                  </button>
                </th>
                <th class="px-4 py-3">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 font-medium hover:text-primary"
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
                <th class="px-4 py-3 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-outline-variant/40">
              <tr v-for="s in filteredDosen" :key="s.id">
                <td class="px-4 py-3 font-semibold text-primary">{{ s.full_name }}</td>
                <td class="px-4 py-3 text-on-surface-variant">{{ s.nidn || '—' }}</td>
                <td class="px-4 py-3 text-on-surface-variant">{{ s.as_pembimbing_1 }}</td>
                <td class="px-4 py-3 text-on-surface-variant">{{ s.as_pembimbing_2 }}</td>
                <td class="px-4 py-3">
                  <span
                    class="rounded-full bg-surface-container-low px-2.5 py-0.5 text-label-sm font-semibold text-primary"
                  >
                    {{ s.total }} mhs
                  </span>
                </td>
                <td class="px-4 py-3 text-right">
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
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <ul v-if="!loading && filteredDosen.length" class="space-y-2 lg:hidden">
        <li
          v-for="s in filteredDosen"
          :key="s.id"
          class="flex items-center justify-between gap-3 rounded-xl border border-secondary/20 bg-surface px-4 py-3"
        >
          <div class="min-w-0">
            <p class="truncate font-medium text-on-surface">{{ s.full_name }}</p>
            <p class="text-caption text-on-surface-variant">
              <span v-if="s.nidn">NIDN {{ s.nidn }} · </span>
              I: {{ s.as_pembimbing_1 }} · II: {{ s.as_pembimbing_2 }} · Total {{ s.total }}
            </p>
          </div>
          <AppButton size="sm" :variant="s.is_active ? 'danger' : 'tonal'" @click="toggle(s)">
            {{ s.is_active ? 'Nonaktif' : 'Aktif' }}
          </AppButton>
        </li>
      </ul>

      <p
        v-else-if="!loading"
        class="py-6 text-center text-body-sm text-on-surface-variant"
      >
        Belum ada dosen terdaftar / cocok dengan pencarian.
      </p>
    </section>
  </div>
</template>
