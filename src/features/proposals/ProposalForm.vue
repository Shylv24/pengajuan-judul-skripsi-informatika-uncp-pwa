<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Save, Send, ChevronDown, MapPin, Info } from 'lucide-vue-next'
import AppShell from '@/components/AppShell.vue'
import AppButton from '@/components/AppButton.vue'
import StatusChip from '@/components/StatusChip.vue'
import WordCountField from '@/components/WordCountField.vue'
import ConfirmModal from '@/components/ConfirmModal.vue'
import ReferenceManager from './ReferenceManager.vue'
import { useAuthStore } from '@/stores/auth'
import { useSyncStore } from '@/stores/sync'
import {
  getLocalDraft,
  saveLocalDraft,
  markSynced,
  deleteLocalDraft,
  type LocalDraft,
} from '@/lib/db'
import {
  getCurrentAcademicYearId,
  getProposalByClientId,
  submitProposal,
  upsertProposal,
} from '@/lib/supabase/proposals'
import { formatSupabaseError } from '@/lib/supabase/errors'
import { sendPushToRole } from '@/lib/supabase/notify'
import {
  CONCENTRATION_LABELS,
  type Concentration,
  type Proposal,
  type ProposalStatus,
} from '@/lib/supabase/types'
import { MIN_PROBLEM_WORDS, MIN_SOLUTION_WORDS, wordCount } from '@/lib/wordCount'
import { isUuid } from '@/lib/uuid'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const sync = useSyncStore()

const clientId = route.params.clientId as string
const serverId = ref<string | null>(null)
const status = ref<ProposalStatus>('draft')
const loading = ref(true)
const saving = ref(false)
const submitting = ref(false)
const message = ref('')
const messageType = ref<'error' | 'success'>('error')
const showSubmit = ref(false)

const form = reactive({
  academic_year_id: null as string | null,
  concentration: null as Concentration | null,
  proposed_title: '',
  research_theme: '',
  research_location: '',
  problem_statement: '',
  proposed_solution: '',
})

const editable = computed(() => status.value === 'draft' || status.value === 'revision_required')

const concentrationOptions = Object.entries(CONCENTRATION_LABELS) as [Concentration, string][]

const canSubmit = computed(
  () =>
    editable.value &&
    !!form.concentration &&
    form.proposed_title.trim().length > 0 &&
    form.research_theme.trim().length > 0 &&
    form.research_location.trim().length > 0 &&
    wordCount(form.problem_statement) >= MIN_PROBLEM_WORDS &&
    wordCount(form.proposed_solution) >= MIN_SOLUTION_WORDS,
)

function hydrate(p: Proposal) {
  serverId.value = p.id
  status.value = p.status
  form.academic_year_id = p.academic_year_id
  form.concentration = p.concentration
  form.proposed_title = p.proposed_title
  form.research_theme = p.research_theme
  form.research_location = p.research_location
  form.problem_statement = p.problem_statement
  form.proposed_solution = p.proposed_solution
}

function hydrateLocal(d: LocalDraft) {
  status.value = d.status
  form.academic_year_id = d.academic_year_id
  form.concentration = d.concentration
  form.proposed_title = d.proposed_title
  form.research_theme = d.research_theme
  form.research_location = d.research_location
  form.problem_statement = d.problem_statement
  form.proposed_solution = d.proposed_solution
}

async function load() {
  loading.value = true
  try {
    if (!isUuid(clientId)) {
      router.replace({ name: 'proposal-form', params: { clientId: crypto.randomUUID() } })
      return
    }

    const local = await getLocalDraft(clientId)
    let server: Proposal | null = null
    if (navigator.onLine) {
      try {
        server = await getProposalByClientId(clientId)
      } catch {
        server = null
      }
    }

    if (server && local) {
      const serverNewer = new Date(server.updated_at) >= new Date(local.updated_at)
      const localIncomplete =
        local.dirty &&
        (wordCount(local.problem_statement) < MIN_PROBLEM_WORDS ||
          wordCount(local.proposed_solution) < MIN_SOLUTION_WORDS)
      const serverComplete =
        wordCount(server.problem_statement) >= MIN_PROBLEM_WORDS &&
        wordCount(server.proposed_solution) >= MIN_SOLUTION_WORDS

      if (serverNewer || (localIncomplete && serverComplete)) {
        hydrate(server)
      } else {
        hydrateLocal(local)
        serverId.value = server.id
      }
    } else if (server) {
      hydrate(server)
    } else if (local) {
      hydrateLocal(local)
    }

    if (!form.academic_year_id && navigator.onLine) {
      form.academic_year_id = await getCurrentAcademicYearId()
    }
  } finally {
    loading.value = false
  }
}

