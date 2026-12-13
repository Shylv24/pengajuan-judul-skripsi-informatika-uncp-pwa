<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, toRaw, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import { Save, Send } from 'lucide-vue-next'
import AppShell from '@/components/AppShell.vue'
import AppButton from '@/components/AppButton.vue'
import AppDisclosure from '@/components/AppDisclosure.vue'
import AppSelect from '@/components/AppSelect.vue'
import StatusChip from '@/components/StatusChip.vue'
import WordCountField from '@/components/WordCountField.vue'
import ConfirmModal from '@/components/ConfirmModal.vue'
import ReferenceManager from './ReferenceManager.vue'
import { useAuthStore } from '@/stores/auth'
import { useSyncStore } from '@/stores/sync'
import { getLocalDraft, saveLocalDraft, deleteLocalDraft, recordDraftSync, type LocalDraft } from '@/lib/db'
import {
  getCurrentAcademicPeriod,
  getProposalByClientId,
  submitProposal,
} from '@/lib/supabase/proposals'
import { listActiveFormFields } from '@/lib/supabase/formFields'
import { listResearchThemes } from '@/lib/supabase/researchThemes'
import { listReferences, recheckDocumentReferences } from '@/lib/supabase/references'
import { formatSupabaseError } from '@/lib/supabase/errors'
import { sendPushToRole } from '@/lib/supabase/notify'
import {
  getFieldValue,
  getFormFieldErrors,
  setFieldValue,
  type ProposalFormValues,
} from '@/lib/formValidation'
import { FALLBACK_FORM_FIELDS } from './formFieldDefaults'
import {
  CONCENTRATION_LABELS,
  type Concentration,
  type FormField,
  type Proposal,
  type ProposalReference,
  type ProposalStatus,
  type ResearchTheme,
} from '@/lib/supabase/types'
import { isUuid } from '@/lib/uuid'
import { useStudentProposalsStore } from '@/stores/studentProposals'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const sync = useSyncStore()
const studentProposals = useStudentProposalsStore()

const clientId = route.params.clientId as string
const serverId = ref<string | null>(null)
const status = ref<ProposalStatus>('draft')
const loading = ref(true)
const saving = ref(false)
const submitting = ref(false)
const message = ref('')
const showSubmit = ref(false)
const showDiscard = ref(false)
const showErrors = ref(false)
const errorSummary = ref<HTMLElement | null>(null)
const draftNotice = ref('')
const loadError = ref('')
const revisionNotes = ref<string | null>(null)
const recovery = ref<LocalDraft | null>(null)
let serverVersion: string | undefined
let saveTimer: ReturnType<typeof setTimeout> | undefined
let hasUnsavedChanges = false
let themeRequest = 0
const formFields = ref<FormField[]>([])
const referenceCount = ref(0)
const referenceBusy = ref(false)
const recheckingReferences = ref(false)
const referenceCheckErrors = ref<Record<string, string>>({})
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

const editable = computed(() => !recovery.value && (status.value === 'draft' || status.value === 'revision_required'))
const controlsDisabled = computed(() => !editable.value || saving.value || submitting.value)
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

const fieldErrors = computed(() => getFormFieldErrors(formFields.value, form, referenceCount.value))
const visibleErrors = computed(() => showErrors.value ? fieldErrors.value : {})
const concentrationLabel = computed(() => form.concentration ? CONCENTRATION_LABELS[form.concentration] : '')
const recoveryText = computed(() => recovery.value ? [
  recovery.value.concentration && CONCENTRATION_LABELS[recovery.value.concentration],
  ...inputFields.value.map((field) => `${field.label}\n${getFieldValue(field, { ...recovery.value!, extra_answers: recovery.value!.extra_answers ?? {} })}`),
].filter(Boolean).join('\n\n') : '')

async function refreshThemes() {
  const request = ++themeRequest
  const concentration = form.concentration
  const yearId = academicYearId.value
  if (!concentration || !yearId || !navigator.onLine) {
    themeOptions.value = []
    themesLoading.value = false
    return
  }
  themesLoading.value = true
  try {
    const options = await listResearchThemes({
      academicYearId: yearId,
      concentration,
      activeOnly: true,
    })
    if (request === themeRequest) themeOptions.value = options
  } catch {
    if (request === themeRequest) themeOptions.value = []
  } finally {
    if (request === themeRequest) themesLoading.value = false
  }
}

