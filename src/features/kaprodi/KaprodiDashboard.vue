<script setup lang="ts">
import { computed, onActivated, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Hourglass, CheckCheck, Inbox, Calendar } from 'lucide-vue-next'
import NavSlidingHighlight from '@/components/NavSlidingHighlight.vue'
import AppButton from '@/components/AppButton.vue'
import StatusChip from '@/components/StatusChip.vue'
import { useShellChrome } from '@/composables/useShellChrome'
import {
  countProposalsByStatuses,
  listAllProposals,
  listReviewQueue,
  type ProposalWithStudent,
} from '@/lib/supabase/proposals'
import { CONCENTRATION_LABELS, type Proposal } from '@/lib/supabase/types'
import { formatDate } from '@/lib/format'

defineOptions({ name: 'KaprodiDashboard' })

const router = useRouter()
const chrome = useShellChrome()
const tab = ref<'queue' | 'all'>('queue')
const queue = ref<ProposalWithStudent[]>([])
const all = ref<ProposalWithStudent[]>([])
const allOffset = ref(0)
const allHasMore = ref(true)
const loadingMore = ref(false)
const doneCount = ref(0)
const approvalRate = ref(0)
const loading = ref(true)
const showAllPeriods = ref(false)
const error = ref('')
let listRequest = 0

const items = computed(() => (tab.value === 'queue' ? queue.value : all.value))

function studentName(p: ProposalWithStudent): string {
  return p.student?.full_name || 'Mahasiswa'
}

function initials(p: ProposalWithStudent): string {
  return studentName(p)
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
}

async function load() {
  const request = ++listRequest
  loading.value = true
  loadingMore.value = false
  error.value = ''
  const countOpts = { allPeriods: showAllPeriods.value }
  try {
    const [rows, queueRows, decided, approved] = await Promise.all([
      listAllProposals({ limit: 200, offset: 0, allPeriods: showAllPeriods.value }),
      listReviewQueue({ allPeriods: showAllPeriods.value }),
      countProposalsByStatuses(['approved', 'rejected', 'completed'], countOpts).catch(() => 0),
      countProposalsByStatuses(['approved', 'completed'], countOpts).catch(() => 0),
    ])
    if (request !== listRequest) return
    all.value = rows
    allOffset.value = rows.length
    allHasMore.value = rows.length >= 200
    queue.value = queueRows
    doneCount.value = decided
    approvalRate.value = decided > 0 ? Math.round((approved / decided) * 100) : 0
  } catch {
    if (request === listRequest) error.value = 'Daftar pengajuan belum dapat dimuat.'
  } finally {
    if (request === listRequest) loading.value = false
  }
}

async function loadMore() {
  if (loadingMore.value || !allHasMore.value) return
  const request = listRequest
  error.value = ''
  loadingMore.value = true
  try {
    const more = await listAllProposals({
      limit: 200,
      offset: allOffset.value,
      allPeriods: showAllPeriods.value,
    })
    if (request !== listRequest) return
    all.value = [...all.value, ...more]
    allOffset.value += more.length
    allHasMore.value = more.length >= 200
  } catch {
    if (request === listRequest) error.value = 'Pengajuan berikutnya belum dapat dimuat.'
  } finally {
    if (request === listRequest) loadingMore.value = false
  }
}
function open(p: Proposal) {
  router.push({ name: 'kaprodi-review', params: { id: p.id } })
}
function syncChrome() {
  chrome.setChrome({
    title: 'Dashboard Kaprodi',
    subtitle: tab.value === 'queue' ? 'Antrian peninjauan judul' : 'Riwayat semua pengajuan',
    showLogout: true,
  })
}

onActivated(() => {
  syncChrome()
  void load()
})
watch(tab, syncChrome)
watch(showAllPeriods, () => {
  void load()
})
</script>