function buildLocalDraft(dirty: boolean): LocalDraft {
  return {
    client_id: clientId,
    student_id: auth.userId as string,
    academic_year_id: form.academic_year_id,
    concentration: form.concentration,
    research_theme: form.research_theme,
    research_location: form.research_location,
    proposed_title: form.proposed_title,
    problem_statement: form.problem_statement,
    proposed_solution: form.proposed_solution,
    status: status.value,
    dirty,
    updated_at: new Date().toISOString(),
  }
}

async function saveDraft(silent = false): Promise<boolean> {
  if (!auth.userId) return false
  saving.value = true
  message.value = ''
  try {
    await saveLocalDraft(buildLocalDraft(true))
    await sync.refreshPending()

    if (!navigator.onLine) {
      if (!silent) {
        messageType.value = 'success'
        message.value = 'Draf tersimpan di perangkat (offline).'
      }
      return true
    }

    if (!form.academic_year_id) {
      form.academic_year_id = await getCurrentAcademicYearId()
    }
    if (!form.academic_year_id) {
      throw new Error('Tahun akademik tidak ditemukan. Hubungi admin prodi.')
    }
    if (!form.concentration) {
      throw new Error('Pilih konsentrasi penelitian terlebih dahulu.')
    }

    const saved = await upsertProposal({
      client_id: clientId,
      student_id: auth.userId,
      academic_year_id: form.academic_year_id,
      concentration: form.concentration,
      research_theme: form.research_theme,
      research_location: form.research_location,
      proposed_title: form.proposed_title,
      problem_statement: form.problem_statement,
      proposed_solution: form.proposed_solution,
      status: status.value === 'revision_required' ? 'revision_required' : 'draft',
    })
    serverId.value = saved.id
    await markSynced(clientId)
    await sync.refreshPending()

    if (!silent) {
      messageType.value = 'success'
      message.value = 'Draf tersimpan.'
    }
    return true
  } catch (e) {
    messageType.value = 'error'
    message.value = formatSupabaseError(e)
    return false
  } finally {
    saving.value = false
  }
}

async function doSubmit() {
  showSubmit.value = false
  if (!navigator.onLine) {
    messageType.value = 'error'
    message.value = 'Pengiriman memerlukan koneksi internet.'
    return
  }
  submitting.value = true
  message.value = ''
  try {
    const ok = await saveDraft(true)
    if (!ok || !serverId.value) throw new Error('Gagal menyimpan sebelum mengirim.')
    const submitted = await submitProposal(serverId.value)
    status.value = submitted.status
    await deleteLocalDraft(clientId)
    await sync.refreshPending()
    // Best-effort: alert Kaprodi of a new submission (in-app queue is primary).
    try {
      await sendPushToRole({
        role: 'kaprodi',
        title: 'Pengajuan Baru',
        body: `"${submitted.proposed_title || 'Judul proposal'}" menunggu tinjauan.`,
        url: '/kaprodi',
      })
    } catch {
      // Ignore push failures — Kaprodi still sees the item in the review queue.
    }
    router.push({ name: 'student-dashboard' })
  } catch (e) {
    messageType.value = 'error'
    message.value = formatSupabaseError(e)
  } finally {
    submitting.value = false
  }
}

const inputClass =
  'h-12 w-full rounded-xl border border-secondary bg-surface px-4 text-body-sm text-on-surface transition-all placeholder:text-outline-variant focus:border-secondary focus:ring-2 focus:ring-secondary disabled:opacity-70'

onMounted(load)
</script>

