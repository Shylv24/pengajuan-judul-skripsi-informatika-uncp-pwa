<script setup lang="ts">
import { computed, onActivated, ref, watch } from 'vue'
import { DialogTitle } from '@headlessui/vue'
import { Search, UserCog, X } from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import AppDialog from '@/components/AppDialog.vue'
import AppDisclosure from '@/components/AppDisclosure.vue'
import AppSelect from '@/components/AppSelect.vue'
import TitleSimilarityResults from '@/components/TitleSimilarityResults.vue'
import { listAcademicPeriods } from '@/lib/supabase/academicPeriods'
import { sendPushNotification } from '@/lib/supabase/notify'
import { assignProposalSupervisors, listApprovedForAssignment, type ProposalWithStudent } from '@/lib/supabase/proposals'
import { listSupervisorsWithLoad, type SupervisorWithLoad } from '@/lib/supabase/supervisors'
import { CONCENTRATION_LABELS, type AcademicPeriod } from '@/lib/supabase/types'
import { useAuthStore } from '@/stores/auth'
import AdminQueuePagination from './AdminQueuePagination.vue'
import { ADMIN_QUEUE_PAGE_SIZE, readAdminQueue } from './adminQueue'

const auth = useAuthStore()

type AssignFilter = 'pending' | 'done' | 'all'
type SortField = 'approved_at' | 'student' | 'nim' | 'title' | 'status'

const sortOptions = [
  { value: 'approved_at:desc', label: 'Terbaru' },
  { value: 'approved_at:asc', label: 'Terlama' },
  { value: 'student:asc', label: 'Nama A–Z' },
  { value: 'student:desc', label: 'Nama Z–A' },
  { value: 'nim:asc', label: 'NIM terkecil' },
  { value: 'nim:desc', label: 'NIM terbesar' },
  { value: 'title:asc', label: 'Judul A–Z' },
  { value: 'title:desc', label: 'Judul Z–A' },
  { value: 'status:desc', label: 'Belum lengkap dulu' },
  { value: 'status:asc', label: 'Lengkap dulu' },
]

const assignments = ref<ProposalWithStudent[]>([])
const supervisors = ref<SupervisorWithLoad[]>([])
const periods = ref<AcademicPeriod[]>([])
const loading = ref(true)
const supervisorsLoading = ref(true)
const loadFailed = ref(false)
const supervisorsFailed = ref(false)
const currentPeriodMissing = ref(false)
const query = ref('')
const filter = ref<AssignFilter>('pending')
const sort = ref('approved_at:desc')
const period = ref('current')
const page = ref(1)
const search = ref<HTMLInputElement | null>(null)
const listStart = ref<HTMLElement | null>(null)
const active = ref<ProposalWithStudent | null>(null)
const supervisor1 = ref<string | null>(null)
const supervisor2 = ref<string | null>(null)
const showSimilarity = ref(false)
const saving = ref(false)
const saveError = ref('')
const savedMessage = ref('')

const supervisorById = computed(() => new Map(supervisors.value.map((item) => [item.id, item])))
const periodById = computed(() => new Map(periods.value.map((item) => [item.id, item.label])))
const periodOptions = computed(() => [
  { value: 'current', label: 'Semester ini' },
  { value: 'all', label: 'Semua periode' },
  ...periods.value.map((item) => ({ value: item.id, label: item.label ?? item.id })),
])

function isPending(proposal: ProposalWithStudent) {
  return !proposal.supervisor_1_id || !proposal.supervisor_2_id
}

function supervisorName(id: string | null) {
  return id ? supervisorById.value.get(id)?.full_name ?? 'Dosen tidak tersedia' : 'Belum ditetapkan'
}

const pendingCount = computed(() => assignments.value.filter(isPending).length)
const filterOptions = computed<{ value: AssignFilter; label: string; count: number }[]>(() => [
  { value: 'pending', label: 'Belum lengkap', count: pendingCount.value },
  { value: 'done', label: 'Lengkap', count: assignments.value.length - pendingCount.value },
  { value: 'all', label: 'Semua', count: assignments.value.length },
])

