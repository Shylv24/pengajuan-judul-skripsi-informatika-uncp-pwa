<script setup lang="ts">
import { ref, watch } from 'vue'
import { Trash2 } from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import ReferenceDocumentLink from '@/components/ReferenceDocumentLink.vue'
import { formatSupabaseError } from '@/lib/supabase/errors'
import { addDocumentReference, addReference, deleteReference, listReferences } from '@/lib/supabase/references'
import type { ProposalReference } from '@/lib/supabase/types'
import { citationError, MAX_CITATION_LENGTH, MAX_DOCUMENT_URL_LENGTH, publicPdfHref } from '@/lib/referenceInput'

const props = defineProps<{
  proposalId: string | null
  editable: boolean
  disabled: boolean
  minCount: number
  verificationErrors: Record<string, string>
}>()

const emit = defineEmits<{ updated: [count: number]; busy: [busy: boolean] }>()

const refs = ref<ProposalReference[]>([])
const method = ref<'citation' | 'pdf'>('citation')
const citation = ref('')
const documentUrl = ref('')
const busy = ref<'add' | 'remove' | null>(null)
const loading = ref(false)
const formError = ref('')
const listError = ref('')
let pdfReferenceId: string | undefined
let loadRequest = 0

const inputClass = 'w-full rounded-xl border border-secondary bg-surface px-3 py-2 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-secondary focus:ring-2 focus:ring-secondary disabled:bg-surface-container-low'

async function load() {
  const request = ++loadRequest
  const id = props.proposalId
  listError.value = ''
  loading.value = Boolean(id)
  try {
    const rows = id ? await listReferences(id) : []
    if (request === loadRequest) {
      refs.value = rows
      emit('updated', rows.length)
    }
  } catch (cause) {
    if (request === loadRequest) listError.value = formatSupabaseError(cause)
  } finally {
    if (request === loadRequest) loading.value = false
  }
}

async function add() {
  const proposalId = props.proposalId
  if (!proposalId || !props.editable || props.disabled || busy.value || loading.value) return
  const pdf = method.value === 'pdf'
  formError.value = pdf
    ? publicPdfHref(documentUrl.value) ? '' : 'Masukkan tautan HTTPS ke PDF yang bisa dibuka publik.'
    : citationError(citation.value)
  if (formError.value) return

  busy.value = 'add'
  try {
    if (pdf) {
      pdfReferenceId ??= crypto.randomUUID()
      await addDocumentReference(proposalId, pdfReferenceId, documentUrl.value.trim())
      documentUrl.value = ''
    } else {
      await addReference({
        proposal_id: proposalId,
        citation_text: citation.value.trim(),
        sort_order: refs.value.reduce((max, item) => Math.max(max, item.sort_order), -1) + 1,
      })
      citation.value = ''
    }
    await load()
  } catch (e) {
    formError.value = formatSupabaseError(e)
  } finally {
    busy.value = null
  }
}

async function remove(id: string) {
  if (!props.editable || props.disabled || busy.value) return
  busy.value = 'remove'
  listError.value = ''
  try {
    await deleteReference(id)
    await load()
  } catch (cause) {
    listError.value = formatSupabaseError(cause)
  } finally {
    busy.value = null
  }
}

watch(() => props.proposalId, load, { immediate: true })
watch([documentUrl, () => props.proposalId], () => { pdfReferenceId = undefined })
watch([method, citation, documentUrl], () => { formError.value = '' })
watch(busy, (value) => { emit('busy', value !== null) }, { flush: 'sync' })
</script>

