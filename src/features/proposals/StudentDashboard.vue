<script setup lang="ts">
import { computed, inject, onActivated, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  Calendar,
  ArrowRight,
  BadgeCheck,
  Info,
  FileText,
  ClipboardCheck,
  Clock,
  XCircle,
  FileDown,
  BookOpen,
  ExternalLink,
} from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import StatusChip from '@/components/StatusChip.vue'
import EligibilityChecklist from '@/components/EligibilityChecklist.vue'
import { useAuthStore } from '@/stores/auth'
import { buildChecklist, useEligibility } from '@/composables/useEligibility'
import { getCurrentAcademicPeriod } from '@/lib/supabase/proposals'
import { useShellChrome } from '@/composables/useShellChrome'
import {
  getMyLatestVerificationRequest,
  requestEligibilityVerification,
} from '@/lib/supabase/verification'
import {
  listWritingGuides,
  guideDownloadUrl,
  WRITING_GUIDE_CATEGORY_LABELS,
} from '@/lib/supabase/writingGuides'
import {
  CONCENTRATION_LABELS,
  type EligibilityVerificationRequest,
  type Proposal,
  type WritingGuide,
} from '@/lib/supabase/types'
import { formatDate } from '@/lib/format'
import { formatSupabaseError } from '@/lib/supabase/errors'
import { STUDENT_FAB_KEY } from '@/composables/studentFabContext'
import { listLocalDrafts, type LocalDraft } from '@/lib/db'
import { useStudentProposalsStore } from '@/stores/studentProposals'

defineOptions({ name: 'StudentDashboard' })

const auth = useAuthStore()
const router = useRouter()
const studentProposals = useStudentProposalsStore()
const chrome = useShellChrome()
const { result, submissionOpen, paymentRecordExists, rules, refresh } = useEligibility()
const currentPeriodLabel = ref<string | null>(null)
const currentPeriodId = ref<string | null>(null)
const periodLoaded = ref(false)
const loadError = ref('')
const localDrafts = ref<LocalDraft[]>([])

const proposals = ref<Proposal[]>([])
const verification = ref<EligibilityVerificationRequest | null>(null)
const guides = ref<WritingGuide[]>([])
const loading = ref(true)
const requesting = ref(false)
const requestError = ref('')
const requestSuccess = ref(false)

const checklist = computed(() =>
  buildChecklist(auth.profile, {
    rules: rules.value,
    paymentRecordExists: paymentRecordExists.value,
  }),
)
const allChecksOk = computed(() => result.value?.ok ??
  (Boolean(auth.profile) && checklist.value.length > 0 && checklist.value.every((c) => c.ok)))
const firstName = computed(() => (auth.profile?.full_name || 'Mahasiswa').split(' ')[0])

const studentFab = inject(STUDENT_FAB_KEY, null)
const canCreate = computed(() => studentFab?.canCreate.value ?? false)
const disabledHint = computed(() => studentFab?.disabledHint.value ?? '')
const proposalsReady = computed(() => studentFab?.proposalsReady.value ?? true)
const recent = computed(() => proposals.value.slice(0, 3))
const localOnlyDrafts = computed(() => localDrafts.value.filter((draft) => draft.dirty || draft.conflict)
  .filter((draft) => draft.conflict || !proposals.value.some((proposal) => proposal.client_id === draft.client_id)))
const nextProposal = computed(() => {
  const current = currentPeriodId.value
  const relevant = current ? proposals.value.filter((p) => p.academic_period_id === current) : proposals.value
  return relevant.find((p) => p.status === 'revision_required') ??
    relevant.find((p) => ['draft', 'submitted', 'under_review', 'approved', 'completed'].includes(p.status))
})
const nextStep = computed(() => {
  const local = localOnlyDrafts.value[0]
  if (local) return { title: local.conflict ? 'Periksa salinan draf' : 'Lanjutkan draf di perangkat', detail: local.proposed_title || 'Draf tanpa judul', clientId: local.client_id }
  const proposal = nextProposal.value
  if (proposal) {
    const titles: Partial<Record<Proposal['status'], string>> = {
      draft: 'Lanjutkan draf', revision_required: 'Perbaiki pengajuan', submitted: 'Menunggu tinjauan Kaprodi',
      under_review: 'Sedang ditinjau Kaprodi', approved: 'Menunggu penetapan pembimbing', completed: 'Judul dan pembimbing sudah ditetapkan',
    }
    return { title: titles[proposal.status], detail: proposal.proposed_title, clientId: proposal.client_id }
  }
  return { title: canCreate.value ? 'Siap mengajukan judul' : 'Periksa kelayakan pengajuan', detail: canCreate.value ? '' : disabledHint.value }
})
const verificationPending = computed(() => verification.value?.status === 'pending')
const verificationRejected = computed(() => verification.value?.status === 'rejected')
const canRequestVerification = computed(
  () => !allChecksOk.value && !verificationPending.value && !requesting.value,
)