const sortableValues: Record<SortField, (proposal: ProposalWithStudent) => string> = {
  approved_at: (proposal) => proposal.approved_at ?? '',
  student: (proposal) => proposal.student?.full_name ?? '',
  nim: (proposal) => proposal.student?.nim ?? '',
  title: (proposal) => proposal.proposed_title,
  status: (proposal) => isPending(proposal) ? '1' : '0',
}
const collator = new Intl.Collator('id')

const filteredAssignments = computed(() => {
  const term = query.value.trim().toLowerCase()
  const [field, direction] = sort.value.split(':') as [SortField, string]
  const getValue = sortableValues[field]
  return assignments.value.filter((proposal) => {
    if (filter.value !== 'all' && isPending(proposal) !== (filter.value === 'pending')) return false
    return !term || [
      proposal.student?.full_name,
      proposal.student?.nim,
      proposal.proposed_title,
      supervisorById.value.get(proposal.supervisor_1_id ?? '')?.full_name,
      supervisorById.value.get(proposal.supervisor_2_id ?? '')?.full_name,
    ].some((value) => value?.toLowerCase().includes(term))
  }).sort((a, b) => collator.compare(getValue(a), getValue(b)) * (direction === 'asc' ? 1 : -1))
})

const pageCount = computed(() => Math.max(1, Math.ceil(filteredAssignments.value.length / ADMIN_QUEUE_PAGE_SIZE)))
const visibleAssignments = computed(() => {
  const start = (page.value - 1) * ADMIN_QUEUE_PAGE_SIZE
  return filteredAssignments.value.slice(start, start + ADMIN_QUEUE_PAGE_SIZE)
})

const supervisorOptions = computed(() => supervisors.value
  .filter((item) => item.is_active || item.id === active.value?.supervisor_1_id || item.id === active.value?.supervisor_2_id)
  .map((item) => ({ value: item.id, label: item.full_name, description: `${item.total} mahasiswa` })),
)
const supervisor1Options = computed(() => [{ value: null, label: 'Pilih Pembimbing I' }, ...supervisorOptions.value])
const supervisor2Options = computed(() => [{ value: null, label: 'Belum ditetapkan' }, ...supervisorOptions.value])
const selectedSupervisors = computed(() => [
  { id: supervisor1.value, role: 'Pembimbing I' },
  { id: supervisor2.value, role: 'Pembimbing II' },
].flatMap(({ id, role }) => {
  const supervisor = id ? supervisorById.value.get(id) : undefined
  return supervisor ? [{ role, supervisor }] : []
}))

watch([query, filter, sort], () => { page.value = 1 })
watch(pageCount, (count) => {
  if (!loading.value) page.value = Math.min(page.value, count)
})

let loadVersion = 0
async function loadAssignments() {
  const version = ++loadVersion
  const selected = period.value
  loading.value = true
  loadFailed.value = false
  currentPeriodMissing.value = false
  try {
    const available = await listAcademicPeriods()
    const id = selected === 'current' ? available.find((item) => item.is_current)?.id : selected
    const rows = id
      ? await readAdminQueue((range) => listApprovedForAssignment({
          ...range,
          allPeriods: selected === 'all',
          periodId: id,
        }))
      : []
    if (version !== loadVersion) return
    periods.value = available
    currentPeriodMissing.value = !id
    assignments.value = rows
  } catch {
    if (version === loadVersion) loadFailed.value = true
  } finally {
    if (version === loadVersion) {
      loading.value = false
      page.value = Math.min(page.value, pageCount.value)
    }
  }
}