<template>
  <div class="space-y-6">
    <label class="inline-flex min-h-11 items-center gap-2 text-body-sm text-on-surface-variant">
      <input
        v-model="showAllPeriods"
        type="checkbox"
        class="app-choice"
      >
      Lihat semua periode (arsip)
    </label>
    <div
      v-if="error"
      class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline-variant bg-surface p-4"
      role="status"
    >
      <p class="text-body-sm text-error">
        {{ error }}
      </p>
      <AppButton
        variant="ghost"
        @click="load"
      >
        Muat Ulang
      </AppButton>
    </div>

    <section class="grid grid-cols-2 gap-3 lg:grid-cols-3">
      <div
        class="flex h-28 flex-col justify-between rounded-2xl border border-secondary/20 bg-primary p-4 text-on-primary lg:h-auto lg:min-h-[7.5rem]"
      >
        <span class="text-label-sm opacity-90">Antrian review</span>
        <div class="flex items-end justify-between">
          <span class="text-4xl font-bold leading-none">{{ queue.length }}</span>
          <Hourglass
            class="h-6 w-6 opacity-50"
            :stroke-width="1.75"
          />
        </div>
      </div>
      <div
        class="flex h-28 flex-col justify-between rounded-2xl border border-secondary/25 bg-surface p-4 lg:h-auto lg:min-h-[7.5rem]"
      >
        <span class="text-label-sm text-on-surface-variant">Tinjauan selesai</span>
        <div class="flex items-end justify-between">
          <span class="text-4xl font-bold leading-none text-secondary">{{ doneCount }}</span>
          <CheckCheck
            class="h-6 w-6 text-secondary opacity-50"
            :stroke-width="1.75"
          />
        </div>
      </div>
      <div
        class="col-span-2 flex flex-col justify-center rounded-2xl border border-secondary/25 bg-secondary-container p-4 lg:col-span-1 lg:min-h-[7.5rem]"
      >
        <span class="text-label-sm text-on-secondary-container">Tingkat persetujuan</span>
        <p class="mt-2 text-3xl font-bold text-on-secondary-container">
          {{ approvalRate }}%
        </p>
      </div>
    </section>

    <NavSlidingHighlight
      :active-key="tab"
      variant="primary"
      rounded="lg"
      class="rounded-xl border border-outline-variant bg-surface-container-low p-1"
    >
      <div class="relative z-10 flex gap-1">
        <button
          type="button"
          data-nav-key="queue"
          :aria-pressed="tab === 'queue'"
          class="min-h-11 flex-1 rounded-lg py-2 text-label-sm transition-colors duration-150"
          :class="
            tab === 'queue'
              ? 'font-semibold text-on-primary'
              : 'text-on-surface-variant hover:text-on-surface'
          "
          @click="tab = 'queue'"
        >
          Antrian ({{ queue.length }})
        </button>
        <button
          type="button"
          data-nav-key="all"
          :aria-pressed="tab === 'all'"
          class="min-h-11 flex-1 rounded-lg py-2 text-label-sm transition-colors duration-150"
          :class="
            tab === 'all'
              ? 'font-semibold text-on-primary'
              : 'text-on-surface-variant hover:text-on-surface'
          "
          @click="tab = 'all'"
        >
          Semua
        </button>
      </div>
    </NavSlidingHighlight>

    <div
      v-if="loading"
      class="space-y-3"
    >
      <div
        v-for="i in 3"
        :key="i"
        class="h-16 animate-pulse rounded-xl border border-secondary/20 bg-surface"
      />
    </div>

    <!-- Desktop table -->
    <div
      v-else-if="items.length"
      :key="tab"
      class="panel-enter hidden overflow-hidden rounded-xl border border-secondary/25 bg-surface lg:block"
    >
      <table class="w-full text-left text-body-sm">
        <thead class="bg-surface-container-low text-label-sm text-on-surface-variant">
          <tr>
            <th class="px-4 py-3 font-medium">
              Mahasiswa
            </th>
            <th class="px-4 py-3 font-medium">
              Judul skripsi
            </th>
            <th class="px-4 py-3 font-medium">
              Konsentrasi
            </th>
            <th class="px-4 py-3 font-medium">
              Diperbarui
            </th>
            <th class="px-4 py-3 font-medium">
              Status
            </th>
            <th class="px-4 py-3 font-medium text-right">
              Aksi
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-outline-variant/40">
          <tr
            v-for="p in items"
            :key="p.id"
            class="hover:bg-surface-container-lowest/80"
          >
            <td class="px-4 py-3">
              <p class="font-semibold text-primary">
                {{ studentName(p) }}
              </p>
              <p
                v-if="p.student?.nim || p.student?.cohort_year"
                class="text-caption tabular-nums text-on-surface-variant"
              >
                {{ p.student?.nim || '' }}<template v-if="p.student?.nim && p.student?.cohort_year">
                  ·
                </template><template v-if="p.student?.cohort_year">
                  Angkatan {{ p.student.cohort_year }}
                </template>
              </p>
            </td>
            <td class="max-w-xs truncate px-4 py-3 text-on-surface">
              {{ p.proposed_title || 'Tanpa judul' }}
            </td>
            <td class="px-4 py-3 text-on-surface-variant">
              {{ CONCENTRATION_LABELS[p.concentration] }}
            </td>
            <td class="px-4 py-3 text-on-surface-variant">
              {{ formatDate(p.updated_at) }}
            </td>
            <td class="px-4 py-3">
              <StatusChip
                :status="p.status"
                size="sm"
              />
            </td>
            <td class="px-4 py-3 text-right">
              <button
                type="button"
                class="min-h-11 rounded-lg bg-primary px-3 py-1.5 text-label-sm font-semibold text-on-primary transition-opacity hover:opacity-90"
                @click="open(p)"
              >
                Tinjau
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Mobile cards -->
    <div
      v-if="!loading && items.length"
      :key="'mobile-' + tab"
      class="stagger space-y-3 lg:hidden"
    >
      <div
        v-for="p in items"
        :key="p.id"
        class="rounded-2xl border border-secondary/25 bg-surface p-4 transition-colors hover:border-secondary/50 active:scale-[0.99] motion-reduce:transform-none"
      >
        <div class="mb-2 flex items-start justify-between gap-2">
          <div class="flex min-w-0 items-center gap-2">
            <span
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary-container text-xs font-bold text-on-secondary-container"
            >
              {{ initials(p) }}
            </span>
            <div class="min-w-0">
              <span class="block truncate text-label-sm font-semibold text-on-surface">
                {{ studentName(p) }}
              </span>
              <span
                v-if="p.student?.nim || p.student?.cohort_year"
                class="block truncate text-caption tabular-nums text-on-surface-variant"
              >
                {{ p.student?.nim || '' }}<template v-if="p.student?.nim && p.student?.cohort_year">
                  ·
                </template><template v-if="p.student?.cohort_year">
                  Angkatan {{ p.student.cohort_year }}
                </template>
              </span>
            </div>
          </div>
          <StatusChip
            :status="p.status"
            size="sm"
          />
        </div>
        <h3 class="mb-3 line-clamp-2 text-headline-md text-primary">
          {{ p.proposed_title || 'Tanpa judul' }}
        </h3>
        <div class="flex flex-wrap items-center gap-2">
          <span
            class="rounded-lg border border-outline-variant px-2 py-1 text-caption text-on-surface-variant"
          >
            {{ CONCENTRATION_LABELS[p.concentration] }}
          </span>
          <span class="flex items-center gap-1 text-caption text-on-surface-variant">
            <Calendar
              class="h-3.5 w-3.5"
              :stroke-width="1.75"
            />
            {{ formatDate(p.updated_at) }}
          </span>
          <div class="flex-grow" />
          <button
            type="button"
            class="min-h-11 rounded-lg bg-primary px-4 py-2 text-label-sm font-semibold text-on-primary transition-opacity hover:opacity-90"
            @click="open(p)"
          >
            Tinjau
          </button>
        </div>
      </div>
    </div>

    <div
      v-else-if="!loading && !error"
      class="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-secondary/40 bg-surface/60 py-14 text-center"
    >
      <div
        class="flex h-14 w-14 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container"
      >
        <Inbox
          class="h-7 w-7"
          :stroke-width="1.5"
        />
      </div>
      <h4 class="text-headline-md text-primary">
        Semua beres
      </h4>
      <p class="max-w-xs text-body-sm text-on-surface-variant">
        {{
          tab === 'queue'
            ? 'Tidak ada antrian pengajuan yang perlu ditinjau saat ini.'
            : 'Belum ada pengajuan yang tercatat.'
        }}
      </p>
    </div>

    <div
      v-if="tab === 'all' && allHasMore && !loading"
      class="flex justify-center pt-2"
    >
      <button
        type="button"
        class="rounded-xl border border-secondary bg-surface px-5 py-2.5 text-label-sm font-semibold text-secondary transition-colors hover:border-secondary/60 disabled:opacity-60"
        :disabled="loadingMore || loading"
        @click="loadMore"
      >
        {{ loadingMore ? 'Memuat…' : 'Muat lebih banyak' }}
      </button>
    </div>
  </div>
</template>
