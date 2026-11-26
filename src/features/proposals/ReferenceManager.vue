<script setup lang="ts">
import { ref, watch } from 'vue'
import { Trash2, Paperclip, Plus, BookOpen } from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import { formatSupabaseError } from '@/lib/supabase/errors'
import {
  addReference,
  deleteReference,
  listReferences,
  referenceFileUrl,
  uploadReferenceFile,
} from '@/lib/supabase/references'
import type { ProposalReference } from '@/lib/supabase/types'

const props = defineProps<{ proposalId: string | null; editable: boolean; minCount: number }>()

const emit = defineEmits<{ updated: [count: number] }>()

const refs = ref<ProposalReference[]>([])
const citation = ref('')
const file = ref<File | null>(null)
const busy = ref(false)
const error = ref('')
const fileInput = ref<HTMLInputElement | null>(null)
let loadRequest = 0

async function load() {
  const request = ++loadRequest
  const id = props.proposalId
  error.value = ''
  try {
    const rows = id ? await listReferences(id) : []
    if (request === loadRequest) {
      refs.value = rows
      emit('updated', rows.length)
    }
  } catch (cause) {
    if (request === loadRequest) error.value = formatSupabaseError(cause)
  }
}

function onFile(e: Event) {
  const target = e.target as HTMLInputElement
  file.value = target.files?.[0] ?? null
}

async function add() {
  if (!props.proposalId || !citation.value.trim() || !props.editable || busy.value) return
  busy.value = true
  error.value = ''
  try {
    let filePath: string | null = null
    if (file.value) filePath = await uploadReferenceFile(props.proposalId, file.value)
    await addReference({
      proposal_id: props.proposalId,
      citation_text: citation.value.trim(),
      sort_order: refs.value.length,
      file_path: filePath,
    })
    citation.value = ''
    file.value = null
    if (fileInput.value) fileInput.value.value = ''
    await load()
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    busy.value = false
  }
}

async function remove(id: string) {
  if (!props.editable || busy.value) return
  busy.value = true
  error.value = ''
  try {
    await deleteReference(id)
    await load()
  } catch (cause) {
    error.value = formatSupabaseError(cause)
  } finally {
    busy.value = false
  }
}

async function openReference(path: string) {
  error.value = ''
  try {
    const url = await referenceFileUrl(path)
    window.open(url, '_blank', 'noopener,noreferrer')
  } catch (e) {
    error.value = formatSupabaseError(e)
  }
}

watch(() => props.proposalId, load, { immediate: true })
</script>

<template>
  <div class="space-y-3">
    <div class="flex items-center justify-between">
      <h3 class="sr-only">
        Daftar referensi
      </h3>
      <span
        class="rounded-full px-2.5 py-0.5 text-label-sm font-semibold"
        :class="refs.length >= minCount ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container-high text-on-surface-variant'"
      >
        {{ refs.length }}<template v-if="minCount"> / {{ minCount }}</template> referensi
      </span>
    </div>

    <p
      v-if="!proposalId"
      class="rounded-xl bg-tertiary-fixed-dim/20 px-3 py-2 text-caption text-on-tertiary-fixed-variant"
    >
      Simpan draf terlebih dahulu untuk menambahkan referensi jurnal.
    </p>

    <ul
      v-if="refs.length"
      class="space-y-2"
    >
      <li
        v-for="r in refs"
        :key="r.id"
        class="group flex items-start justify-between gap-3 rounded-xl border border-outline-variant bg-surface p-3 transition-all hover:border-secondary"
      >
        <div class="flex min-w-0 gap-3">
          <span
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-secondary-container text-on-secondary-container"
          >
            <BookOpen
              class="h-5 w-5"
              :stroke-width="1.75"
            />
          </span>
          <div class="min-w-0">
            <p class="wrap-anywhere text-body-sm text-on-surface">
              {{ r.citation_text }}
            </p>
            <a
              v-if="r.file_path"
              href="#"
              rel="noopener"
              class="inline-flex min-h-11 items-center gap-1 text-body-sm font-medium text-secondary underline"
              @click.prevent="openReference(r.file_path)"
            >
              <Paperclip
                class="h-3.5 w-3.5"
                :stroke-width="1.75"
              /> Lihat berkas
            </a>
          </div>
        </div>
        <button
          v-if="editable"
          class="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-error hover:bg-error-container/40"
          type="button"
          :disabled="busy"
          aria-label="Hapus referensi"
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
      <label
        for="reference-citation"
        class="block text-body-sm font-medium text-on-surface"
      >Sitasi jurnal</label>
      <textarea
        id="reference-citation"
        v-model="citation"
        rows="2"
        placeholder="Tulis sitasi lengkap (Penulis, Tahun, Judul, Jurnal…)"
        class="w-full rounded-xl border border-secondary bg-surface px-3 py-2 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-secondary focus:ring-2 focus:ring-secondary"
      />
      <label
        for="reference-file"
        class="block text-body-sm font-medium text-on-surface"
      >Berkas PDF (opsional)</label>
      <input
        id="reference-file"
        ref="fileInput"
        type="file"
        accept="application/pdf"
        class="block w-full text-caption text-on-surface-variant file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-on-primary"
        @change="onFile"
      >
      <AppButton
        variant="ghost"
        :loading="busy"
        :disabled="!citation.trim()"
        @click="add"
      >
        <Plus
          class="h-4 w-4"
          :stroke-width="2"
        /> Tambah Referensi
      </AppButton>
    </div>
    <div
      v-if="error"
      class="flex flex-wrap items-center justify-between gap-2"
      role="alert"
    >
      <p class="text-body-sm text-error">
        {{ error }}
      </p>
      <AppButton
        variant="ghost"
        @click="load"
      >
        Muat Ulang Referensi
      </AppButton>
    </div>
  </div>
</template>
