<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Save, Send, Info } from 'lucide-vue-next'
import AppShell from '@/components/AppShell.vue'
import AppButton from '@/components/AppButton.vue'
import AppSelect from '@/components/AppSelect.vue'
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
  getCurrentAcademicPeriodId,
  getCurrentAcademicYearId,
  getProposalByClientId,
  submitProposal,
  upsertProposal,
} from '@/lib/supabase/proposals'
import { listActiveFormFields } from '@/lib/supabase/formFields'
import { listResearchThemes } from '@/lib/supabase/researchThemes'
import { listReferences } from '@/lib/supabase/references'
import { formatSupabaseError } from '@/lib/supabase/errors'
import { sendPushToRole } from '@/lib/supabase/notify'
import {
  getFieldValue,
  setFieldValue,
  validateFormFields,
  type ProposalFormValues,
} from '@/lib/formValidation'
import { FALLBACK_FORM_FIELDS } from './formFieldDefaults'
import {
  CONCENTRATION_LABELS,
  type Concentration,
  type FormField,
  type Proposal,
  type ProposalStatus,
  type ResearchTheme,
} from '@/lib/supabase/types'
import { wordCount, MIN_PROBLEM_WORDS, MIN_SOLUTION_WORDS } from '@/lib/wordCount'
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
const formFields = ref<FormField[]>([])
const referenceCount = ref(0)
const academicYearId = ref<string | null>(null)
const academicPeriodId = ref<string | null>(null)
const themeOptions = ref<ResearchTheme[]>([])
const themesLoading = ref(false)

const form = reactive<ProposalFormValues>({
  concentration: null,
  proposed_title: '',
  research_theme: '',
  research_location: '',
  problem_statement: '',
  proposed_solution: '',
  extra_answers: {},
})

const editable = computed(() => status.value === 'draft' || status.value === 'revision_required')
const concentrationOptions = Object.entries(CONCENTRATION_LABELS) as [Concentration, string][]
const inputFields = computed(() => formFields.value.filter((f) => f.field_type !== 'references'))
const referencesField = computed(() => formFields.value.find((f) => f.field_type === 'references'))
const themeTitles = computed(() => themeOptions.value.map((t) => t.title))
const themeStillValid = computed(
  () => !form.research_theme || themeTitles.value.includes(form.research_theme),
)
const concentrationSelectOptions = computed(() =>
  concentrationOptions.map(([val, label]) => ({ value: val, label })),
)

const themeSelectPlaceholder = computed(() => {
  if (!form.concentration) return 'Pilih konsentrasi terlebih dahulu'
  if (themesLoading.value) return 'Memuat tema…'
  return 'Pilih tema pokok penelitian'
})

const themeSelectOptions = computed(() => {
  const opts = themeOptions.value.map((t) => ({ value: t.title, label: t.title }))
  if (form.research_theme && !themeStillValid.value) {
    opts.unshift({
      value: form.research_theme,
      label: `${form.research_theme} (tema lama)`,
    })
  }
  return opts
})

function customSelectOptions(field: FormField) {
  return (field.options ?? []).map((o) => ({ value: o.value, label: o.label }))
}

const canSubmit = computed(
  () =>
    editable.value &&
    validateFormFields(formFields.value, form, referenceCount.value) === null,
)

async function refreshThemes() {
  if (!form.concentration) {
    themeOptions.value = []
    return
  }
  themesLoading.value = true
  try {
    const yearId = academicYearId.value ?? (await getCurrentAcademicYearId())
    academicYearId.value = yearId
    if (!yearId) {
      themeOptions.value = []
      return
    }
    themeOptions.value = await listResearchThemes({
      academicYearId: yearId,
      concentration: form.concentration,
      activeOnly: true,
    })
    if (form.research_theme && !themeTitles.value.includes(form.research_theme)) {
      // Keep legacy free-text value visible as selected option until student changes it.
    }
  } catch {
    themeOptions.value = []
  } finally {
    themesLoading.value = false
  }
}

function onConcentrationChange() {
  if (form.research_theme && !themeTitles.value.includes(form.research_theme)) {
    form.research_theme = ''
  }
  void refreshThemes().then(() => {
    if (form.research_theme && !themeTitles.value.includes(form.research_theme)) {
      form.research_theme = ''
    }
  })
}

