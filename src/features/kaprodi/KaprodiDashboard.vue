<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Hourglass, CheckCheck, Inbox } from 'lucide-vue-next'
import AppShell from '@/components/AppShell.vue'
import StatusChip from '@/components/StatusChip.vue'
import { listAllProposals, listReviewQueue } from '@/lib/supabase/proposals'
import { listStudents } from '@/lib/supabase/profiles'
import { CONCENTRATION_LABELS, type Profile, type Proposal } from '@/lib/supabase/types'

const router = useRouter()
const tab = ref<'queue' | 'all'>('queue')
const queue = ref<Proposal[]>([])
const all = ref<Proposal[]>([])
const students = ref<Record<string, Profile>>({})
const loading = ref(true)

const items = computed(() => (tab.value === 'queue' ? queue.value : all.value))
const doneCount = computed(
  () =>
    all.value.filter((p) => ['approved', 'rejected', 'completed'].includes(p.status)).length,
)

function studentName(id: string): string {
  return students.value[id]?.full_name || 'Mahasiswa'
}

function initials(id: string): string {
  const name = studentName(id)
  return name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
}

async function load() {
  loading.value = true
  try {
    const [q, a, list] = await Promise.all([
      listReviewQueue(),
      listAllProposals(),
      listStudents().catch(() => [] as Profile[]),
    ])
    queue.value = q
    all.value = a
    students.value = Object.fromEntries(list.map((s) => [s.id, s]))
  } finally {
    loading.value = false
  }
}

function open(p: Proposal) {
  router.push({ name: 'kaprodi-review', params: { id: p.id } })
}

onMounted(load)
</script>

<template>
  <AppShell title="Beranda Kaprodi" subtitle="Peninjauan pengajuan judul" nav="kaprodi" show-logout>
    <div class="space-y-6">
      <!-- Stats bento -->
      <section class="grid grid-cols-2 gap-3">
        <div class="flex h-28 flex-col justify-between rounded-2xl bg-primary p-4 text-on-primary shadow-sm">
          <span class="text-label-sm opacity-80">Antrian Review</span>
          <div class="flex items-end justify-between">
            <span class="text-4xl font-bold leading-none">{{ queue.length }}</span>
            <Hourglass class="h-6 w-6 opacity-40" :stroke-width="1.75" />
          </div>
        </div>
        <div
          class="flex h-28 flex-col justify-between rounded-2xl border border-secondary bg-surface-container-high p-4 shadow-sm"
        >
          <span class="text-label-sm text-on-surface-variant">Tinjauan Selesai</span>
          <div class="flex items-end justify-between">
            <span class="text-4xl font-bold leading-none text-secondary">{{ doneCount }}</span>
            <CheckCheck class="h-6 w-6 text-secondary opacity-40" :stroke-width="1.75" />
          </div>
        </div>
      </section>

      <!-- Segmented tabs -->
      <div class="flex gap-1 rounded-xl border border-outline-variant bg-surface-container-low p-1">
        <button
          class="flex-1 rounded-lg py-2 text-label-sm transition-all duration-200"
          :class="tab === 'queue' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:bg-surface-variant/40'"
          @click="tab = 'queue'"
        >
          Antrian ({{ queue.length }})
        </button>
        <button
          class="flex-1 rounded-lg py-2 text-label-sm transition-all duration-200"
          :class="tab === 'all' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:bg-surface-variant/40'"
          @click="tab = 'all'"
        >
          Semua
        </button>
      </div>

      <!-- List -->
      <div v-if="loading" class="space-y-3">
        <div
          v-for="i in 3"
          :key="i"
          class="h-32 animate-pulse rounded-2xl border border-secondary/20 bg-surface"
        />
      </div>

      <div v-else-if="items.length" class="stagger space-y-3">
        <div
          v-for="p in items"
          :key="p.id"
          class="rounded-2xl border border-secondary bg-surface p-4 shadow-sm transition-all hover:border-primary active:scale-[0.99]"
        >
          <div class="mb-2 flex items-start justify-between gap-2">
            <div class="flex items-center gap-2">
              <span
                class="flex h-8 w-8 items-center justify-center rounded-full bg-secondary-container text-xs font-bold text-on-secondary-container"
              >
                {{ initials(p.student_id) }}
              </span>
              <span class="text-label-sm font-semibold text-on-surface">
                {{ studentName(p.student_id) }}
              </span>
            </div>
            <StatusChip :status="p.status" size="sm" />
          </div>
          <h3 class="mb-3 line-clamp-2 text-headline-md text-primary">
            {{ p.proposed_title || 'Tanpa judul' }}
          </h3>
          <div class="flex flex-wrap items-center gap-2">
            <span
              class="rounded-lg border border-outline px-2 py-1 text-[11px] text-on-surface-variant"
            >
              {{ CONCENTRATION_LABELS[p.concentration] }}
            </span>
            <div class="flex-grow" />
            <button
              class="rounded-lg bg-primary px-4 py-2 text-label-sm font-semibold text-on-primary transition-opacity hover:opacity-90 active:scale-95"
              @click="open(p)"
            >
              Tinjau
            </button>
          </div>
        </div>
      </div>

      <div
        v-else
        class="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-secondary/40 bg-surface/60 py-14 text-center"
      >
        <div class="flex h-14 w-14 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container">
          <Inbox class="h-7 w-7" :stroke-width="1.5" />
        </div>
        <h4 class="text-headline-md text-primary">Semua Beres!</h4>
        <p class="max-w-[240px] text-body-sm text-on-surface-variant">
          {{
            tab === 'queue'
              ? 'Tidak ada antrian pengajuan yang perlu ditinjau saat ini.'
              : 'Belum ada pengajuan yang tercatat.'
          }}
        </p>
      </div>
    </div>
  </AppShell>
</template>
