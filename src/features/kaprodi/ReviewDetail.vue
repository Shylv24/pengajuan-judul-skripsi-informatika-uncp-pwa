<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Check,
  RotateCcw,
  X,
  User,
  FileText,
  BookMarked,
  MapPin,
  Clock,
  CheckCircle2,
  FileDown,
} from 'lucide-vue-next'
import AppShell from '@/components/AppShell.vue'
import AppButton from '@/components/AppButton.vue'
import StatusChip from '@/components/StatusChip.vue'
import ConfirmModal from '@/components/ConfirmModal.vue'
import ReferenceDocumentLink from '@/components/ReferenceDocumentLink.vue'
import TitleSimilarityResults from '@/components/TitleSimilarityResults.vue'
import { useAuthStore } from '@/stores/auth'
import { sendPushNotification } from '@/lib/supabase/notify'
import { decideProposal, getProposal } from '@/lib/supabase/proposals'
import { formatSupabaseError } from '@/lib/supabase/errors'
import { getProfile } from '@/lib/supabase/profiles'
import { listReferences } from '@/lib/supabase/references'
import { listFormFields } from '@/lib/supabase/formFields'
import {
  CONCENTRATION_LABELS,
  type Profile,
  type Proposal,
  type ProposalReference,
} from '@/lib/supabase/types'
import { formatDate } from '@/lib/format'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const id = route.params.id as string
const proposal = ref<Proposal | null>(null)
const student = ref<Profile | null>(null)
const references = ref<ProposalReference[]>([])
const loading = ref(true)
const busy = ref(false)
const error = ref('')
const loadError = ref('')
const extraLabels = ref<Record<string, string>>({})

// Decision modals
const showApprove = ref(false)
const showRevise = ref(false)
const showReject = ref(false)

const revisionNotes = ref('')
const rejectionNotes = ref('')

const editable = computed(
  () => proposal.value?.status === 'submitted' || proposal.value?.status === 'under_review',
)

const homeRoute = computed(() =>
  auth.role === 'admin' ? 'admin-dashboard' : 'kaprodi-dashboard',
)

const shellTitle = computed(() => {
  if (student.value?.full_name) return `Tinjau: ${student.value.full_name}`
  return 'Tinjau Pengajuan'
})
const extraAnswers = computed(() => Object.entries(proposal.value?.extra_answers ?? {})
  .filter(([, answer]) => Boolean(answer))
  .map(([key, answer]) => ({ key, label: extraLabels.value[key] ?? key.replaceAll('_', ' '), answer })))

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    proposal.value = await getProposal(id)
    if (proposal.value) {
      const [profile, docs, fields] = await Promise.all([
        getProfile(proposal.value.student_id),
        listReferences(proposal.value.id),
        listFormFields(true).catch(() => []),
      ])
      student.value = profile
      references.value = docs
      extraLabels.value = Object.fromEntries(fields.map((field) => [field.field_key, field.label]))
    }
  } catch (cause) {
    loadError.value = formatSupabaseError(cause)
  } finally {
    loading.value = false
  }
}

async function notify(title: string, body: string) {
  if (!proposal.value) return
  try {
    await sendPushNotification({ userId: proposal.value.student_id, title, body })
  } catch {
    // Best-effort — in-app status update is the primary channel.
  }
}

async function approve() {
  if (!proposal.value || !auth.userId || busy.value || !editable.value) return
  busy.value = true
  error.value = ''
  try {
    proposal.value = await decideProposal({
      id: proposal.value.id,
      status: 'approved',
      actorId: auth.userId,
    })
    showApprove.value = false
    await notify(
      'Pengajuan Disetujui',
      'Judul skripsi Anda telah disetujui. Penugasan pembimbing akan dilakukan oleh Admin.',
    )
    router.push({ name: homeRoute.value })
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    busy.value = false
  }
}

async function decide(status: 'revision_required' | 'rejected') {
  if (!proposal.value || !auth.userId || busy.value || !editable.value) return
  const decisionNotes = status === 'revision_required' ? revisionNotes.value : rejectionNotes.value
  busy.value = true
  error.value = ''
  try {
    proposal.value = await decideProposal({ id: proposal.value.id, status, notes: decisionNotes, actorId: auth.userId })
    showRevise.value = false
    showReject.value = false
    await notify(
      status === 'rejected' ? 'Pengajuan Ditolak' : 'Perlu Revisi',
      decisionNotes || 'Silakan periksa catatan Kaprodi.',
    )
    router.push({ name: homeRoute.value })
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    busy.value = false
  }
}