function hydrate(p: Proposal) {
  serverId.value = p.id
  status.value = p.status
  form.concentration = p.concentration
  form.proposed_title = p.proposed_title
  form.research_theme = p.research_theme
  form.research_location = p.research_location
  form.problem_statement = p.problem_statement
  form.proposed_solution = p.proposed_solution
  form.extra_answers = { ...(p.extra_answers ?? {}) }
}

function hydrateLocal(d: LocalDraft) {
  status.value = d.status
  form.concentration = d.concentration
  form.proposed_title = d.proposed_title
  form.research_theme = d.research_theme
  form.research_location = d.research_location
  form.problem_statement = d.problem_statement
  form.proposed_solution = d.proposed_solution
  form.extra_answers = { ...(d.extra_answers ?? {}) }
}

async function refreshReferenceCount() {
  if (!serverId.value) {
    referenceCount.value = 0
    return
  }
  try {
    referenceCount.value = (await listReferences(serverId.value)).length
  } catch {
    referenceCount.value = 0
  }
}

async function load() {
  loading.value = true
  try {
    if (!isUuid(clientId)) {
      router.replace({ name: 'proposal-form', params: { clientId: crypto.randomUUID() } })
      return
    }

    const loaded = await listActiveFormFields().catch(() => [] as FormField[])
    formFields.value = loaded.length ? loaded : FALLBACK_FORM_FIELDS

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
      // Read min word thresholds from loaded form fields (admin-configurable),
      // falling back to legacy constants when fields are unavailable.
      const problemField = formFields.value.find((f) => f.proposal_column === 'problem_statement')
      const solutionField = formFields.value.find((f) => f.proposal_column === 'proposed_solution')
      const minProblem = problemField?.min_words ?? MIN_PROBLEM_WORDS
      const minSolution = solutionField?.min_words ?? MIN_SOLUTION_WORDS
      const localIncomplete =
        local.dirty &&
        (wordCount(local.problem_statement) < minProblem || wordCount(local.proposed_solution) < minSolution)
      const serverComplete =
        wordCount(server.problem_statement) >= minProblem && wordCount(server.proposed_solution) >= minSolution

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

    await refreshReferenceCount()
    if (!form.concentration && auth.profile?.concentration) {
      form.concentration = auth.profile.concentration
    }
    academicYearId.value = await getCurrentAcademicYearId().catch(() => null)
    academicPeriodId.value = await getCurrentAcademicPeriodId().catch(() => null)
    await refreshThemes()
  } finally {
    loading.value = false
  }
}

function buildLocalDraft(dirty: boolean): LocalDraft {
  return {
    client_id: clientId,
    student_id: auth.userId as string,
    academic_year_id: academicYearId.value,
    academic_period_id: academicPeriodId.value,
    concentration: form.concentration as Concentration | null,
    research_theme: form.research_theme,
    research_location: form.research_location,
    proposed_title: form.proposed_title,
    problem_statement: form.problem_statement,
    proposed_solution: form.proposed_solution,
    extra_answers: { ...form.extra_answers },
    status: status.value,
    dirty,
    updated_at: new Date().toISOString(),
  }
}

