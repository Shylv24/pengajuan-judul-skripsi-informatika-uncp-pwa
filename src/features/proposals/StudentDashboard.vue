<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  PlusCircle,
  Calendar,
  ArrowRight,
  BadgeCheck,
  Info,
  FileText,
  ClipboardCheck,
  Clock,
  XCircle,
} from 'lucide-vue-next'
import AppShell from '@/components/AppShell.vue'
import AppButton from '@/components/AppButton.vue'
import StatusChip from '@/components/StatusChip.vue'
import EligibilityChecklist from '@/components/EligibilityChecklist.vue'
import { useAuthStore } from '@/stores/auth'
import { buildChecklist, useEligibility } from '@/composables/useEligibility'
import { listMyProposals } from '@/lib/supabase/proposals'
import {
  getMyLatestVerificationRequest,
  requestEligibilityVerification,
} from '@/lib/supabase/verification'
import { CONCENTRATION_LABELS, type EligibilityVerificationRequest, type Proposal } from '@/lib/supabase/types'
import { formatDate } from '@/lib/format'
import { formatSupabaseError } from '@/lib/supabase/errors'

const auth = useAuthStore()
const router = useRouter()
const { result, submissionOpen, refresh } = useEligibility()

const proposals = ref<Proposal[]>([])
const verification = ref<EligibilityVerificationRequest | null>(null)
const loading = ref(true)
const requesting = ref(false)
const requestError = ref('')
const requestSuccess = ref(false)

const checklist = computed(() => buildChecklist(auth.profile))
const allChecksOk = computed(() => checklist.value.every((c) => c.ok))
const firstName = computed(() => (auth.profile?.full_name || 'Mahasiswa').split(' ')[0])

const activeStatuses = ['draft', 'submitted', 'under_review', 'revision_required']
const hasActive = computed(() => proposals.value.some((p) => activeStatuses.includes(p.status)))
const hasApproved = computed(() =>
  proposals.value.some((p) => p.status === 'approved' || p.status === 'completed'),
)
const canCreate = computed(() => allChecksOk.value && !hasActive.value && !hasApproved.value)
const recent = computed(() => proposals.value.slice(0, 3))

const verificationPending = computed(() => verification.value?.status === 'pending')
const verificationRejected = computed(() => verification.value?.status === 'rejected')
const canRequestVerification = computed(
  () => !allChecksOk.value && !verificationPending.value && !requesting.value,
)