function onConcentrationChange(next: string | number | null) {
  const normalized = (next || null) as Concentration | null
  if (normalized === form.concentration) return
  form.concentration = normalized
  form.research_theme = ''
}

function hydrate(p: Proposal) {
  serverId.value = p.id
  serverVersion = p.updated_at
  status.value = p.status
  revisionNotes.value = p.revision_notes
  academicYearId.value = p.academic_year_id
  academicPeriodId.value = p.academic_period_id ?? null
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
  serverId.value = d.server_id ?? null
  serverVersion = d.server_version
  academicYearId.value = d.academic_year_id
  academicPeriodId.value = d.academic_period_id
  form.concentration = d.concentration
  form.proposed_title = d.proposed_title
  form.research_theme = d.research_theme
  form.research_location = d.research_location
  form.problem_statement = d.problem_statement
  form.proposed_solution = d.proposed_solution
  form.extra_answers = { ...(d.extra_answers ?? {}) }
}

async function refreshReferenceCount(): Promise<ProposalReference[]> {
  const rows = serverId.value ? await listReferences(serverId.value) : []
  referenceCount.value = rows.length
  return rows
}

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    if (!isUuid(clientId)) {
      router.replace({ name: 'proposal-form', params: { clientId: crypto.randomUUID() } })
      return
    }

    const stored = await getLocalDraft(clientId)
    const local = stored?.student_id === auth.userId ? stored : undefined
    const [loaded, server, period] = navigator.onLine ? await Promise.all([
      listActiveFormFields().catch(() => null),
      getProposalByClientId(clientId).catch((error: unknown) => {
        if (!local) throw error
        return null
      }),
      getCurrentAcademicPeriod().catch(() => null),
    ]) : [null, null, null]
    formFields.value = loaded ?? local?.form_fields ?? FALLBACK_FORM_FIELDS

    const conflict = local?.conflict || (server && local?.dirty && (
      local.server_version !== server.updated_at || !['draft', 'revision_required'].includes(server.status)
    ))
    if (local && conflict) {
      recovery.value = local
      if (server) hydrate(server)
      else hydrateLocal(local)
      if (!local.conflict) await recordDraftSync(local, null)
    } else if (local && (local.dirty || !server)) {
      hydrateLocal(local)
      if (server) {
        serverId.value = server.id
        revisionNotes.value = server.revision_notes
      }
      draftNotice.value = local.dirty ? 'Draf tersimpan di perangkat.' : 'Salinan draf dibuka dari perangkat.'
    } else if (server) {
      hydrate(server)
    }

    academicYearId.value ??= period?.academic_year_id ?? null
    academicPeriodId.value ??= period?.id ?? null
    if (!form.concentration && auth.profile?.concentration) {
      form.concentration = auth.profile.concentration
    }
    await Promise.all([refreshReferenceCount().catch(() => {}), refreshThemes()])
  } catch (error) {
    loadError.value = formatSupabaseError(error)
  } finally {
    loading.value = false
  }
}

function buildLocalDraft(studentId: string): LocalDraft {
  return {
    client_id: clientId,
    student_id: studentId,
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
    dirty: true,
    updated_at: new Date().toISOString(),
    server_version: serverVersion,
    server_id: serverId.value ?? undefined,
    form_fields: structuredClone(toRaw(formFields.value)),
  }
}

async function persistDraft(): Promise<LocalDraft | null> {
  clearTimeout(saveTimer)
  if (!auth.userId || !editable.value || !isUuid(clientId)) return null
  const draft = buildLocalDraft(auth.userId)
  hasUnsavedChanges = false
  try {
    await saveLocalDraft(draft)
  } catch (error) {
    hasUnsavedChanges = true
    draftNotice.value = 'Draf gagal disimpan di perangkat. Coba Simpan Draf lagi.'
    throw error
  }
  draftNotice.value = 'Draf tersimpan di perangkat. Menunggu sinkronisasi.'
  void sync.refreshPending().catch(() => {})
  return draft
}

