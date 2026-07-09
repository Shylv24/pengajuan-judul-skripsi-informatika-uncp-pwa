<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { PlusCircle, Calendar, FileText } from 'lucide-vue-next'
import AppShell from '@/components/AppShell.vue'
import AppButton from '@/components/AppButton.vue'
import StatusChip from '@/components/StatusChip.vue'
import { useAuthStore } from '@/stores/auth'
import { buildChecklist } from '@/composables/useEligibility'
import { listMyProposals } from '@/lib/supabase/proposals'
import { CONCENTRATION_LABELS, type Proposal, type ProposalStatus } from '@/lib/supabase/types'
import { formatDate } from '@/lib/format'

const auth = useAuthStore()
const router = useRouter()

const proposals = ref<Proposal[]>([])
const loading = ref(true)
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

const hasActive = computed(() => proposals.value.some((p) => activeStatuses.includes(p.status)))
const hasApproved = computed(() =>
  proposals.value.some((p) => p.status === 'approved' || p.status === 'completed'),
)
const eligible = computed(() => buildChecklist(auth.profile).every((c) => c.ok))
const canCreate = computed(() => eligible.value && !hasActive.value && !hasApproved.value)

async function load() {
  loading.value = true
  try {
    if (auth.userId) proposals.value = await listMyProposals(auth.userId)
  } finally {
    loading.value = false
  }
}

function createNew() {
  router.push({ name: 'proposal-form', params: { clientId: crypto.randomUUID() } })
}

function openProposal(p: Proposal) {
  router.push({ name: 'proposal-form', params: { clientId: p.client_id } })
}

onMounted(load)
</script>

<template>
  <AppShell title="Pengajuan Saya" nav="student">
    <div class="space-y-4">
      <!-- Segmented filter -->
      <div class="flex gap-1 rounded-xl border border-outline-variant bg-surface-container-low p-1">
        <button
          v-for="f in filters"
          :key="f.key"
          class="flex-1 rounded-lg py-2 text-label-sm transition-all duration-200"
          :class="
            filter === f.key
              ? 'bg-primary text-on-primary shadow-sm'
              : 'text-on-surface-variant hover:bg-surface-variant/40'
          "
          @click="filter = f.key"
        >
          {{ f.label }}
        </button>
      </div>

      <div v-if="loading" class="space-y-3">
        <div
          v-for="i in 3"
          :key="i"
          class="h-24 animate-pulse rounded-2xl border border-secondary/20 bg-surface"
        />
      </div>

      <div v-else-if="filtered.length" class="stagger flex flex-col gap-3">
        <button
          v-for="p in filtered"
          :key="p.id || p.client_id"
          class="flex flex-col gap-2.5 rounded-2xl border border-secondary/20 bg-surface p-4 text-left shadow-sm transition-all hover:border-secondary active:scale-[0.99]"
          @click="openProposal(p)"
        >
          <div class="flex items-start justify-between gap-3">
            <h4 class="line-clamp-2 text-body-md font-bold text-primary">
              {{ p.proposed_title || 'Tanpa judul' }}
            </h4>
            <StatusChip :status="p.status" size="sm" />
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="rounded-lg bg-surface-container-high px-2.5 py-1 text-label-sm text-primary">
              {{ CONCENTRATION_LABELS[p.concentration] }}
            </span>
            <span class="flex items-center gap-1 text-caption text-on-surface-variant">
              <Calendar class="h-3.5 w-3.5" :stroke-width="1.75" />
              {{ formatDate(p.updated_at) }}
            </span>
          </div>
        </button>
      </div>

      <div
        v-else
        class="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-secondary/40 bg-surface/60 py-12 text-center"
      >
        <div class="flex h-12 w-12 items-center justify-center rounded-full bg-surface-container-high text-secondary">
          <FileText class="h-6 w-6" :stroke-width="1.75" />
        </div>
        <p class="text-body-sm text-on-surface-variant">Tidak ada pengajuan pada kategori ini.</p>
      </div>
    </div>

    <template #actions>
      <AppButton size="lg" block :disabled="!canCreate" @click="createNew">
        <PlusCircle class="h-5 w-5" :stroke-width="2" />
        Ajukan Judul Baru
      </AppButton>
    </template>
  </AppShell>
</template>