const modalInputClass =
  'w-full rounded-xl border border-secondary bg-surface px-3 py-2 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary'

onMounted(load)
</script>

<template>
  <AppShell
    :title="shellTitle"
    back
    :back-to="homeRoute"
  >
    <div
      v-if="loading"
      class="space-y-4"
    >
      <div
        v-for="i in 3"
        :key="i"
        class="h-40 animate-pulse rounded-2xl border border-secondary/20 bg-surface"
      />
    </div>

    <section
      v-else-if="loadError || !proposal"
      class="space-y-3 rounded-xl border border-outline-variant bg-surface p-5"
      role="status"
    >
      <h2 class="font-semibold text-primary">
        {{ loadError ? 'Pengajuan belum dapat dimuat' : 'Pengajuan tidak ditemukan' }}
      </h2>
      <p
        v-if="loadError"
        class="text-body-sm text-error"
      >
        {{ loadError }}
      </p>
      <AppButton
        v-if="loadError"
        variant="ghost"
        @click="load"
      >
        Coba Lagi
      </AppButton>
    </section>

    <div
      v-else-if="proposal"
      class="space-y-5"
    >
      <nav
        class="flex flex-wrap items-center gap-1.5 text-caption text-on-surface-variant"
        aria-label="Jejak navigasi"
      >
        <button
          type="button"
          class="min-h-11 rounded-lg px-2 transition-colors hover:bg-surface-container-low hover:text-primary"
          @click="router.push({ name: homeRoute })"
        >
          Beranda Kaprodi
        </button>
        <span aria-hidden="true">/</span>
        <span class="text-on-surface">Detail pengajuan</span>
      </nav>

      <section
        class="rounded-2xl border border-outline-variant bg-surface p-4 sm:p-6"
        aria-labelledby="review-title"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-label-sm text-on-surface-variant">
            Diajukan {{ formatDate(proposal.submitted_at || proposal.created_at) }}
          </span>
          <StatusChip
            :status="proposal.status"
            size="sm"
          />
        </div>
        <h2
          id="review-title"
          class="mt-3 wrap-anywhere text-headline-lg text-primary"
        >
          {{ proposal.proposed_title }}
        </h2>
        <p class="mt-2 text-body-sm text-on-surface-variant">
          {{ student?.full_name }}<template v-if="student?.nim">
            · {{ student.nim }}
          </template><template v-if="student?.cohort_year">
            · Angkatan {{ student.cohort_year }}
          </template>
        </p>
      </section>

      <section
        v-if="proposal.status !== 'draft'"
        class="rounded-2xl border border-outline-variant bg-surface p-4 sm:p-6"
        aria-labelledby="review-similarity-title"
      >
        <h2
          id="review-similarity-title"
          class="mb-1 text-headline-md text-primary"
        >
          Kemiripan judul
        </h2>
        <p class="mb-3 text-body-sm text-on-surface-variant">
          Gunakan hasil ini sebagai bahan tinjauan judul.
        </p>
        <TitleSimilarityResults :proposal-id="proposal.id" />
      </section>

      <!-- Student identity -->
      <section class="rounded-2xl border border-secondary bg-surface p-4">
        <h2 class="mb-3 flex items-center gap-2 text-headline-md text-primary">
          <User
            class="h-5 w-5 text-secondary"
            :stroke-width="2"
          /> Identitas Mahasiswa
        </h2>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <p class="text-label-sm text-on-surface-variant">
              Nama Mahasiswa
            </p>
            <p class="text-body-md font-medium text-on-surface">
              {{ student?.full_name || '—' }}
            </p>
          </div>
          <div>
            <p class="text-label-sm text-on-surface-variant">
              NIM
            </p>
            <p class="text-body-md font-medium text-on-surface">
              {{ student?.nim || '—' }}
            </p>
          </div>
          <div>
            <p class="text-label-sm text-on-surface-variant">
              Angkatan
            </p>
            <p class="text-body-md font-medium tabular-nums text-on-surface">
              {{ student?.cohort_year ?? '—' }}
            </p>
          </div>
          <div>
            <p class="text-label-sm text-on-surface-variant">
              Konsentrasi
            </p>
            <p class="text-body-md font-medium text-on-surface">
              {{ CONCENTRATION_LABELS[proposal.concentration] }}
            </p>
          </div>
          <div>
            <p class="text-label-sm text-on-surface-variant">
              Nomor Handphone
            </p>
            <p class="text-body-md font-medium text-on-surface">
              {{ student?.phone || '—' }}
            </p>
          </div>
        </div>
      </section>

      <!-- Proposal content -->
      <section class="rounded-2xl border border-secondary bg-surface p-4">
        <h2 class="mb-3 flex items-center gap-2 text-headline-md text-primary">
          <FileText
            class="h-5 w-5 text-secondary"
            :stroke-width="2"
          /> Detail Proposal
        </h2>
        <div class="space-y-4">
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <p class="mb-1 text-label-sm text-on-surface-variant">
                Tema Penelitian
              </p>
              <p class="text-body-md text-on-surface">
                {{ proposal.research_theme }}
              </p>
            </div>
            <div>
              <p class="mb-1 text-label-sm text-on-surface-variant">
                Lokasi Penelitian
              </p>
              <p class="flex items-center gap-1 text-body-md text-on-surface">
                <MapPin
                  class="h-4 w-4 text-secondary"
                  :stroke-width="1.75"
                />
                {{ proposal.research_location }}
              </p>
            </div>
          </div>
          <div>
            <p class="mb-1 text-label-sm text-on-surface-variant">
              Temuan Masalah
            </p>
            <div
              class="max-w-[72ch] whitespace-pre-line wrap-anywhere text-body-md text-on-surface"
            >
              {{ proposal.problem_statement }}
            </div>
          </div>
          <div>
            <p class="mb-1 text-label-sm text-on-surface-variant">
              Usulan Solusi
            </p>
            <div
              class="max-w-[72ch] whitespace-pre-line wrap-anywhere text-body-md text-on-surface"
            >
              {{ proposal.proposed_solution }}
            </div>
          </div>
          <div
            v-for="field in extraAnswers"
            :key="field.key"
          >
            <p class="mb-1 text-label-sm text-on-surface-variant first-letter:uppercase">
              {{ field.label }}
            </p>
            <div
              class="max-w-[72ch] whitespace-pre-line wrap-anywhere text-body-md text-on-surface"
            >
              {{ field.answer }}
            </div>
          </div>
        </div>
      </section>

      <!-- References -->
      <section class="rounded-2xl border border-secondary bg-surface p-4">
        <h2 class="mb-3 flex items-center gap-2 text-headline-md text-primary">
          <BookMarked
            class="h-5 w-5 text-secondary"
            :stroke-width="2"
          />
          Daftar Referensi ({{ references.length }})
        </h2>
        <ul
          v-if="references.length"
          class="space-y-2"
        >
          <li
            v-for="r in references"
            :key="r.id"
            class="flex items-start gap-3 rounded-xl border border-transparent p-2.5 transition-colors hover:border-outline-variant hover:bg-surface-container-low"
          >
            <FileText
              class="mt-0.5 h-5 w-5 shrink-0 text-error"
              :stroke-width="1.75"
            />
            <div class="min-w-0 flex-1">
              <p class="wrap-anywhere text-body-sm leading-tight text-on-surface">
                {{ r.document_url ?? r.citation_text }}
              </p>
              <ReferenceDocumentLink :reference="r" />
            </div>
          </li>
        </ul>
        <p
          v-else
          class="text-body-sm text-on-surface-variant"
        >
          Belum ada referensi.
        </p>
      </section>

      <!-- Print exports -->
      <section
        v-if="proposal.status !== 'draft'"
        class="rounded-2xl border border-secondary/30 bg-surface p-4"
      >
        <p class="text-body-md font-semibold text-primary">
          Cetak formulir
        </p>
        <p class="mt-1 text-body-sm text-on-surface-variant">
          Lampiran 1 mengikuti data pengajuan. Lampiran 2 (Form Judul) tersedia setelah disetujui.
        </p>
        <div class="mt-3 flex flex-wrap gap-2">
          <AppButton
            variant="ghost"
            size="sm"
            @click="router.push({ name: 'lampiran-satu', params: { id: proposal.id } })"
          >
            <FileDown
              class="h-4 w-4"
              :stroke-width="2"
            /> Cetak Lampiran 1
          </AppButton>
          <AppButton
            v-if="proposal.status === 'approved' || proposal.status === 'completed'"
            variant="tonal"
            size="sm"
            @click="router.push({ name: 'lampiran-form', params: { id: proposal.id } })"
          >
            <FileDown
              class="h-4 w-4"
              :stroke-width="2"
            /> Cetak Lampiran 2
          </AppButton>
        </div>
      </section>

      <!-- Decision context -->
      <section
        v-if="proposal.status === 'approved' || proposal.status === 'completed'"
        class="rounded-2xl border border-success/40 bg-secondary-container/40 p-4"
      >
        <p class="flex items-center gap-2 text-body-md font-semibold text-on-secondary-container">
          <CheckCircle2
            class="h-5 w-5"
            :stroke-width="2"
          /> Telah Disetujui
        </p>
        <p class="mt-1 text-body-sm text-on-surface-variant">
          Penugasan pembimbing dilakukan oleh Admin.
        </p>
      </section>

      <section
        v-if="proposal.revision_notes"
        class="rounded-2xl border border-secondary/30 bg-surface p-4"
      >
        <p class="flex items-center gap-2 text-body-md font-semibold text-primary">
          <Clock
            class="h-5 w-5 text-on-tertiary-container"
            :stroke-width="2"
          /> Catatan Kaprodi
        </p>
        <p class="mt-1 whitespace-pre-line text-body-sm text-on-surface-variant">
          {{ proposal.revision_notes }}
        </p>
      </section>

      <p
        v-if="error"
        class="rounded-xl bg-error-container px-4 py-3 text-body-sm text-on-error-container"
        role="alert"
      >
        {{ error }}
      </p>
    </div>

    <template #actions>
      <div
        v-if="editable && !loading && !loadError"
        class="grid grid-cols-3 gap-2"
      >
        <AppButton
          variant="ghost"
          class="px-2 text-error"
          block
          :disabled="busy"
          @click="error = ''; rejectionNotes = ''; showReject = true"
        >
          <X
            class="hidden h-5 w-5 sm:block"
            :stroke-width="2"
          /> Tolak
        </AppButton>
        <AppButton
          variant="tonal"
          class="px-2"
          block
          :disabled="busy"
          @click="error = ''; revisionNotes = ''; showRevise = true"
        >
          <RotateCcw
            class="hidden h-5 w-5 sm:block"
            :stroke-width="2"
          /> Revisi
        </AppButton>
        <AppButton
          class="px-2"
          block
          :disabled="busy"
          @click="error = ''; showApprove = true"
        >
          <Check
            class="hidden h-5 w-5 sm:block"
            :stroke-width="2"
          /> Setujui
        </AppButton>
      </div>
      <AppButton
        v-else
        variant="ghost"
        block
        @click="router.push({ name: homeRoute })"
      >
        Kembali ke Beranda
      </AppButton>
    </template>

    <!-- Approve modal -->
    <ConfirmModal
      :open="showApprove"
      title="Setujui Pengajuan"
      confirm-label="Setujui"
      :loading="busy"
      @confirm="approve"
      @cancel="showApprove = false"
    >
      <div class="space-y-3 text-left">
        <p class="text-body-sm text-on-surface-variant">
          Menyetujui judul saja. Penugasan Pembimbing I &amp; II dilakukan oleh Admin setelah
          persetujuan.
        </p>
        <p
          v-if="error"
          class="rounded-xl bg-error-container px-3 py-2 text-caption text-on-error-container"
          role="alert"
        >
          {{ error }}
        </p>
      </div>
    </ConfirmModal>

    <!-- Revise modal -->
    <ConfirmModal
      :open="showRevise"
      title="Minta Revisi"
      confirm-label="Kirim Revisi"
      variant="accent"
      :loading="busy"
      @confirm="decide('revision_required')"
      @cancel="showRevise = false"
    >
      <div class="space-y-3">
        <textarea
          v-model="revisionNotes"
          aria-label="Catatan revisi"
          rows="4"
          placeholder="Catatan revisi untuk mahasiswa…"
          :class="modalInputClass"
        />
        <p
          v-if="error"
          class="rounded-xl bg-error-container px-3 py-2 text-left text-caption text-on-error-container"
          role="alert"
        >
          {{ error }}
        </p>
      </div>
    </ConfirmModal>

    <!-- Reject modal -->
    <ConfirmModal
      :open="showReject"
      title="Tolak Pengajuan"
      confirm-label="Tolak"
      variant="danger"
      :loading="busy"
      @confirm="decide('rejected')"
      @cancel="showReject = false"
    >
      <div class="space-y-3">
        <textarea
          v-model="rejectionNotes"
          aria-label="Alasan penolakan"
          rows="4"
          placeholder="Alasan penolakan…"
          :class="modalInputClass"
        />
        <p
          v-if="error"
          class="rounded-xl bg-error-container px-3 py-2 text-left text-caption text-on-error-container"
          role="alert"
        >
          {{ error }}
        </p>
      </div>
    </ConfirmModal>
  </AppShell>
</template>