async function saveDraft(): Promise<Proposal | null> {
  if (saving.value || !editable.value) return null
  saving.value = true
  message.value = ''
  try {
    await persistDraft()
    if (!navigator.onLine) return null

    if (!academicPeriodId.value || !academicYearId.value) {
      const period = await getCurrentAcademicPeriod()
      if (!period) throw new Error('Semester berjalan belum diatur. Hubungi admin prodi.')
      academicYearId.value = period.academic_year_id
      academicPeriodId.value = period.id
      await persistDraft()
    }
    if (!form.concentration) throw new Error('Pilih konsentrasi untuk menyinkronkan draf.')

    const saved = await sync.syncDraft(clientId)
    if (!saved) {
      const local = await getLocalDraft(clientId)
      if (local?.conflict) {
        recovery.value = local
        const latest = await getProposalByClientId(clientId)
        if (latest) hydrate(latest)
      } else {
        throw new Error('Draf belum tersinkron. Coba Simpan Draf lagi.')
      }
      return null
    }
    serverId.value = saved.id
    serverVersion = saved.updated_at
    draftNotice.value = 'Draf tersinkron.'
    void sync.refreshPending().catch(() => {})
    await refreshReferenceCount().catch(() => {})
    return saved
  } catch (error) {
    message.value = formatSupabaseError(error)
    return null
  } finally {
    saving.value = false
  }
}

async function focusErrors() {
  showErrors.value = true
  await nextTick()
  errorSummary.value?.focus()
}

async function reviewSubmission() {
  if (controlsDisabled.value || referenceBusy.value || !sync.online) return
  if (Object.keys(fieldErrors.value).length) {
    await focusErrors()
  } else {
    showSubmit.value = true
  }
}

