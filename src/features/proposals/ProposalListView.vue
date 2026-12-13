<script setup lang="ts">
import { computed, inject, onActivated, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Calendar, FileText, FileDown } from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import NavSlidingHighlight from '@/components/NavSlidingHighlight.vue'
import StatusChip from '@/components/StatusChip.vue'
import { useAuthStore } from '@/stores/auth'
import { useStudentProposalsStore } from '@/stores/studentProposals'
import { formatSupabaseError } from '@/lib/supabase/errors'
import { STUDENT_FAB_KEY } from '@/composables/studentFabContext'
import { CONCENTRATION_LABELS, type Proposal, type ProposalStatus } from '@/lib/supabase/types'
import { formatDate } from '@/lib/format'

defineOptions({ name: 'ProposalListView' })

const auth = useAuthStore()
const router = useRouter()
const studentProposals = useStudentProposalsStore()

const proposals = ref<Proposal[]>([])
const loading = ref(true)
const loadError = ref('')
const filter = ref<'all' | 'active' | 'history'>('all')

const activeStatuses: ProposalStatus[] = ['draft', 'submitted', 'under_review', 'revision_required']
const historyStatuses: ProposalStatus[] = ['approved', 'rejected', 'completed']

const filters = [
  { key: 'all', label: 'Semua' },
  { key: 'active', label: 'Berjalan' },
  { key: 'history', label: 'Riwayat' },
] as const

const filtered = computed(() => {
  if (filter.value === 'active') {
    return proposals.value.filter((p) => activeStatuses.includes(p.status))
  }
  if (filter.value === 'history') {
    return proposals.value.filter((p) => historyStatuses.includes(p.status))
  }
  return proposals.value
})

const studentFab = inject(STUDENT_FAB_KEY, null)
const canCreate = computed(() => studentFab?.canCreate.value ?? false)
const disabledHint = computed(() => studentFab?.disabledHint.value ?? '')
const proposalsReady = computed(() => studentFab?.proposalsReady.value ?? true)

function applySharedProposals() {
  const shared = studentFab?.proposals.value
  if (shared && proposalsReady.value) {
    proposals.value = shared
    loading.value = false
    loadError.value = ''
    return true
  }
  return false
}

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    if (auth.userId) proposals.value = await studentProposals.load(auth.userId, { force: true })
  } catch (cause) {
    loadError.value = formatSupabaseError(cause)
  } finally {
    loading.value = false
  }
}

function openProposal(p: Proposal) {
  router.push({ name: 'proposal-form', params: { clientId: p.client_id } })
}

watch(
  [() => studentFab?.proposals.value, proposalsReady],
  () => {
    if (studentFab && proposalsReady.value) {
      proposals.value = studentFab.proposals.value
      loading.value = false
      loadError.value = ''
    }
  },
)

onMounted(() => {
  if (!applySharedProposals()) void load()
})

onActivated(() => {
  applySharedProposals()
})
</script>

