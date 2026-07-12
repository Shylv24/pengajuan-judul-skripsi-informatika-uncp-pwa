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
  Download,
  Clock,
  CheckCircle2,
  FileDown,
} from 'lucide-vue-next'
import AppShell from '@/components/AppShell.vue'
import AppButton from '@/components/AppButton.vue'
import StatusChip from '@/components/StatusChip.vue'
import ConfirmModal from '@/components/ConfirmModal.vue'
import { useAuthStore } from '@/stores/auth'
import { sendPushNotification } from '@/lib/supabase/notify'
import { decideProposal, getProposal } from '@/lib/supabase/proposals'
import { getProfile } from '@/lib/supabase/profiles'
import { listReferences, referenceFileUrl } from '@/lib/supabase/references'
import { listSupervisors } from '@/lib/supabase/supervisors'
import {
  CONCENTRATION_LABELS,
  type Profile,
  type Proposal,
  type ProposalReference,
  type Supervisor,
} from '@/lib/supabase/types'
import { formatDate } from '@/lib/format'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const id = route.params.id as string
const proposal = ref<Proposal | null>(null)
const student = ref<Profile | null>(null)
const references = ref<ProposalReference[]>([])
const supervisors = ref<Supervisor[]>([])
const loading = ref(true)
const busy = ref(false)
const error = ref('')

// Decision modals
const showApprove = ref(false)
const showRevise = ref(false)
const showReject = ref(false)

const submissionStage = ref('')
const supervisor1 = ref<string | null>(null)
const supervisor2 = ref<string | null>(null)
const notes = ref('')

const editable = computed(
  () => proposal.value?.status === 'submitted' || proposal.value?.status === 'under_review',
)

const shellTitle = computed(() => {
  if (student.value?.full_name) return `Tinjau: ${student.value.full_name}`
  return 'Tinjau Pengajuan'
})