async function doSubmit() {
  if (controlsDisabled.value || referenceBusy.value) return
  submitting.value = true
  showSubmit.value = false
  message.value = ''
  referenceCheckErrors.value = {}
  try {
    if (!navigator.onLine) throw new Error('Pengiriman memerlukan koneksi internet.')
    const references = await refreshReferenceCount()
    if (Object.keys(fieldErrors.value).length) {
      await focusErrors()
      return
    }
    const saved = await saveDraft()
    if (!saved) return
    if (referencesField.value && references.some((reference) => reference.document_url)) {
      recheckingReferences.value = true
      referenceCheckErrors.value = await recheckDocumentReferences(saved.id)
      recheckingReferences.value = false
      const [firstError] = Object.keys(referenceCheckErrors.value)
      if (firstError) {
        await nextTick()
        const field = document.getElementById(`reference-check-${firstError}`)
          ?? document.getElementById(`proposal-field-${referencesField.value.id}`)
        field?.focus()
        field?.scrollIntoView({ block: 'center' })
        return
      }
    }
    const submitted = await submitProposal(saved.id, saved.updated_at)
    if (!submitted) {
      const local = await getLocalDraft(clientId)
      if (local) {
        await recordDraftSync(local, null)
        recovery.value = local
      }
      const latest = await getProposalByClientId(clientId)
      if (latest) hydrate(latest)
      return
    }
    status.value = submitted.status
    await deleteLocalDraft(clientId).then(sync.refreshPending).catch(() => {})
    if (auth.userId) void studentProposals.load(auth.userId, { force: true }).catch(() => {})
    try {
      await sendPushToRole({
        role: 'kaprodi',
        title: 'Pengajuan Baru',
        body: `"${submitted.proposed_title || 'Judul skripsi'}" menunggu tinjauan.`,
        url: '/kaprodi',
        event: 'proposal_submitted',
        proposalId: submitted.id,
      })
    } catch {
      // Ignore push failures.
    }
    router.push({ name: 'student-dashboard' })
  } catch (e) {
    message.value = formatSupabaseError(e)
  } finally {
    recheckingReferences.value = false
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
  'h-12 w-full rounded-xl border border-secondary bg-surface px-4 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-secondary focus:ring-2 focus:ring-secondary disabled:bg-surface-container-low'

function focusField(event: MouseEvent) {
  const link = event.currentTarget as HTMLAnchorElement
  const field = document.getElementById(decodeURIComponent(link.hash.slice(1)))
  field?.focus()
  field?.scrollIntoView({ block: 'center' })
}

async function discardRecovery() {
  try {
    const latest = await getProposalByClientId(clientId)
    if (!latest) throw new Error('Versi server belum dapat dibuka. Salinan draf masih tersimpan.')
    await deleteLocalDraft(clientId)
    recovery.value = null
    draftNotice.value = ''
    hydrate(latest)
    void sync.refreshPending().catch(() => {})
  } catch (error) {
    message.value = formatSupabaseError(error)
  } finally {
    showDiscard.value = false
  }
}

watch([() => form.concentration, academicYearId, () => sync.online], () => {
  if (!loading.value) void refreshThemes()
})

watch(() => sync.online, async (online) => {
  if (online && !loading.value && !controlsDisabled.value && form.concentration) {
    const local = await getLocalDraft(clientId).catch(() => null)
    if (local?.dirty || hasUnsavedChanges) await saveDraft()
  }
})

watch(form, () => {
  if (loading.value || controlsDisabled.value) return
  hasUnsavedChanges = true
  draftNotice.value = 'Menyimpan draf di perangkat…'
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => { void persistDraft().catch(() => {}) }, 500)
}, { flush: 'sync' })

onBeforeRouteLeave(async () => {
  if (submitting.value && editable.value) return false
  if (!hasUnsavedChanges) return true
  try {
    await persistDraft()
    return true
  } catch {
    return false
  }
})
onMounted(async () => {
  sync.openDraft(clientId)
  await load()
})
onBeforeUnmount(() => {
  clearTimeout(saveTimer)
  sync.closeDraft(clientId)
})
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

    <section
      v-else-if="loadError"
      class="rounded-xl border border-outline-variant bg-surface p-5"
      role="alert"
    >
      <p class="font-semibold text-on-surface">
        Formulir belum dapat dibuka
      </p>
      <p class="mt-1 text-body-sm text-error">
        {{ loadError }}
      </p>
      <AppButton
        class="mt-4"
        variant="ghost"
        @click="load"
      >
        Coba Lagi
      </AppButton>
    </section>

    <form
      v-else
      class="space-y-6"
      novalidate
      @submit.prevent="reviewSubmission"
    >
      <header class="rounded-2xl border border-outline-variant bg-surface p-4 sm:p-6">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-headline-md text-primary">
            Isi Pengajuan
          </h2>
          <StatusChip :status="status" />
        </div>
        <p class="mt-2 text-body-sm text-on-surface-variant">
          {{ editable ? 'Kolom bertanda * wajib diisi.' : 'Pengajuan ini hanya dapat dilihat.' }}
        </p>
        <nav
          class="mt-3 flex flex-wrap gap-x-4 border-t border-outline-variant/60 pt-2"
          aria-label="Bagian formulir"
        >
          <a
            href="#proposal-concentration"
            class="inline-flex min-h-11 items-center text-body-sm font-semibold text-primary underline underline-offset-4"
            @click.prevent="focusField"
          >Isi proposal</a>
          <a
            v-if="referencesField"
            :href="`#proposal-field-${referencesField.id}`"
            class="inline-flex min-h-11 items-center text-body-sm font-semibold text-primary underline underline-offset-4"
            @click.prevent="focusField"
          >Referensi<span v-if="referenceCount"> ({{ referenceCount }})</span></a>
        </nav>
      </header>

      <section
        v-if="recovery"
        class="space-y-3 rounded-xl border border-outline-variant bg-surface p-4"
        role="status"
      >
        <h2 class="font-semibold text-primary">
          Salinan draf perlu diperiksa
        </h2>
        <p class="text-body-sm text-on-surface-variant">
          Versi pengajuan di server berubah. Salinan perangkat masih tersedia di sini.
        </p>
        <AppDisclosure label="Lihat dan salin isi draf lokal" class="text-primary">
          <pre class="whitespace-pre-wrap wrap-anywhere rounded-xl bg-surface-container-low p-3 font-sans text-body-sm">{{ recoveryText }}</pre>
        </AppDisclosure>
        <AppButton
          variant="ghost"
          :disabled="!sync.online"
          @click="showDiscard = true"
        >
          Gunakan Versi Server
        </AppButton>
      </section>

      <section
        v-if="status === 'revision_required'"
        class="rounded-xl bg-tertiary-fixed px-4 py-3 text-body-sm text-on-tertiary-fixed"
      >
        <h2 class="font-semibold">
          Kaprodi meminta revisi
        </h2>
        <p
          v-if="revisionNotes"
          class="mt-1 whitespace-pre-wrap wrap-anywhere"
        >
          {{ revisionNotes }}
        </p>
      </section>

      <section
        v-if="showErrors && Object.keys(visibleErrors).length"
        ref="errorSummary"
        tabindex="-1"
        class="scroll-mt-24 space-y-2 rounded-xl border border-error bg-error-container p-4 text-on-error-container"
        aria-labelledby="proposal-errors-title"
      >
        <h2
          id="proposal-errors-title"
          class="font-semibold"
        >
          Lengkapi pengajuan
        </h2>
        <ul class="list-disc space-y-2 pl-5 text-body-sm">
          <li
            v-for="(error, id) in visibleErrors"
            :key="id"
          >
            <a
              :href="`#${id}`"
              class="underline underline-offset-4"
              @click.prevent="focusField"
            >{{ error }}</a>
          </li>
        </ul>
      </section>

      <p
        v-if="message"
        class="rounded-xl bg-error-container px-4 py-3 text-body-sm text-on-error-container"
        role="alert"
      >
        {{ message }}
      </p>

      <section class="space-y-6 rounded-2xl border border-outline-variant bg-surface p-4 sm:p-6">
        <div class="space-y-1.5">
          <label
            for="proposal-concentration"
            class="flex items-center gap-1 text-label-sm text-primary"
          >
            Konsentrasi Penelitian <span class="text-error">*</span>
          </label>
          <AppSelect
            :model-value="form.concentration"
            input-id="proposal-concentration"
            :invalid="Boolean(visibleErrors['proposal-concentration'])"
            :described-by="visibleErrors['proposal-concentration'] ? 'proposal-concentration-error' : undefined"
            :options="concentrationSelectOptions"
            placeholder="Pilih konsentrasi"
            :disabled="controlsDisabled"
            @update:model-value="onConcentrationChange"
          />
          <p
            v-if="visibleErrors['proposal-concentration']"
            id="proposal-concentration-error"
            class="text-body-sm text-error"
          >
            {{ visibleErrors['proposal-concentration'] }}
          </p>
        </div>

        <div
          v-for="field in inputFields"
          :key="field.id"
        >
          <WordCountField
            v-if="field.field_type === 'long_text' && field.min_words"
            :model-value="fieldModel(field)"
            :label="field.label"
            :input-id="`proposal-field-${field.id}`"
            :required="field.required"
            :invalid="Boolean(visibleErrors[`proposal-field-${field.id}`])"
            :described-by="visibleErrors[`proposal-field-${field.id}`] ? `proposal-field-${field.id}-error` : undefined"
            :min-words="field.min_words"
            :rows="field.field_key === 'problem_statement' ? 10 : 8"
            :disabled="controlsDisabled"
            :hint="field.help_text || undefined"
            @update:model-value="onFieldInput(field, $event)"
          />

          <div
            v-else-if="field.field_type === 'long_text'"
            class="space-y-1.5"
          >
            <label
              :for="`proposal-field-${field.id}`"
              class="flex items-center gap-1 text-label-sm text-primary"
            >
              {{ field.label }}
              <span
                v-if="field.required"
                class="text-error"
              >*</span>
            </label>
            <textarea
              :id="`proposal-field-${field.id}`"
              :aria-invalid="Boolean(visibleErrors[`proposal-field-${field.id}`]) || undefined"
              :aria-describedby="[field.help_text && `proposal-field-${field.id}-hint`, visibleErrors[`proposal-field-${field.id}`] && `proposal-field-${field.id}-error`].filter(Boolean).join(' ') || undefined"
              :required="field.required"
              :value="fieldModel(field)"
              :disabled="controlsDisabled"
              rows="6"
              class="w-full rounded-xl border border-secondary bg-surface px-4 py-3 text-body-md leading-relaxed text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary disabled:bg-surface-container-low"
              @input="onFieldInput(field, ($event.target as HTMLTextAreaElement).value)"
            />
            <p
              v-if="field.help_text"
              :id="`proposal-field-${field.id}-hint`"
              class="text-body-sm text-on-surface-variant"
            >
              {{ field.help_text }}
            </p>
          </div>

          <div
            v-else-if="field.field_type === 'theme_select'"
            class="space-y-1.5"
          >
            <label
              :for="`proposal-field-${field.id}`"
              class="flex items-center gap-1 text-label-sm text-primary"
            >
              {{ field.label }}
              <span
                v-if="field.required"
                class="text-error"
              >*</span>
            </label>
            <AppSelect
              :input-id="`proposal-field-${field.id}`"
              :invalid="Boolean(visibleErrors[`proposal-field-${field.id}`])"
              :described-by="visibleErrors[`proposal-field-${field.id}`] ? `proposal-field-${field.id}-hint proposal-field-${field.id}-error` : `proposal-field-${field.id}-hint`"
              :model-value="fieldModel(field) || null"
              :options="themeSelectOptions"
              :placeholder="themeSelectPlaceholder"
              :disabled="controlsDisabled || !form.concentration || themesLoading"
              @update:model-value="onFieldInput(field, String($event ?? ''))"
            />
            <p
              :id="`proposal-field-${field.id}-hint`"
              class="text-body-sm text-on-surface-variant"
            >
              {{ field.help_text || 'Berdasarkan edaran tema skripsi prodi untuk konsentrasi Anda.' }}
            </p>
            <p
              v-if="sync.online && form.concentration && !themesLoading && themeOptions.length === 0"
              class="text-caption text-error"
            >
              Belum ada tema aktif untuk konsentrasi ini. Hubungi admin prodi.
            </p>
          </div>

          <div
            v-else-if="field.field_type === 'short_text'"
            class="space-y-1.5"
          >
            <label
              :for="`proposal-field-${field.id}`"
              class="flex items-center gap-1 text-label-sm text-primary"
            >
              {{ field.label }}
              <span
                v-if="field.required"
                class="text-error"
              >*</span>
            </label>
            <textarea
              v-if="field.field_key === 'proposed_title'"
              :id="`proposal-field-${field.id}`"
              :aria-invalid="Boolean(visibleErrors[`proposal-field-${field.id}`]) || undefined"
              :aria-describedby="[field.help_text && `proposal-field-${field.id}-hint`, visibleErrors[`proposal-field-${field.id}`] && `proposal-field-${field.id}-error`].filter(Boolean).join(' ') || undefined"
              :required="field.required"
              :value="fieldModel(field)"
              :disabled="controlsDisabled"
              rows="3"
              class="w-full rounded-xl border border-secondary bg-surface px-4 py-3 text-body-md text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary disabled:bg-surface-container-low"
              @input="onFieldInput(field, ($event.target as HTMLTextAreaElement).value)"
            />
            <input
              v-else
              :id="`proposal-field-${field.id}`"
              :aria-invalid="Boolean(visibleErrors[`proposal-field-${field.id}`]) || undefined"
              :aria-describedby="[field.help_text && `proposal-field-${field.id}-hint`, visibleErrors[`proposal-field-${field.id}`] && `proposal-field-${field.id}-error`].filter(Boolean).join(' ') || undefined"
              :required="field.required"
              :value="fieldModel(field)"
              :disabled="controlsDisabled"
              type="text"
              :class="inputClass"
              @input="onFieldInput(field, ($event.target as HTMLInputElement).value)"
            >
            <p
              v-if="field.help_text"
              :id="`proposal-field-${field.id}-hint`"
              class="text-body-sm text-on-surface-variant"
            >
              {{ field.help_text }}
            </p>
          </div>

          <div
            v-else-if="field.field_type === 'select'"
            class="space-y-1.5"
          >
            <label
              :for="`proposal-field-${field.id}`"
              class="flex items-center gap-1 text-label-sm text-primary"
            >
              {{ field.label }}
              <span
                v-if="field.required"
                class="text-error"
              >*</span>
            </label>
            <AppSelect
              :input-id="`proposal-field-${field.id}`"
              :invalid="Boolean(visibleErrors[`proposal-field-${field.id}`])"
              :described-by="visibleErrors[`proposal-field-${field.id}`] ? `proposal-field-${field.id}-error` : undefined"
              :model-value="fieldModel(field) || null"
              :options="customSelectOptions(field)"
              placeholder="Pilih…"
              :disabled="controlsDisabled"
              @update:model-value="onFieldInput(field, String($event ?? ''))"
            />
          </div>
          <p
            v-if="visibleErrors[`proposal-field-${field.id}`]"
            :id="`proposal-field-${field.id}-error`"
            class="mt-1 text-body-sm text-error"
          >
            {{ visibleErrors[`proposal-field-${field.id}`] }}
          </p>
        </div>
      </section>

      <section
        v-if="referencesField"
        class="rounded-2xl border border-outline-variant bg-surface p-4 sm:p-6"
      >
        <h2
          :id="`proposal-field-${referencesField.id}`"
          tabindex="-1"
          class="mb-2 text-headline-md text-primary"
        >
          {{ referencesField.label }}
          <span
            v-if="referencesField.required"
            class="text-error"
          >*</span>
        </h2>
        <p
          v-if="referencesField.help_text"
          class="mb-3 text-caption text-on-surface-variant"
        >
          {{ referencesField.help_text }}
        </p>
        <ReferenceManager
          :proposal-id="serverId"
          :min-count="referencesField.required ? referencesField.min_count ?? 0 : 0"
          :editable="editable"
          :disabled="controlsDisabled || !sync.online"
          :verification-errors="referenceCheckErrors"
          @updated="referenceCount = $event; referenceCheckErrors = {}"
          @busy="referenceBusy = $event"
        />
        <p
          v-if="editable && !sync.online"
          class="mt-2 text-body-sm text-on-surface-variant"
        >
          Sambungkan ke internet untuk menambahkan atau memeriksa referensi.
        </p>
        <p
          v-if="visibleErrors[`proposal-field-${referencesField.id}`]"
          class="mt-2 text-body-sm text-error"
        >
          {{ visibleErrors[`proposal-field-${referencesField.id}`] }}
        </p>
      </section>
    </form>

    <template #actions>
      <div
        v-if="editable && !loading && !loadError"
        class="space-y-2"
      >
        <p
          v-if="draftNotice || !sync.online"
          class="text-caption text-on-surface-variant"
          role="status"
        >
          {{ draftNotice }}{{ !sync.online ? ' Pengiriman memerlukan koneksi internet.' : '' }}
        </p>
        <div class="flex gap-3">
          <AppButton
            variant="ghost"
            block
            :loading="saving"
            :disabled="submitting"
            @click="saveDraft"
          >
            <Save
              class="h-5 w-5"
              :stroke-width="1.75"
            /> Simpan Draf
          </AppButton>
          <AppButton
            block
            :disabled="saving || referenceBusy || !sync.online"
            :loading="submitting"
            @click="reviewSubmission"
          >
            <Send
              class="h-5 w-5"
              :stroke-width="1.75"
            /> {{ recheckingReferences ? 'Memeriksa tautan PDF…' : 'Periksa & Kirim' }}
          </AppButton>
        </div>
      </div>
      <AppButton
        v-else-if="!loading && !loadError"
        variant="ghost"
        block
        @click="router.push({ name: 'student-dashboard' })"
      >
        Kembali ke Beranda
      </AppButton>
    </template>

    <ConfirmModal
      :open="showSubmit"
      title="Periksa Pengajuan"
      confirm-label="Kirim Pengajuan"
      cancel-label="Kembali Mengedit"
      :loading="submitting"
      @confirm="doSubmit"
      @cancel="showSubmit = false"
    >
      <dl class="mb-4 space-y-2">
        <div>
          <dt class="font-semibold text-on-surface">
            Judul
          </dt><dd class="wrap-anywhere">
            {{ form.proposed_title }}
          </dd>
        </div>
        <div>
          <dt class="font-semibold text-on-surface">
            Konsentrasi
          </dt><dd>{{ concentrationLabel }}</dd>
        </div>
        <div>
          <dt class="font-semibold text-on-surface">
            Tema
          </dt><dd>{{ form.research_theme || '—' }}</dd>
        </div>
        <div>
          <dt class="font-semibold text-on-surface">
            Referensi
          </dt><dd>{{ referenceCount }} item</dd>
        </div>
      </dl>
      Pengajuan dapat diedit kembali jika Kaprodi meminta revisi.
    </ConfirmModal>
    <ConfirmModal
      :open="showDiscard"
      title="Gunakan Versi Server?"
      confirm-label="Gunakan Versi Server"
      @confirm="discardRecovery"
      @cancel="showDiscard = false"
    >
      Salin dahulu isi draf yang masih diperlukan. Salinan di perangkat akan dihapus.
    </ConfirmModal>
  </AppShell>
</template>