async function saveDraft(silent = false): Promise<boolean> {
  if (!auth.userId) return false
  if (!editable.value) {
    if (!silent) {
      messageType.value = 'error'
      message.value = 'Pengajuan yang sudah dikirim tidak dapat diubah.'
    }
    return false
  }
  saving.value = true
  message.value = ''
  try {
    const [yearId, periodId] = await Promise.all([
      getCurrentAcademicYearId().catch(() => null),
      getCurrentAcademicPeriodId().catch(() => null),
    ])
    const draft = buildLocalDraft(true)
    draft.academic_year_id = yearId
    draft.academic_period_id = periodId
    await saveLocalDraft(draft)
    await sync.refreshPending()

    if (!navigator.onLine) {
      if (!silent) {
        messageType.value = 'success'
        message.value = 'Draf tersimpan di perangkat (offline).'
      }
      return true
    }

    if (!periodId) throw new Error('Semester berjalan belum diatur. Hubungi admin prodi.')
    if (!yearId) throw new Error('Tahun akademik tidak ditemukan. Hubungi admin prodi.')
    if (!form.concentration) throw new Error('Pilih konsentrasi penelitian terlebih dahulu.')

    const saved = await upsertProposal({
      client_id: clientId,
      student_id: auth.userId,
      academic_year_id: yearId,
      academic_period_id: periodId,
      concentration: form.concentration as Concentration,
      research_theme: form.research_theme,
      research_location: form.research_location,
      proposed_title: form.proposed_title,
      problem_statement: form.problem_statement,
      proposed_solution: form.proposed_solution,
      extra_answers: { ...form.extra_answers },
      status: status.value === 'revision_required' ? 'revision_required' : 'draft',
    })
    serverId.value = saved.id
    await markSynced(clientId)
    await sync.refreshPending()
    await refreshReferenceCount()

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
  await refreshReferenceCount()
  const validationError = validateFormFields(formFields.value, form, referenceCount.value)
  if (validationError) {
    messageType.value = 'error'
    message.value = validationError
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
    try {
      await sendPushToRole({
        role: 'kaprodi',
        title: 'Pengajuan Baru',
        body: `"${submitted.proposed_title || 'Judul skripsi'}" menunggu tinjauan.`,
        url: '/kaprodi',
        event: 'proposal_submitted',
        proposalId: serverId.value,
      })
    } catch {
      // Ignore push failures.
    }
    router.push({ name: 'student-dashboard' })
  } catch (e) {
    messageType.value = 'error'
    message.value = formatSupabaseError(e)
  } finally {
    submitting.value = false
  }
}

function fieldModel(field: FormField): string {
  return getFieldValue(field, form)
}

function onFieldInput(field: FormField, value: string) {
  setFieldValue(field, form, value)
}

const inputClass =
  'h-12 w-full rounded-xl border border-secondary bg-surface px-4 text-body-sm text-on-surface transition-all placeholder:text-outline-variant focus:border-secondary focus:ring-2 focus:ring-secondary disabled:cursor-not-allowed disabled:bg-surface-container-low disabled:opacity-70'

watch(
  () => form.concentration,
  () => {
    void refreshThemes()
  },
)

onMounted(load)
</script>

<template>
  <AppShell
    title="Formulir Pengajuan Judul"
    subtitle="Sesuai Lampiran 1 — Prodi Informatika"
    back
    back-to="student-dashboard"
  >
    <div
      v-if="loading"
      class="space-y-4"
    >
      <div
        v-for="i in 4"
        :key="i"
        class="h-16 animate-pulse rounded-xl border border-secondary/20 bg-surface"
      />
    </div>

    <form
      v-else
      class="space-y-5"
      @submit.prevent
    >
      <div class="flex items-center justify-between">
        <StatusChip :status="status" />
        <span
          v-if="!editable"
          class="text-caption text-on-surface-variant"
        >Hanya dapat dilihat</span>
      </div>

      <section
        class="flex items-start gap-3 rounded-xl border border-secondary bg-surface-container-low p-4"
      >
        <Info
          class="mt-0.5 h-5 w-5 shrink-0 text-secondary"
          :stroke-width="2"
        />
        <div>
          <p class="text-label-sm uppercase tracking-wider text-on-surface-variant">
            Informasi Form
          </p>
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

      <div class="space-y-1.5">
        <label class="flex items-center gap-1 text-label-sm text-primary">
          Konsentrasi Penelitian <span class="text-error">*</span>
        </label>
        <AppSelect
          v-model="form.concentration"
          :options="concentrationSelectOptions"
          placeholder="Pilih konsentrasi"
          :disabled="!editable"
          @update:model-value="onConcentrationChange"
        />
      </div>

      <template
        v-for="field in inputFields"
        :key="field.id"
      >
        <WordCountField
          v-if="field.field_type === 'long_text' && field.min_words"
          :model-value="fieldModel(field)"
          :label="field.label"
          :min-words="field.min_words"
          :rows="field.field_key === 'problem_statement' ? 10 : 8"
          :disabled="!editable"
          :placeholder="field.help_text || undefined"
          :hint="field.help_text || undefined"
          @update:model-value="onFieldInput(field, $event)"
        />

        <div
          v-else-if="field.field_type === 'long_text'"
          class="space-y-1.5"
        >
          <label class="flex items-center gap-1 text-label-sm text-primary">
            {{ field.label }}
            <span
              v-if="field.required"
              class="text-error"
            >*</span>
          </label>
          <textarea
            :value="fieldModel(field)"
            :disabled="!editable"
            rows="6"
            :placeholder="field.help_text || undefined"
            class="scrollbar-hide w-full rounded-xl border border-secondary bg-surface px-4 py-3 text-body-sm leading-relaxed text-on-surface transition-all focus:border-secondary focus:ring-2 focus:ring-secondary disabled:cursor-not-allowed disabled:bg-surface-container-low disabled:opacity-70"
            @input="onFieldInput(field, ($event.target as HTMLTextAreaElement).value)"
          />
          <p
            v-if="field.help_text"
            class="text-caption italic text-on-surface-variant"
          >
            {{ field.help_text }}
          </p>
        </div>

        <div
          v-else-if="field.field_type === 'theme_select'"
          class="space-y-1.5"
        >
          <label class="flex items-center gap-1 text-label-sm text-primary">
            {{ field.label }}
            <span
              v-if="field.required"
              class="text-error"
            >*</span>
          </label>
          <AppSelect
            :model-value="fieldModel(field) || null"
            :options="themeSelectOptions"
            :placeholder="themeSelectPlaceholder"
            :disabled="!editable || !form.concentration || themesLoading"
            @update:model-value="onFieldInput(field, String($event ?? ''))"
          />
          <p class="text-caption text-on-surface-variant">
            {{ field.help_text || 'Berdasarkan edaran tema skripsi prodi untuk konsentrasi Anda.' }}
          </p>
          <p
            v-if="form.concentration && !themesLoading && themeOptions.length === 0"
            class="text-caption text-error"
          >
            Belum ada tema aktif untuk konsentrasi ini. Hubungi admin prodi.
          </p>
        </div>

        <div
          v-else-if="field.field_type === 'short_text'"
          class="space-y-1.5"
        >
          <label class="flex items-center gap-1 text-label-sm text-primary">
            {{ field.label }}
            <span
              v-if="field.required"
              class="text-error"
            >*</span>
          </label>
          <textarea
            v-if="field.field_key === 'proposed_title'"
            :value="fieldModel(field)"
            :disabled="!editable"
            rows="3"
            :placeholder="field.help_text || undefined"
            class="w-full rounded-xl border border-secondary bg-surface px-4 py-3 text-body-md text-on-surface transition-all placeholder:text-outline-variant focus:border-secondary focus:ring-2 focus:ring-secondary disabled:cursor-not-allowed disabled:bg-surface-container-low disabled:opacity-70"
            @input="onFieldInput(field, ($event.target as HTMLTextAreaElement).value)"
          />
          <input
            v-else
            :value="fieldModel(field)"
            :disabled="!editable"
            type="text"
            :placeholder="field.help_text || undefined"
            :class="inputClass"
            @input="onFieldInput(field, ($event.target as HTMLInputElement).value)"
          >
          <p
            v-if="field.help_text"
            class="text-caption italic text-on-surface-variant"
          >
            {{ field.help_text }}
          </p>
        </div>

        <div
          v-else-if="field.field_type === 'select'"
          class="space-y-1.5"
        >
          <label class="flex items-center gap-1 text-label-sm text-primary">
            {{ field.label }}
            <span
              v-if="field.required"
              class="text-error"
            >*</span>
          </label>
          <AppSelect
            :model-value="fieldModel(field) || null"
            :options="customSelectOptions(field)"
            placeholder="Pilih…"
            :disabled="!editable"
            @update:model-value="onFieldInput(field, String($event ?? ''))"
          />
        </div>
      </template>

      <div
        v-if="referencesField"
        class="border-t border-secondary/20 pt-5"
      >
        <p class="mb-2 text-label-sm text-primary">
          {{ referencesField.label }}
          <span
            v-if="referencesField.required"
            class="text-error"
          >*</span>
        </p>
        <p
          v-if="referencesField.help_text"
          class="mb-3 text-caption text-on-surface-variant"
        >
          {{ referencesField.help_text }}
        </p>
        <ReferenceManager
          :proposal-id="serverId"
          :editable="editable"
          @updated="refreshReferenceCount"
        />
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
      <div
        v-if="editable"
        class="flex gap-3"
      >
        <AppButton
          variant="ghost"
          block
          :loading="saving"
          @click="saveDraft(false)"
        >
          <Save
            class="h-5 w-5"
            :stroke-width="1.75"
          /> Simpan Draf
        </AppButton>
        <AppButton
          block
          :disabled="!canSubmit"
          :loading="submitting"
          @click="showSubmit = true"
        >
          <Send
            class="h-5 w-5"
            :stroke-width="1.75"
          /> Kirim
        </AppButton>
      </div>
      <AppButton
        v-else
        variant="ghost"
        block
        @click="router.push({ name: 'student-dashboard' })"
      >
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