async function load() {
  loading.value = true
  try {
    proposal.value = await getProposal(id)
    if (proposal.value) {
      ;[student.value, references.value, supervisors.value] = await Promise.all([
        getProfile(proposal.value.student_id),
        listReferences(proposal.value.id),
        listSupervisors(true),
      ])
      submissionStage.value = proposal.value.submission_stage ?? ''
      supervisor1.value = proposal.value.supervisor_1_id
      supervisor2.value = proposal.value.supervisor_2_id
    }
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
  if (!proposal.value || !auth.userId) return
  busy.value = true
  error.value = ''
  try {
    await decideProposal({
      id: proposal.value.id,
      status: 'approved',
      submissionStage: submissionStage.value || null,
      supervisor1Id: supervisor1.value,
      supervisor2Id: supervisor2.value,
      actorId: auth.userId,
    })
    await notify('Pengajuan Disetujui', 'Judul proposal Anda telah disetujui.')
    router.push({ name: 'kaprodi-dashboard' })
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Gagal menyetujui.'
  } finally {
    busy.value = false
    showApprove.value = false
  }
}

async function decide(status: 'revision_required' | 'rejected') {
  if (!proposal.value || !auth.userId) return
  busy.value = true
  error.value = ''
  try {
    await decideProposal({ id: proposal.value.id, status, notes: notes.value, actorId: auth.userId })
    await notify(
      status === 'rejected' ? 'Pengajuan Ditolak' : 'Perlu Revisi',
      notes.value || 'Silakan periksa catatan Kaprodi.',
    )
    router.push({ name: 'kaprodi-dashboard' })
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Gagal memproses keputusan.'
  } finally {
    busy.value = false
    showRevise.value = false
    showReject.value = false
  }
}

const modalInputClass =
  'w-full rounded-xl border border-secondary bg-surface px-3 py-2 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary'

onMounted(load)
</script>

<template>
  <AppShell :title="shellTitle" back back-to="kaprodi-dashboard">
    <div v-if="loading" class="space-y-4">
      <div
        v-for="i in 3"
        :key="i"
        class="h-40 animate-pulse rounded-2xl border border-secondary/20 bg-surface"
      />
    </div>

    <div v-else-if="proposal" class="space-y-5">
      <nav class="flex flex-wrap items-center gap-1.5 text-caption text-on-surface-variant" aria-label="Jejak navigasi">
        <button
          type="button"
          class="rounded-md px-1 py-0.5 transition-colors hover:bg-surface-container-low hover:text-primary"
          @click="router.push({ name: 'kaprodi-dashboard' })"
        >
          Beranda Kaprodi
        </button>
        <span aria-hidden="true">/</span>
        <span class="text-on-surface">Detail pengajuan</span>
      </nav>

      <!-- Status row -->
      <div class="flex items-center justify-between">
        <span class="text-label-sm text-on-surface-variant">
          Tanggal Pengajuan: {{ formatDate(proposal.submitted_at || proposal.created_at) }}
        </span>
        <StatusChip :status="proposal.status" size="sm" />
      </div>

      <!-- Student identity -->
      <section class="rounded-2xl border border-secondary bg-surface p-4">
        <h2 class="mb-3 flex items-center gap-2 text-headline-md text-primary">
          <User class="h-5 w-5 text-secondary" :stroke-width="2" /> Identitas Mahasiswa
        </h2>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <p class="text-label-sm text-on-surface-variant">Nama Mahasiswa</p>
            <p class="text-body-md font-medium text-on-surface">{{ student?.full_name || '—' }}</p>
          </div>
          <div>
            <p class="text-label-sm text-on-surface-variant">NIM</p>
            <p class="text-body-md font-medium text-on-surface">{{ student?.nim || '—' }}</p>
          </div>
          <div>
            <p class="text-label-sm text-on-surface-variant">Konsentrasi</p>
            <p class="text-body-md font-medium text-on-surface">
              {{ CONCENTRATION_LABELS[proposal.concentration] }}
            </p>
          </div>
          <div>
            <p class="text-label-sm text-on-surface-variant">Nomor Handphone</p>
            <p class="text-body-md font-medium text-on-surface">{{ student?.phone || '—' }}</p>
          </div>
        </div>
      </section>

      <!-- Proposal content -->
      <section class="rounded-2xl border border-secondary bg-surface p-4">
        <h2 class="mb-3 flex items-center gap-2 text-headline-md text-primary">
          <FileText class="h-5 w-5 text-secondary" :stroke-width="2" /> Detail Proposal
        </h2>
        <div class="space-y-4">
          <div>
            <p class="mb-1 text-label-sm text-on-surface-variant">Judul Penelitian</p>
            <p
              class="rounded-xl border border-outline-variant bg-surface-container-low p-3 text-body-md font-semibold text-on-surface"
            >
              {{ proposal.proposed_title }}
            </p>
          </div>
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <p class="mb-1 text-label-sm text-on-surface-variant">Tema Penelitian</p>
              <p class="text-body-md text-on-surface">{{ proposal.research_theme }}</p>
            </div>
            <div>
              <p class="mb-1 text-label-sm text-on-surface-variant">Lokasi Penelitian</p>
              <p class="flex items-center gap-1 text-body-md text-on-surface">
                <MapPin class="h-4 w-4 text-secondary" :stroke-width="1.75" />
                {{ proposal.research_location }}
              </p>
            </div>
          </div>
          <div>
            <p class="mb-1 text-label-sm text-on-surface-variant">Temuan Masalah</p>
            <div
              class="whitespace-pre-line rounded-xl border border-outline-variant bg-surface-container-low p-3 text-body-sm leading-relaxed text-on-surface"
            >
              {{ proposal.problem_statement }}
            </div>
          </div>
          <div>
            <p class="mb-1 text-label-sm text-on-surface-variant">Usulan Solusi</p>
            <div
              class="whitespace-pre-line rounded-xl border border-outline-variant bg-surface-container-low p-3 text-body-sm leading-relaxed text-on-surface"
            >
              {{ proposal.proposed_solution }}
            </div>
          </div>
          <div v-if="proposal.extra_answers?.software_plan">
            <p class="mb-1 text-label-sm text-on-surface-variant">Rencana Software/Aplikasi</p>
            <div
              class="whitespace-pre-line rounded-xl border border-outline-variant bg-surface-container-low p-3 text-body-sm leading-relaxed text-on-surface"
            >
              {{ proposal.extra_answers.software_plan }}
            </div>
          </div>
        </div>
      </section>

      <!-- References -->
      <section class="rounded-2xl border border-secondary bg-surface p-4">
        <h2 class="mb-3 flex items-center gap-2 text-headline-md text-primary">
          <BookMarked class="h-5 w-5 text-secondary" :stroke-width="2" />
          Daftar Referensi ({{ references.length }})
        </h2>
        <ul v-if="references.length" class="space-y-2">
          <li
            v-for="r in references"
            :key="r.id"
            class="flex items-start gap-3 rounded-xl border border-transparent p-2.5 transition-colors hover:border-outline-variant hover:bg-surface-container-low"
          >
            <FileText class="mt-0.5 h-5 w-5 shrink-0 text-error" :stroke-width="1.75" />
            <p class="flex-1 text-body-sm leading-tight text-on-surface">{{ r.citation_text }}</p>
            <a
              v-if="r.file_path"
              :href="referenceFileUrl(r.file_path)"
              target="_blank"
              rel="noopener"
              class="shrink-0 rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-variant/60 hover:text-primary"
              aria-label="Unduh berkas"
            >
              <Download class="h-5 w-5" :stroke-width="1.75" />
            </a>
          </li>
        </ul>
        <p v-else class="text-body-sm text-on-surface-variant">Tidak ada referensi terlampir.</p>
      </section>

      <!-- Print exports -->
      <section
        v-if="proposal.status !== 'draft'"
        class="rounded-2xl border border-secondary/30 bg-surface p-4"
      >
        <p class="text-body-md font-semibold text-primary">Cetak formulir</p>
        <p class="mt-1 text-body-sm text-on-surface-variant">
          Lampiran 1 mengikuti data pengajuan. Lampiran 2 (Form Judul) tersedia setelah disetujui.
        </p>
        <div class="mt-3 flex flex-wrap gap-2">
          <AppButton
            variant="ghost"
            size="sm"
            @click="router.push({ name: 'lampiran-satu', params: { id: proposal.id } })"
          >
            <FileDown class="h-4 w-4" :stroke-width="2" /> Cetak Lampiran 1
          </AppButton>
          <AppButton
            v-if="proposal.status === 'approved' || proposal.status === 'completed'"
            variant="tonal"
            size="sm"
            @click="router.push({ name: 'lampiran-form', params: { id: proposal.id } })"
          >
            <FileDown class="h-4 w-4" :stroke-width="2" /> Cetak Lampiran 2
          </AppButton>
        </div>
      </section>

      <!-- Decision context -->
      <section
        v-if="proposal.status === 'approved' || proposal.status === 'completed'"
        class="rounded-2xl border border-success/40 bg-secondary-container/40 p-4"
      >
        <p class="flex items-center gap-2 text-body-md font-semibold text-on-secondary-container">
          <CheckCircle2 class="h-5 w-5" :stroke-width="2" /> Telah Disetujui
        </p>
        <p class="mt-1 text-body-sm text-on-surface-variant">
          Tahap: {{ proposal.submission_stage || '—' }}
        </p>
      </section>

      <section
        v-if="proposal.revision_notes"
        class="rounded-2xl border border-secondary/30 bg-surface p-4"
      >
        <p class="flex items-center gap-2 text-body-md font-semibold text-primary">
          <Clock class="h-5 w-5 text-on-tertiary-container" :stroke-width="2" /> Catatan Kaprodi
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
      <div v-if="editable" class="flex gap-2">
        <AppButton variant="danger" block @click="showReject = true">
          <X class="h-5 w-5" :stroke-width="2" /> Tolak
        </AppButton>
        <AppButton variant="accent" block @click="showRevise = true">
          <RotateCcw class="h-5 w-5" :stroke-width="2" /> Revisi
        </AppButton>
        <AppButton block @click="showApprove = true">
          <Check class="h-5 w-5" :stroke-width="2" /> Setujui
        </AppButton>
      </div>
      <AppButton v-else variant="ghost" block @click="router.push({ name: 'kaprodi-dashboard' })">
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
        <div class="space-y-1">
          <label class="text-label-sm text-primary">Tahap Pengajuan</label>
          <input
            v-model="submissionStage"
            type="text"
            placeholder="mis. Tahap 1"
            :class="modalInputClass"
          />
        </div>
        <div class="space-y-1">
          <label class="text-label-sm text-primary">Pembimbing I</label>
          <select v-model="supervisor1" :class="modalInputClass">
            <option :value="null">— pilih —</option>
            <option v-for="s in supervisors" :key="s.id" :value="s.id">{{ s.full_name }}</option>
          </select>
        </div>
        <div class="space-y-1">
          <label class="text-label-sm text-primary">Pembimbing II</label>
          <select v-model="supervisor2" :class="modalInputClass">
            <option :value="null">— pilih —</option>
            <option v-for="s in supervisors" :key="s.id" :value="s.id">{{ s.full_name }}</option>
          </select>
        </div>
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
      <textarea
        v-model="notes"
        rows="4"
        placeholder="Catatan revisi untuk mahasiswa…"
        :class="modalInputClass"
      />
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
      <textarea
        v-model="notes"
        rows="4"
        placeholder="Alasan penolakan…"
        :class="modalInputClass"
      />
    </ConfirmModal>
  </AppShell>
</template>