<template>
  <div class="space-y-3">
    <div class="flex items-center justify-between">
      <h3 class="sr-only">
        Daftar referensi
      </h3>
      <span
        role="status"
        class="rounded-full px-2.5 py-0.5 text-label-sm font-semibold"
        :class="refs.length >= minCount ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container-high text-on-surface-variant'"
      >
        <template v-if="loading">Memuat referensi…</template>
        <template v-else>{{ refs.length }}<template v-if="minCount"> / {{ minCount }}</template> referensi</template>
      </span>
    </div>

    <p
      v-if="!proposalId"
      class="rounded-xl bg-tertiary-fixed-dim/20 px-3 py-2 text-caption text-on-tertiary-fixed-variant dark:bg-tertiary-container/40 dark:text-on-tertiary-container"
    >
      Simpan draf terlebih dahulu untuk menambahkan referensi.
    </p>

    <ul
      v-if="refs.length"
      class="space-y-2"
    >
      <li
        v-for="(r, index) in refs"
        :key="r.id"
        class="flex items-start justify-between gap-3 rounded-xl border border-outline-variant bg-surface p-3"
      >
        <div class="min-w-0 flex-1">
          <p class="wrap-anywhere text-body-sm text-on-surface">
            {{ r.document_url ?? r.citation_text }}
          </p>
          <ReferenceDocumentLink :reference="r" />
          <p
            v-if="verificationErrors[r.id]"
            :id="`reference-check-${r.id}`"
            class="text-body-sm text-error"
            tabindex="-1"
            role="alert"
          >
            {{ verificationErrors[r.id] }}
          </p>
        </div>
        <button
          v-if="editable"
          class="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-error hover:bg-error-container/40 focus-visible:outline-2 focus-visible:outline-error disabled:opacity-50"
          type="button"
          :disabled="disabled || Boolean(busy)"
          :aria-label="`Hapus referensi ${index + 1}`"
          @click="remove(r.id)"
        >
          <Trash2
            class="h-4 w-4"
            :stroke-width="1.75"
          />
        </button>
      </li>
    </ul>

    <div
      v-if="proposalId && editable"
      class="space-y-2.5 rounded-xl border border-outline-variant bg-surface-container-low/60 p-3"
    >
      <fieldset
        :disabled="disabled || Boolean(busy)"
        class="flex flex-wrap gap-x-5"
      >
        <legend class="text-body-sm font-semibold text-on-surface">
          Cara menambahkan referensi
        </legend>
        <label class="inline-flex min-h-11 items-center gap-2 text-body-sm text-on-surface">
          <input
            v-model="method"
            type="radio"
            name="reference-method"
            value="citation"
            class="app-choice"
          >
          Tulis sitasi
        </label>
        <label class="inline-flex min-h-11 items-center gap-2 text-body-sm text-on-surface">
          <input
            v-model="method"
            type="radio"
            name="reference-method"
            value="pdf"
            class="app-choice"
          >
          Tautan PDF publik
        </label>
      </fieldset>
      <div v-if="method === 'citation'" class="panel-enter">
        <label
          for="reference-citation"
          class="mb-1 block text-body-sm font-medium text-on-surface"
        >Sitasi lengkap</label>
        <textarea
          id="reference-citation"
          v-model="citation"
          rows="3"
          :maxlength="MAX_CITATION_LENGTH"
          :class="inputClass"
          :disabled="disabled || Boolean(busy)"
          :aria-invalid="Boolean(formError)"
          :aria-describedby="formError ? 'reference-citation-help reference-entry-error' : 'reference-citation-help'"
        />
        <p
          id="reference-citation-help"
          class="mt-1 text-body-sm text-on-surface-variant"
        >
          Contoh susunan sitasi
          <span class="block">Penulis. (Tahun). Judul. Nama jurnal atau penerbit.</span>
        </p>
      </div>
      <div v-else class="panel-enter">
        <label
          for="reference-url"
          class="mb-1 block text-body-sm font-medium text-on-surface"
        >Alamat PDF</label>
        <input
          id="reference-url"
          v-model="documentUrl"
          type="url"
          inputmode="url"
          autocomplete="off"
          spellcheck="false"
          :maxlength="MAX_DOCUMENT_URL_LENGTH"
          :class="['min-h-11', inputClass]"
          :disabled="disabled || Boolean(busy)"
          :aria-invalid="Boolean(formError)"
          :aria-describedby="formError ? 'reference-url-help reference-entry-error' : 'reference-url-help'"
          @keydown.enter.prevent="add"
        >
        <p
          id="reference-url-help"
          class="mt-1 text-body-sm text-on-surface-variant"
        >
          Gunakan tautan HTTPS yang langsung membuka PDF tanpa perlu masuk akun.
        </p>
      </div>
      <p
        v-if="formError"
        id="reference-entry-error"
        role="alert"
        class="text-body-sm text-error"
      >
        {{ formError }}
      </p>
      <AppButton
        variant="ghost"
        :loading="busy === 'add'"
        :disabled="disabled || loading || Boolean(busy)"
        @click="add"
      >
        {{ method === 'citation' ? 'Tambahkan sitasi' : busy === 'add' ? 'Memeriksa tautan…' : 'Periksa dan tambahkan' }}
      </AppButton>
    </div>
    <div
      v-if="listError"
      class="flex flex-wrap items-center justify-between gap-2"
      role="alert"
    >
      <p class="text-body-sm text-error">
        {{ listError }}
      </p>
      <AppButton
        variant="ghost"
        :disabled="disabled || Boolean(busy)"
        @click="load"
      >
        Muat Ulang Referensi
      </AppButton>
    </div>
  </div>
</template>