const hasApprovedProposal = computed(() =>
  proposals.value.some((p) => p.status === 'approved' || p.status === 'completed'),
)
const visibleGuides = computed(() =>
  guides.value.filter((g) => !g.visible_after_approval || hasApprovedProposal.value),
)

async function load() {
  const userId = auth.userId
  if (!userId) return
  loading.value = true
  loadError.value = ''
  try {
    await loadLocalDrafts()
    const [period, proposalList, latestVerification] = await Promise.allSettled([
      getCurrentAcademicPeriod(),
      applySharedProposals(false) ? Promise.resolve(proposals.value) : studentProposals.load(userId),
      getMyLatestVerificationRequest(),
      refresh(userId, auth.profile?.nim),
      auth.loadProfile(),
    ])
    if (period.status === 'fulfilled') {
      currentPeriodLabel.value = period.value?.label ?? null
      currentPeriodId.value = period.value?.id ?? null
      periodLoaded.value = true
    }
    if (proposalList.status === 'fulfilled') proposals.value = proposalList.value
    if (latestVerification.status === 'fulfilled') verification.value = latestVerification.value
    if (period.status === 'rejected' || proposalList.status === 'rejected') {
      loadError.value = 'Sebagian informasi belum dapat dimuat. Periksa koneksi lalu coba lagi.'
    }
    await loadGuides()
  } finally {
    loading.value = false
  }
}

async function loadLocalDrafts() {
  if (!auth.userId) return
  localDrafts.value = (await listLocalDrafts(auth.userId).catch(() => [])).reverse()
}

async function loadGuides() {
  try {
    guides.value = await listWritingGuides({ activeOnly: true })
  } catch {
    guides.value = []
    // Best-effort — drafts/eligibility flow must remain usable if guide fetch fails.
  }
}

function applySharedProposals(stopLoading = true): boolean {
  const shared = studentFab?.proposals.value
  if (shared && proposalsReady.value) {
    proposals.value = shared
    if (stopLoading) loading.value = false
    return true
  }
  return false
}

async function submitVerificationRequest() {
  requestError.value = ''
  requestSuccess.value = false
  requesting.value = true
  try {
    await requestEligibilityVerification()
    verification.value = await getMyLatestVerificationRequest()
    requestSuccess.value = true
  } catch (e) {
    requestError.value = formatSupabaseError(e)
  } finally {
    requesting.value = false
  }
}

function openProposal(p: Proposal) {
  router.push({ name: 'proposal-form', params: { clientId: p.client_id } })
}

function startProposal() {
  void router.push({ name: 'proposal-form', params: { clientId: crypto.randomUUID() } })
}

onMounted(load)

watch(
  firstName,
  (name) => {
    chrome.setChrome({ title: `Halo, ${name}` })
  },
  { immediate: true },
)

onActivated(() => {
  applySharedProposals()
  void loadLocalDrafts()
  if (!guides.value.length) void loadGuides()
  chrome.setChrome({ title: `Halo, ${firstName.value}` })
})
</script>