<template>
  <div class="space-y-4">
    <section
      v-if="proposalsReady && !canCreate && disabledHint"
      class="rounded-xl border border-outline-variant/60 bg-surface-container-low/40 px-3 py-2.5 text-caption text-on-surface-variant lg:hidden"
      role="status"
    >
      {{ disabledHint }}
    </section>

    <NavSlidingHighlight
      :active-key="filter"
      variant="primary"
      rounded="lg"
      class="flex gap-1 rounded-xl border border-outline-variant bg-surface-container-low p-1"
    >
      <button
        v-for="f in filters"
        :key="f.key"
        type="button"
        :data-nav-key="f.key"
        :aria-pressed="filter === f.key"
        class="relative z-10 min-h-11 flex-1 rounded-lg py-2 text-label-sm transition-colors duration-150"
        :class="
          filter === f.key
            ? 'font-semibold text-on-primary'
            : 'text-on-surface-variant hover:text-on-surface'
        "
        @click="filter = f.key"
      >
        {{ f.label }}
      </button>
    </NavSlidingHighlight>

    <div
      v-if="loadError"
      class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline-variant bg-surface p-4"
      role="alert"
    >
      <p class="text-body-sm text-error">
        {{ loadError }}
      </p>
      <AppButton
        variant="ghost"
        size="sm"
        @click="load"
      >
        Coba Lagi
      </AppButton>
    </div>

    <div
      v-if="loading"
      class="space-y-3"
    >
      <div
        v-for="i in 3"
        :key="i"
        class="h-24 animate-pulse rounded-2xl border border-secondary/20 bg-surface"
      />
    </div>

    <div
      v-else-if="filtered.length"
      :key="filter"
      class="panel-enter flex flex-col gap-3"
    >
      <div
        v-for="p in filtered"
        :key="p.id || p.client_id"
        class="overflow-hidden rounded-2xl border border-secondary/25 bg-surface"
      >
        <button
          class="flex w-full flex-col gap-2.5 p-4 text-left transition-colors hover:bg-surface-variant/30 active:scale-[0.99] motion-reduce:transform-none"
          @click="openProposal(p)"
        >
          <div class="flex min-w-0 items-start justify-between gap-3">
            <h4 class="min-w-0 flex-1 line-clamp-2 text-body-md font-bold text-primary">
              {{ p.proposed_title || 'Tanpa judul' }}
            </h4>
            <StatusChip
              class="shrink-0"
              :status="p.status"
              size="sm"
            />
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="rounded-lg bg-surface-container-high px-2.5 py-1 text-label-sm text-primary">
              {{ CONCENTRATION_LABELS[p.concentration] }}
            </span>
            <span class="flex items-center gap-1 text-caption text-on-surface-variant">
              <Calendar
                class="h-3.5 w-3.5"
                :stroke-width="1.75"
              />
              {{ formatDate(p.updated_at) }}
            </span>
          </div>
        </button>
        <RouterLink
          v-if="p.status !== 'draft'"
          :to="{ name: 'lampiran-satu', params: { id: p.id } }"
          class="flex min-h-11 items-center justify-center gap-1.5 border-t border-secondary/20 bg-surface py-2.5 text-label-sm font-medium text-secondary transition-colors hover:bg-surface-container-low"
        >
          <FileDown
            class="h-4 w-4"
            :stroke-width="2"
          /> Cetak Lampiran 1
        </RouterLink>
        <button
          v-if="p.status === 'approved'"
          disabled
          class="flex w-full items-center justify-center gap-1.5 border-t border-secondary/20 bg-surface-variant/30 py-2.5 text-label-sm font-medium text-on-surface-variant/60 cursor-not-allowed"
          title="Dosen pembimbing belum ditentukan"
        >
          <FileDown
            class="h-4 w-4 opacity-60"
            :stroke-width="2"
          /> Cetak Form Judul (Menunggu Pembimbing)
        </button>
        <RouterLink
          v-else-if="p.status === 'completed'"
          :to="{ name: 'lampiran-form', params: { id: p.id } }"
          class="flex min-h-11 items-center justify-center gap-1.5 border-t border-secondary/20 bg-secondary-container/40 py-2.5 text-label-sm font-medium text-on-secondary-container transition-colors hover:bg-secondary-container/70"
        >
          <FileDown
            class="h-4 w-4"
            :stroke-width="2"
          /> Cetak Form Judul (Lampiran 2)
        </RouterLink>
      </div>
    </div>

    <div
      v-else
      class="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-secondary/40 bg-surface/60 py-12 text-center"
    >
      <div class="flex h-12 w-12 items-center justify-center rounded-full bg-surface-container-high text-secondary">
        <FileText
          class="h-6 w-6"
          :stroke-width="1.75"
        />
      </div>
      <p class="text-body-sm text-on-surface-variant">
        Tidak ada pengajuan pada kategori ini.
      </p>
    </div>
  </div>
</template>