<template>
  <AppShell
    title="Formulir Pengajuan Judul"
    subtitle="Sesuai Lampiran 1 — Prodi Informatika"
    back
    back-to="student-dashboard"
  >
    <div v-if="loading" class="space-y-4">
      <div
        v-for="i in 4"
        :key="i"
        class="h-16 animate-pulse rounded-xl border border-secondary/20 bg-surface"
      />
    </div>

    <form v-else class="space-y-5" @submit.prevent>
      <div class="flex items-center justify-between">
        <StatusChip :status="status" />
        <span v-if="!editable" class="text-caption text-on-surface-variant">Hanya dapat dilihat</span>
      </div>

      <!-- Info banner -->
      <section
        class="flex items-start gap-3 rounded-xl border border-secondary bg-surface-container-low p-4"
      >
        <Info class="mt-0.5 h-5 w-5 shrink-0 text-secondary" :stroke-width="2" />
        <div>
          <p class="text-label-sm uppercase tracking-wider text-on-surface-variant">Informasi Form</p>
          <p class="mt-0.5 text-body-sm text-on-surface">
            Pastikan data sesuai pedoman penulisan skripsi. Kolom bertanda
            <span class="text-error">*</span> wajib diisi.
          </p>
        </div>
      </section>

      <div
        v-if="status === 'revision_required'"
        class="rounded-xl bg-tertiary-fixed-dim/25 px-4 py-3 text-body-sm text-on-tertiary-fixed-variant"
      >
        Kaprodi meminta revisi. Perbaiki lalu kirim ulang.
      </div>

      <!-- Konsentrasi -->
      <div class="space-y-1.5">
        <label class="flex items-center gap-1 text-label-sm text-primary">
          Konsentrasi Penelitian <span class="text-error">*</span>
        </label>
        <div class="relative">
          <select
            v-model="form.concentration"
            :disabled="!editable"
            class="h-12 w-full appearance-none rounded-xl border border-secondary bg-surface px-4 pr-11 text-body-sm text-on-surface transition-all focus:border-secondary focus:ring-2 focus:ring-secondary disabled:opacity-70"
          >
            <option :value="null" disabled>Pilih konsentrasi</option>
            <option v-for="[val, label] in concentrationOptions" :key="val" :value="val">
              {{ label }}
            </option>
          </select>
          <ChevronDown
            class="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-secondary"
            :stroke-width="2"
          />
        </div>
      </div>

      <!-- Judul -->
      <div class="space-y-1.5">
        <label class="flex items-center gap-1 text-label-sm text-primary">
          Rencana Judul Penelitian <span class="text-error">*</span>
        </label>
        <textarea
          v-model="form.proposed_title"
          :disabled="!editable"
          rows="3"
          placeholder="Contoh: Analisis Sentimen Pengguna Aplikasi Media Sosial Menggunakan Algoritma…"
          class="w-full rounded-xl border border-secondary bg-surface px-4 py-3 text-body-md text-on-surface transition-all placeholder:text-outline-variant focus:border-secondary focus:ring-2 focus:ring-secondary disabled:opacity-70"
        />
      </div>

      <!-- Tema & Lokasi -->
      <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div class="space-y-1.5">
          <label class="text-label-sm text-primary">Tema Pokok Penelitian</label>
          <input
            v-model="form.research_theme"
            :disabled="!editable"
            type="text"
            placeholder="E-Government / Health-Tech"
            :class="inputClass"
          />
        </div>
        <div class="space-y-1.5">
          <label class="text-label-sm text-primary">Tempat Penelitian</label>
          <div class="relative">
            <MapPin
              class="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-secondary"
              :stroke-width="1.75"
            />
            <input
              v-model="form.research_location"
              :disabled="!editable"
              type="text"
              placeholder="Kota / Instansi"
              class="h-12 w-full rounded-xl border border-secondary bg-surface pl-11 pr-4 text-body-sm text-on-surface transition-all placeholder:text-outline-variant focus:border-secondary focus:ring-2 focus:ring-secondary disabled:opacity-70"
            />
          </div>
        </div>
      </div>

      <!-- Temuan Masalah -->
      <WordCountField
        v-model="form.problem_statement"
        label="Temuan Masalah"
        :min-words="MIN_PROBLEM_WORDS"
        :rows="10"
        placeholder="Uraikan fenomena atau masalah yang ditemukan di lapangan (minimal 300 kata)…"
        hint="Masalah harus didukung dengan data awal atau observasi nyata."
      />

      <!-- Usulan Solusi -->
      <WordCountField
        v-model="form.proposed_solution"
        label="Usulan Solusi & Tahapan Penelitian"
        :min-words="MIN_SOLUTION_WORDS"
        :rows="8"
        placeholder="Jelaskan metode/pendekatan dan tahapan penelitian (minimal 200 kata)…"
        hint="Sertakan metode dan langkah penyelesaian secara ringkas."
      />

      <!-- Referensi -->
      <div class="border-t border-secondary/20 pt-5">
        <ReferenceManager :proposal-id="serverId" :editable="editable" />
      </div>

      <p
        v-if="message"
        class="rounded-xl px-4 py-3 text-body-sm"
        :class="
          messageType === 'error'
            ? 'bg-error-container text-on-error-container'
            : 'bg-secondary-container text-on-secondary-container'
        "
        role="status"
      >
        {{ message }}
      </p>
    </form>

    <template #actions>
      <div v-if="editable" class="flex gap-3">
        <AppButton variant="ghost" block :loading="saving" @click="saveDraft(false)">
          <Save class="h-5 w-5" :stroke-width="1.75" /> Simpan Draf
        </AppButton>
        <AppButton block :disabled="!canSubmit" :loading="submitting" @click="showSubmit = true">
          <Send class="h-5 w-5" :stroke-width="1.75" /> Kirim
        </AppButton>
      </div>
      <AppButton v-else variant="ghost" block @click="router.push({ name: 'student-dashboard' })">
        Kembali ke Beranda
      </AppButton>
    </template>

    <ConfirmModal
      :open="showSubmit"
      title="Kirim Pengajuan?"
      confirm-label="Ya, Kirim"
      :loading="submitting"
      @confirm="doSubmit"
      @cancel="showSubmit = false"
    >
      Setelah dikirim, pengajuan tidak dapat diubah sampai Kaprodi memberi keputusan. Pastikan data
      sudah benar.
    </ConfirmModal>
  </AppShell>
</template>