async function load() {
  loading.value = true
  requestSuccess.value = false
  requestError.value = ''
  try {
    if (auth.userId) {
      proposals.value = await listMyProposals(auth.userId)
      verification.value = await getMyLatestVerificationRequest()
      await refresh(auth.userId)
      await auth.loadProfile()
    }
  } finally {
    loading.value = false
  }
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

function createNew() {
  router.push({ name: 'proposal-form', params: { clientId: crypto.randomUUID() } })
}

function openProposal(p: Proposal) {
  router.push({ name: 'proposal-form', params: { clientId: p.client_id } })
}

onMounted(load)
</script>

<template>
  <AppShell title="Beranda Mahasiswa" nav="student" show-logout>
    <div class="space-y-6">
      <section class="animate-fade-in-up">
        <span class="text-label-sm uppercase tracking-wider text-secondary">Dashboard</span>
        <h2 class="mt-1 text-headline-lg text-primary">Halo, {{ firstName }}</h2>
        <p class="text-body-sm text-on-surface-variant">
          Selamat datang kembali di Portal Pengajuan Skripsi.
        </p>
      </section>

      <section class="rounded-2xl border border-secondary/20 bg-surface p-4 shadow-sm">
        <div class="mb-3 flex items-center justify-between">
          <h3 class="text-headline-md text-primary">Status Kelayakan</h3>
          <BadgeCheck
            v-if="allChecksOk"
            class="h-6 w-6 text-success"
            :stroke-width="2"
            fill="currentColor"
            fill-opacity="0.12"
          />
        </div>
        <EligibilityChecklist :items="checklist" variant="grid" />
        <p
          v-if="submissionOpen === false"
          class="mt-3 rounded-xl bg-tertiary-fixed-dim/25 px-3 py-2 text-caption text-on-tertiary-fixed-variant"
        >
          Hari ini bukan jadwal pengajuan. Pengajuan hanya dibuka pada hari yang ditentukan prodi.
        </p>
        <p v-if="result && !result.ok" class="mt-2 text-caption text-error">{{ result.reason }}</p>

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
            <Clock class="mt-0.5 h-4 w-4 shrink-0 text-on-tertiary-container" :stroke-width="2" />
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
            <XCircle class="mt-0.5 h-4 w-4 shrink-0" :stroke-width="2" />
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
          <p v-if="requestError" class="text-caption text-error" role="alert">{{ requestError }}</p>

          <AppButton
            v-if="canRequestVerification"
            variant="tonal"
            block
            :loading="requesting"
            @click="submitVerificationRequest"
          >
            <ClipboardCheck class="h-4 w-4" :stroke-width="2" />
            Minta Verifikasi Kelayakan
          </AppButton>
        </div>
      </section>

      <section>
        <div class="mb-3 flex items-center justify-between">
          <h3 class="text-headline-md text-primary">Pengajuan Saya</h3>
          <RouterLink
            v-if="proposals.length > recent.length"
            :to="{ name: 'student-proposals' }"
            class="flex items-center gap-1 text-label-sm text-secondary hover:underline"
          >
            Lihat Semua <ArrowRight class="h-4 w-4" :stroke-width="2" />
          </RouterLink>
        </div>

        <div v-if="loading" class="space-y-3">
          <div
            v-for="i in 2"
            :key="i"
            class="h-24 animate-pulse rounded-2xl border border-secondary/20 bg-surface"
          />
        </div>

        <div v-else-if="recent.length" class="stagger flex flex-col gap-3">
          <button
            v-for="p in recent"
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
              <span
                class="rounded-lg bg-surface-container-high px-2.5 py-1 text-label-sm text-primary"
              >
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
          class="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-secondary/40 bg-surface/60 py-10 text-center"
        >
          <div
            class="flex h-12 w-12 items-center justify-center rounded-full bg-surface-container-high text-secondary"
          >
            <FileText class="h-6 w-6" :stroke-width="1.75" />
          </div>
          <p class="text-body-sm text-on-surface-variant">
            Belum ada pengajuan. Mulai dengan mengajukan judul.
          </p>
        </div>
      </section>

      <section
        class="flex items-start gap-3 rounded-2xl border border-tertiary-container/20 bg-tertiary-fixed-dim/10 p-4"
      >
        <Info class="mt-0.5 h-5 w-5 shrink-0 text-on-tertiary-container" :stroke-width="2" />
        <p class="text-body-sm text-on-surface-variant">
          Pastikan seluruh syarat kelayakan terpenuhi dan hari ini merupakan jadwal pengajuan yang
          ditetapkan prodi sebelum mengirim judul.
        </p>
      </section>
    </div>

    <template #actions>
      <div class="space-y-2">
        <p
          v-if="!canCreate && !allChecksOk"
          class="text-center text-caption text-on-surface-variant"
        >
          Lengkapi verifikasi kelayakan terlebih dahulu untuk mengajukan judul.
        </p>
        <p v-else-if="!canCreate && (hasActive || hasApproved)" class="text-center text-caption text-on-surface-variant">
          {{
            hasApproved
              ? 'Anda sudah memiliki judul yang disetujui pada tahun akademik ini.'
              : 'Anda masih memiliki pengajuan yang sedang berjalan.'
          }}
        </p>
        <AppButton size="lg" block :disabled="!canCreate" @click="createNew">
          <PlusCircle class="h-5 w-5" :stroke-width="2" />
          Ajukan Judul Baru
        </AppButton>
      </div>
    </template>
  </AppShell>
</template>