let supervisorLoadVersion = 0
async function loadSupervisors() {
  const version = ++supervisorLoadVersion
  supervisorsLoading.value = true
  supervisorsFailed.value = false
  try {
    const items = await listSupervisorsWithLoad()
    if (version === supervisorLoadVersion) supervisors.value = items
  } catch {
    if (version === supervisorLoadVersion) supervisorsFailed.value = true
  } finally {
    if (version === supervisorLoadVersion) supervisorsLoading.value = false
  }
}

function refresh() {
  void loadAssignments()
  void loadSupervisors()
}

onActivated(refresh)
watch(period, () => {
  page.value = 1
  void loadAssignments()
})

function openAssignment(proposal: ProposalWithStudent) {
  supervisor1.value = proposal.supervisor_1_id
  supervisor2.value = proposal.supervisor_2_id
  showSimilarity.value = false
  saveError.value = ''
  savedMessage.value = ''
  active.value = proposal
}

function closeAssignment() {
  if (!saving.value) active.value = null
}

async function saveAssignment() {
  const proposal = active.value
  const actorId = auth.userId
  const first = supervisor1.value
  const second = supervisor2.value
  if (!proposal || !actorId || saving.value) return

  if (!first || first === second) {
    saveError.value = first
      ? 'Pembimbing I dan II tidak boleh orang yang sama.'
      : 'Pembimbing I wajib dipilih.'
    return
  }

  saveError.value = ''
  saving.value = true
  try {
    const result = await assignProposalSupervisors({
      id: proposal.id,
      supervisor1Id: first,
      supervisor2Id: second,
      actorId,
    })
    assignments.value = assignments.value.map((row) => row.id === result.id
      ? { ...row, ...result, student: row.student }
      : row,
    )
    savedMessage.value = `Penugasan ${proposal.student?.full_name || 'mahasiswa'} disimpan.`
    active.value = null
    void loadSupervisors()
    void sendPushNotification({
      userId: proposal.student_id,
      title: 'Pembimbing Ditetapkan',
      body: second
        ? 'Admin telah menetapkan Pembimbing I & II untuk judul Anda.'
        : 'Admin telah menetapkan Pembimbing I. Pembimbing II menyusul.',
    }).catch(() => {
      // Push is best-effort.
    })
  } catch {
    saveError.value = 'Penugasan gagal disimpan. Periksa pilihan dosen, lalu coba lagi.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div>
    <section
      class="panel-enter overflow-clip rounded-2xl border border-outline-variant bg-surface"
      aria-labelledby="assignment-queue-title"
    >
      <div class="space-y-3 p-4 md:p-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <div class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
              <UserCog
                class="size-5"
                aria-hidden="true"
              />
            </div>
            <h2
              id="assignment-queue-title"
              class="text-body-md font-semibold text-primary"
            >
              Penugasan pembimbing
            </h2>
          </div>
          <div
            class="flex flex-wrap gap-1.5"
            role="group"
            aria-label="Status penugasan"
          >
            <button
              v-for="option in filterOptions"
              :key="option.value"
              type="button"
              class="min-h-11 rounded-full px-3 py-2 text-label-sm font-semibold tabular-nums focus-visible:ring-2 focus-visible:ring-primary"
              :class="filter === option.value ? 'bg-secondary text-on-secondary' : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'"
              :aria-pressed="filter === option.value"
              @click="filter = option.value"
            >
              {{ option.label }}
              <span v-if="!loading && !loadFailed">{{ option.count }}</span>
            </button>
          </div>
        </div>

        <div class="grid grid-cols-2 items-end gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(9rem,12rem)_minmax(9rem,12rem)]">
          <label class="relative col-span-2 lg:col-span-1">
            <span class="sr-only">Cari nama, NIM, judul, atau dosen</span>
            <Search
              class="pointer-events-none absolute top-3.5 left-3 size-4 text-on-surface-variant"
              aria-hidden="true"
            />
            <input
              ref="search"
              v-model="query"
              type="search"
              placeholder="Cari NIM, nama, atau judul"
              class="h-11 w-full rounded-xl border border-outline-variant bg-surface-container-low pr-3 pl-9 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary"
            >
          </label>
          <AppSelect
            v-model="period"
            label="Periode"
            :options="periodOptions"
          />
          <AppSelect
            v-model="sort"
            label="Urutkan"
            :options="sortOptions"
          />
        </div>
      </div>

      <p
        v-if="savedMessage"
        role="status"
        class="mx-4 mb-3 rounded-xl bg-secondary-container px-4 py-3 text-body-sm text-on-secondary-container md:mx-5"
      >
        {{ savedMessage }}
      </p>

      <div
        v-if="loading"
        class="space-y-2 border-t border-outline-variant/60 px-4 py-4"
        role="status"
      >
        <span class="sr-only">Memuat penugasan pembimbing</span>
        <div
          v-for="index in 4"
          :key="index"
          class="h-12 rounded-lg bg-surface-container-low motion-safe:animate-pulse"
        />
      </div>

      <div
        v-else-if="loadFailed"
        class="grid justify-items-center gap-3 border-t border-outline-variant/60 px-4 py-8"
      >
        <p
          role="alert"
          class="text-center text-body-sm text-error"
        >
          Daftar penugasan gagal dimuat.
        </p>
        <AppButton
          variant="tonal"
          @click="refresh"
        >
          Coba lagi
        </AppButton>
      </div>

      <template v-else-if="visibleAssignments.length">
        <div
          v-if="supervisorsFailed"
          class="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/60 px-4 py-2"
        >
          <p
            role="alert"
            class="text-body-sm text-error"
          >
            Daftar dosen gagal dimuat.
          </p>
          <AppButton
            variant="tonal"
            size="sm"
            @click="loadSupervisors"
          >
            Muat ulang dosen
          </AppButton>
        </div>

        <div
          aria-hidden="true"
          class="hidden grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)_6.5rem_5rem] gap-3 border-y border-outline-variant/60 bg-surface-container-low px-5 py-3 text-label-sm font-semibold text-on-surface-variant lg:grid"
        >
          <span>Mahasiswa / NIM</span>
          <span>Judul</span>
          <span>Pembimbing</span>
          <span>Status</span>
          <span class="text-right">Aksi</span>
        </div>
        <ul
          ref="listStart"
          tabindex="-1"
          aria-label="Daftar penugasan pembimbing"
          class="scroll-mt-24 divide-y divide-outline-variant/60 border-t border-outline-variant/60 lg:border-t-0"
        >
          <li
            v-for="proposal in visibleAssignments"
            :key="proposal.id"
            class="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1.5 px-4 py-3 text-body-sm hover:bg-surface-container-low/60 lg:min-h-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)_6.5rem_5rem] lg:items-center lg:gap-3 lg:px-5"
          >
            <div class="min-w-0">
              <p class="font-semibold wrap-anywhere text-on-surface">
                {{ proposal.student?.full_name || 'Mahasiswa' }}
              </p>
              <p class="text-caption tabular-nums text-on-surface-variant">
                {{ proposal.student?.nim || 'Tanpa NIM' }}<span v-if="proposal.student?.cohort_year"> · Angkatan {{ proposal.student.cohort_year }}</span>
              </p>
              <p
                v-if="proposal.concentration"
                class="truncate text-caption text-on-surface-variant"
              >
                {{ CONCENTRATION_LABELS[proposal.concentration] }}
              </p>
            </div>
            <p class="col-span-2 line-clamp-2 wrap-anywhere text-on-surface lg:col-span-1">
              {{ proposal.proposed_title }}
            </p>
            <div class="col-start-1 row-start-3 min-w-0 text-caption leading-relaxed text-on-surface-variant lg:col-start-3 lg:row-start-1">
              <p
                class="truncate"
                :title="supervisorName(proposal.supervisor_1_id)"
              >
                <span aria-hidden="true">I.</span><span class="sr-only">Pembimbing I</span>
                {{ supervisorName(proposal.supervisor_1_id) }}
              </p>
              <p
                class="truncate"
                :title="supervisorName(proposal.supervisor_2_id)"
              >
                <span aria-hidden="true">II.</span><span class="sr-only">Pembimbing II</span>
                {{ supervisorName(proposal.supervisor_2_id) }}
              </p>
            </div>
            <div class="col-start-2 row-start-1 justify-self-end text-right lg:col-start-4 lg:justify-self-start lg:text-left">
              <span
                class="inline-block rounded-full px-2 py-1 text-caption font-semibold"
                :class="isPending(proposal) ? 'bg-tertiary-fixed-dim text-on-tertiary-fixed' : 'bg-secondary-container text-on-secondary-container'"
              >
                {{ isPending(proposal) ? 'Belum lengkap' : 'Lengkap' }}
              </span>
              <p
                v-if="period === 'all'"
                class="mt-1 text-caption text-on-surface-variant"
              >
                {{ periodById.get(proposal.academic_period_id ?? '') || 'Periode tidak tercatat' }}
              </p>
            </div>
            <AppButton
              size="sm"
              variant="tonal"
              class="col-start-2 row-start-3 justify-self-end lg:col-start-5 lg:row-start-1"
              :aria-label="'Atur pembimbing ' + (proposal.student?.full_name || 'mahasiswa')"
              :disabled="supervisorsFailed || (supervisorsLoading && !supervisors.length)"
              @click="openAssignment(proposal)"
            >
              Atur
            </AppButton>
          </li>
        </ul>
        <AdminQueuePagination
          v-model:page="page"
          :total="filteredAssignments.length"
          :focus-target="listStart"
        />
      </template>

      <div
        v-else
        class="grid justify-items-center gap-3 border-t border-outline-variant/60 px-4 py-8"
      >
        <p class="text-center text-body-sm text-on-surface-variant">
          {{ currentPeriodMissing ? 'Semester berjalan belum ditetapkan.' : 'Tidak ada penugasan yang cocok.' }}
        </p>
        <AppButton
          v-if="query"
          variant="tonal"
          @click="query = ''; search?.focus()"
        >
          Hapus pencarian
        </AppButton>
        <AppButton
          v-else-if="filter !== 'all' && assignments.length"
          variant="tonal"
          @click="filter = 'all'"
        >
          Lihat semua status
        </AppButton>
        <AppButton
          v-else-if="period !== 'all'"
          variant="tonal"
          @click="period = 'all'"
        >
          Lihat semua periode
        </AppButton>
      </div>
    </section>

    <AppDialog
      :open="Boolean(active)"
      :fallback-focus="search"
      panel-class="max-w-xl"
      @close="closeAssignment"
    >
      <form
        v-if="active"
        class="flex max-h-[calc(100dvh-2rem)] flex-col"
        @submit.prevent="saveAssignment"
      >
        <div class="flex shrink-0 items-start justify-between gap-2 border-b border-outline-variant/60 px-4 py-3 sm:px-5">
          <div class="min-w-0">
            <DialogTitle class="text-headline-md text-primary">
              Atur pembimbing
            </DialogTitle>
            <p class="wrap-anywhere text-body-sm text-on-surface-variant">
              {{ active.student?.full_name || 'Mahasiswa' }}<span v-if="active.student?.nim"> · {{ active.student.nim }}</span><span v-if="active.student?.cohort_year"> · Angkatan {{ active.student.cohort_year }}</span>
            </p>
            <p
              v-if="active.concentration"
              class="text-caption text-on-surface-variant"
            >
              {{ CONCENTRATION_LABELS[active.concentration] }}
            </p>
          </div>
          <AppButton
            variant="tonal"
            class="size-11 shrink-0 p-0!"
            aria-label="Tutup penugasan"
            :disabled="saving"
            @click="closeAssignment"
          >
            <X
              class="size-5"
              aria-hidden="true"
            />
          </AppButton>
        </div>
        <div class="min-h-0 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          <div class="rounded-xl bg-surface-container-low p-3">
            <p class="text-label-sm text-on-surface-variant">
              Judul disetujui
            </p>
            <p class="mt-1 wrap-anywhere text-body-md font-semibold text-on-surface">
              {{ active.proposed_title }}
            </p>
            <button
              type="button"
              class="mt-1 min-h-11 rounded-lg text-body-sm font-semibold text-primary underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-primary"
              :aria-expanded="showSimilarity"
              aria-controls="assignment-title-similarity"
              @click="showSimilarity = !showSimilarity"
            >
              {{ showSimilarity ? 'Sembunyikan kemiripan' : 'Lihat kemiripan' }}
            </button>
            <div
              v-show="showSimilarity"
              id="assignment-title-similarity"
            >
              <TitleSimilarityResults
                v-if="showSimilarity"
                :proposal-id="active.id"
              />
            </div>
          </div>
          <p
            id="assignment-supervisor-load"
            class="text-caption text-on-surface-variant"
          >
            Beban bimbingan semester ini.
          </p>
          <div class="grid grid-cols-1 gap-3">
            <AppSelect
              v-model="supervisor1"
              label="Pembimbing I (wajib)"
              described-by="assignment-supervisor-load"
              :options="supervisor1Options"
              :disabled="saving"
            />
            <AppSelect
              v-model="supervisor2"
              label="Pembimbing II"
              described-by="assignment-supervisor-load"
              :options="supervisor2Options"
              :disabled="saving"
            />
          </div>
          <AppDisclosure
            v-if="selectedSupervisors.length"
            label="Detail dosen terpilih"
            class="rounded-xl border border-outline-variant/60 px-2 text-body-sm text-on-surface"
          >
            <ul class="grid grid-cols-1 gap-3 px-2 pb-3 sm:grid-cols-2">
              <li
                v-for="{ role, supervisor } in selectedSupervisors"
                :key="role"
                class="min-w-0 space-y-1 rounded-lg bg-surface-container-low/50 p-2.5"
              >
                <p class="text-caption text-on-surface-variant">
                  {{ role }}<span v-if="!supervisor.is_active"> · Nonaktif</span>
                </p>
                <p class="font-semibold wrap-anywhere">
                  {{ supervisor.full_name }}
                </p>
                <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1 text-caption text-on-surface-variant">
                  <dt>Keahlian</dt>
                  <dd class="wrap-anywhere">
                    {{ supervisor.bidang || 'Belum tercatat' }}
                  </dd>
                  <template v-if="supervisor.nidn">
                    <dt>NIDN</dt>
                    <dd class="wrap-anywhere tabular-nums">
                      {{ supervisor.nidn }}
                    </dd>
                  </template>
                  <template v-if="supervisor.nuptk">
                    <dt>NUPTK</dt>
                    <dd class="wrap-anywhere tabular-nums">
                      {{ supervisor.nuptk }}
                    </dd>
                  </template>
                </dl>
              </li>
            </ul>
          </AppDisclosure>
        </div>
        <div class="shrink-0 space-y-2 border-t border-outline-variant/60 bg-surface px-4 py-3 sm:px-5">
          <p
            v-if="saveError"
            role="alert"
            class="rounded-lg bg-error-container px-3 py-2 text-body-sm text-on-error-container"
          >
            {{ saveError }}
          </p>
          <div class="flex flex-wrap justify-end gap-2">
            <AppButton
              variant="ghost"
              :disabled="saving"
              @click="closeAssignment"
            >
              Batal
            </AppButton>
            <AppButton
              type="submit"
              :loading="saving"
            >
              Simpan penugasan
            </AppButton>
          </div>
        </div>
      </form>
    </AppDialog>
  </div>
</template>