<template>
  <div class="space-y-5 lg:space-y-6">
    <section
      v-if="!loading"
      class="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-outline-variant bg-surface p-4 sm:p-6"
      aria-labelledby="student-next-step"
    >
      <div class="min-w-0 flex-1 basis-64">
        <h2
          id="student-next-step"
          class="text-headline-lg text-primary"
        >
          {{ nextStep.title }}
        </h2>
        <p
          v-if="nextStep.detail"
          class="mt-1 wrap-anywhere text-body-sm text-on-surface-variant"
        >
          {{ nextStep.detail }}
        </p>
      </div>
      <RouterLink
        v-if="nextStep.clientId"
        :to="{ name: 'proposal-form', params: { clientId: nextStep.clientId } }"
        class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-on-primary"
      >
        Buka Pengajuan <ArrowRight
          class="h-4 w-4"
          aria-hidden="true"
        />
      </RouterLink>
      <AppButton
        v-else-if="canCreate"
        @click="startProposal"
      >
        Mulai Pengajuan
      </AppButton>
    </section>

    <div
      v-if="loadError"
      class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline-variant bg-surface p-4"
      role="status"
    >
      <p class="text-body-sm">
        {{ loadError }}
      </p>
      <AppButton
        variant="ghost"
        @click="load"
      >
        Coba Lagi
      </AppButton>
    </div>

    <section class="rounded-2xl border border-secondary/25 bg-surface p-4 lg:p-5">
      <div class="mb-3 flex items-center justify-between">
        <h3 class="text-headline-md text-primary">
          Status Kelayakan
        </h3>
        <BadgeCheck
          v-if="allChecksOk"
          class="h-6 w-6 text-success"
          :stroke-width="2"
          fill="currentColor"
          fill-opacity="0.12"
        />
      </div>
      <EligibilityChecklist
        :items="checklist"
        variant="grid"
      />
      <p
        v-if="currentPeriodLabel"
        class="mt-3 rounded-xl bg-secondary-container/20 px-3 py-2 text-caption text-on-surface-variant"
      >
        Semester berjalan: <span class="font-medium text-on-surface">{{ currentPeriodLabel }}</span>
      </p>
      <p
        v-else-if="periodLoaded"
        class="mt-3 rounded-xl bg-error-container/30 px-3 py-2 text-caption text-on-error-container"
      >
        Semester berjalan belum diatur. Hubungi admin prodi.
      </p>
      <p
        v-if="submissionOpen === false"
        class="mt-3 rounded-xl bg-tertiary-fixed-dim/25 px-3 py-2 text-caption text-on-tertiary-fixed-variant dark:bg-tertiary-container/40 dark:text-on-tertiary-container"
      >
        Hari ini bukan jadwal pengajuan. Pengajuan hanya dibuka pada hari yang ditentukan prodi.
      </p>
      <p
        v-if="result && !result.ok"
        class="mt-2 text-caption text-error"
      >
        {{ result.reason }}
      </p>

      <div
        v-if="!allChecksOk"
        class="mt-4 space-y-3 rounded-xl border border-secondary/25 bg-surface-container-low/50 p-3"
      >
        <p class="text-body-sm text-on-surface-variant">
          Data kelayakan Anda belum lengkap atau belum diverifikasi admin. Minta admin prodi untuk
          mencocokkan data Anda secara manual (SKS, semester, PDK, registrasi, konsentrasi, angkatan).
        </p>

        <div
          v-if="verificationPending"
          class="flex items-start gap-2 rounded-lg bg-tertiary-fixed-dim/20 px-3 py-2 text-caption text-on-surface"
        >
          <Clock
            class="mt-0.5 h-4 w-4 shrink-0 text-on-tertiary-container"
            :stroke-width="2"
          />
          <span>
            Permintaan verifikasi sedang diproses admin.
            <span v-if="verification?.created_at">
              Diajukan {{ formatDate(verification.created_at) }}.
            </span>
          </span>
        </div>

        <div
          v-else-if="verificationRejected"
          class="flex items-start gap-2 rounded-lg bg-error-container/60 px-3 py-2 text-caption text-on-error-container"
        >
          <XCircle
            class="mt-0.5 h-4 w-4 shrink-0"
            :stroke-width="2"
          />
          <span>
            Verifikasi sebelumnya ditolak.
            <span v-if="verification?.admin_note"> Catatan: {{ verification.admin_note }}</span>
            Anda dapat mengajukan ulang.
          </span>
        </div>

        <p
          v-if="requestSuccess"
          class="rounded-lg bg-secondary-container/40 px-3 py-2 text-caption text-on-surface"
        >
          Permintaan verifikasi terkirim. Admin akan mengecek data Anda.
        </p>
        <p
          v-if="requestError"
          class="text-caption text-error"
          role="alert"
        >
          {{ requestError }}
        </p>

        <AppButton
          v-if="canRequestVerification"
          variant="tonal"
          block
          :loading="requesting"
          @click="submitVerificationRequest"
        >
          <ClipboardCheck
            class="h-4 w-4"
            :stroke-width="2"
          />
          Minta Verifikasi Kelayakan
        </AppButton>
      </div>
    </section>

    <section>
      <div class="mb-3 flex items-center justify-between">
        <h3 class="text-headline-md text-primary">
          Pengajuan Saya
        </h3>
        <RouterLink
          v-if="proposals.length > recent.length"
          :to="{ name: 'student-proposals' }"
          class="flex items-center gap-1 text-label-sm text-secondary hover:underline"
        >
          Lihat Semua <ArrowRight
            class="h-4 w-4"
            :stroke-width="2"
          />
        </RouterLink>
      </div>

      <div
        v-if="loading"
        class="space-y-3"
      >
        <div
          v-for="i in 2"
          :key="i"
          class="h-24 animate-pulse rounded-2xl border border-secondary/20 bg-surface"
        />
      </div>

      <div
        v-else-if="recent.length"
        class="flex flex-col gap-3"
      >
        <div
          v-for="p in recent"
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
              <span
                class="rounded-lg bg-surface-container-high px-2.5 py-1 text-label-sm text-primary"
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
        class="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-secondary/40 bg-surface/60 py-10 text-center"
      >
        <div
          class="flex h-12 w-12 items-center justify-center rounded-full bg-surface-container-high text-secondary"
        >
          <FileText
            class="h-6 w-6"
            :stroke-width="1.75"
          />
        </div>
        <p class="text-body-sm text-on-surface-variant">
          Belum ada pengajuan. Mulai dengan mengajukan judul.
        </p>
      </div>
    </section>

    <section
      v-if="visibleGuides.length"
      class="rounded-2xl border border-secondary/25 bg-surface p-4 lg:p-5"
    >
      <h3 class="flex items-center gap-2 text-headline-md text-primary">
        <BookOpen
          class="h-5 w-5"
          :stroke-width="2"
        /> Panduan Penulisan
      </h3>
      <p class="mt-1 text-caption text-on-surface-variant">
        Lihat panduan berikut sebagai referensi penulisan proposal / skripsi Anda.
      </p>
      <ul class="mt-3 space-y-2">
        <li
          v-for="g in visibleGuides"
          :key="g.id"
          class="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-secondary/20 bg-surface-container-low/40 p-3"
        >
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <p class="text-body-md font-semibold text-primary">
                {{ g.title }}
              </p>
              <span class="rounded-full bg-secondary-container/50 px-2 py-0.5 text-label-sm text-on-secondary-container">
                {{ WRITING_GUIDE_CATEGORY_LABELS[g.category] ?? g.category }}
              </span>
            </div>
            <p
              v-if="g.description"
              class="mt-1 text-caption text-on-surface-variant"
            >
              {{ g.description }}
            </p>
          </div>
          <a
            :href="guideDownloadUrl(g.file_path)"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center justify-center gap-2 rounded-xl border border-secondary px-3 py-2 text-label-sm font-semibold text-secondary hover:bg-secondary-container"
          >
            <ExternalLink
              class="h-4 w-4"
              :stroke-width="2"
            /> Lihat
          </a>
        </li>
      </ul>
    </section>

    <section
      class="flex items-start gap-3 rounded-2xl border border-tertiary-container/20 bg-tertiary-fixed-dim/10 p-4"
    >
      <Info
        class="mt-0.5 h-5 w-5 shrink-0 text-on-tertiary-container"
        :stroke-width="2"
      />
      <p class="text-body-sm text-on-surface-variant">
        Pastikan seluruh syarat kelayakan terpenuhi dan hari ini merupakan jadwal pengajuan yang
        ditetapkan prodi sebelum mengirim judul.
      </p>
    </section>
  </div>
</template>
