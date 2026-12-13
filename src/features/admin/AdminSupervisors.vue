<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import ConfirmModal from '@/components/ConfirmModal.vue'
import {
  Plus,
  UserCheck,
  UserX,
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Pencil,
  Users,
  Trash2,
} from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import AdminSupervisorAssignments from './AdminSupervisorAssignments.vue'
import {
  addSupervisor,
  deleteSupervisor,
  listSupervisorsWithLoad,
  setSupervisorActive,
  updateSupervisor,
  validateSupervisorInput,
  type SupervisorWithLoad,
} from '@/lib/supabase/supervisors'
import { formatSupabaseError } from '@/lib/supabase/errors'

type Panel = 'kelola' | 'penugasan'
type DosenSortKey = 'name' | 'nidn' | 'nuptk' | 'bidang' | 'as1' | 'as2' | 'total' | 'active'

const panel = ref<Panel>('penugasan')
const items = ref<SupervisorWithLoad[]>([])
const loading = ref(false)
const loadFailed = ref(false)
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
const togglingId = ref<string | null>(null)
const dosenQuery = ref('')
const dosenSort = ref<{ key: DosenSortKey; dir: 'asc' | 'desc' }>({ key: 'total', dir: 'asc' })
const inputClass =
  'h-11 w-full rounded-xl border border-secondary bg-surface px-3 text-body-sm text-on-surface placeholder:text-outline-variant focus:border-secondary focus:ring-2 focus:ring-secondary'

const editInputClass =
  'h-9 w-full rounded-lg border border-secondary/50 bg-surface px-2.5 text-body-sm text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary'

const searchClass =
  'h-10 w-full rounded-xl border border-outline-variant bg-surface pl-10 pr-3 text-body-sm focus:border-secondary focus:ring-2 focus:ring-secondary'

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

function toggleDosenSort(key: DosenSortKey) {
  if (dosenSort.value.key === key) {
    dosenSort.value = { key, dir: dosenSort.value.dir === 'asc' ? 'desc' : 'asc' }
  } else {
    dosenSort.value = { key, dir: 'asc' }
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

async function load() {
  loading.value = true
  loadFailed.value = false
  try {
    items.value = await listSupervisorsWithLoad()
  } catch {
    loadFailed.value = true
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
  if (busy.value) return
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
  if (!editingId.value || editBusy.value) return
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
  if (togglingId.value) return
  togglingId.value = s.id
  editError.value = ''
  try {
    await setSupervisorActive(s.id, !s.is_active)
    await load()
  } catch (e) {
    editError.value = formatSupabaseError(e)
  } finally {
    togglingId.value = null
  }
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

watch(panel, (value) => {
  if (value === 'kelola') void load()
})
</script>

<template>
  <div class="space-y-6">
    <header>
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

    <KeepAlive>
      <AdminSupervisorAssignments v-if="panel === 'penugasan'" />
    </KeepAlive>

    <!-- Kelola Dosen -->
    <section
      v-if="panel === 'kelola'"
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
            aria-label="Nama lengkap dosen"
            placeholder="Nama lengkap *"
            :class="inputClass"
          >
          <input
            v-model="nidn"
            type="text"
            aria-label="NIDN dosen"
            placeholder="NIDN"
            :class="inputClass"
          >
          <input
            v-model="nuptk"
            type="text"
            aria-label="NUPTK dosen"
            placeholder="NUPTK"
            :class="inputClass"
          >
          <input
            v-model="bidang"
            type="text"
            aria-label="Bidang keahlian dosen"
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
        v-if="!loading && !loadFailed && filteredDosen.length"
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
        v-if="!loading && !loadFailed && filteredDosen.length"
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

      <div
        v-else-if="loadFailed"
        class="grid justify-items-center gap-3 py-6"
      >
        <p
          role="alert"
          class="text-body-sm text-error"
        >
          Daftar dosen gagal dimuat.
        </p>
        <AppButton
          variant="tonal"
          @click="load"
        >
          Coba lagi
        </AppButton>
      </div>
      <p
        v-else-if="!loading"
        class="py-6 text-center text-body-sm text-on-surface-variant"
      >
        Belum ada dosen terdaftar / cocok dengan pencarian.
      </p>
    </section>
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
      <span
        v-if="deletionTarget?.total"
        class="mt-2 block"
      >
        Penugasan dosen sebagai pembimbing untuk {{ deletionTarget.total }} pengajuan juga akan dihapus.
      </span>
    </ConfirmModal>
  </div>
</template>
