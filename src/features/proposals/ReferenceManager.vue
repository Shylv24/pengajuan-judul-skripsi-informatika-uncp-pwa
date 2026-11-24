<script setup lang="ts">
import { onMounted, ref } from 'vue'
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

const props = defineProps<{ proposalId: string | null; editable: boolean }>()

const emit = defineEmits<{ updated: [] }>()

const refs = ref<ProposalReference[]>([])
const citation = ref('')
const file = ref<File | null>(null)
const busy = ref(false)
const error = ref('')

async function load() {
  if (!props.proposalId) return
  refs.value = await listReferences(props.proposalId)
  emit('updated')
}

function onFile(e: Event) {
  const target = e.target as HTMLInputElement
  file.value = target.files?.[0] ?? null
}

async function add() {
  if (!props.proposalId || !citation.value.trim()) return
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
    await load()
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    busy.value = false
  }
}

async function remove(id: string) {
  await deleteReference(id)
  await load()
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

onMounted(load)
</script>

<template>
  <div class="space-y-3">
    <div class="flex items-center justify-between">
      <h3 class="sr-only">
        Daftar referensi
      </h3>
      <span
        class="rounded-full px-2.5 py-0.5 text-label-sm font-semibold"
        :class="refs.length >= 5 ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container-high text-on-surface-variant'"
      >
        {{ refs.length }} / 5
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
            <p class="text-body-sm text-on-surface">
              {{ r.citation_text }}
            </p>
            <a
              v-if="r.file_path"
              href="#"
              rel="noopener"
              class="mt-1 inline-flex items-center gap-1 text-caption font-medium text-secondary hover:underline"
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
          class="shrink-0 rounded-lg p-1.5 text-error transition-opacity hover:bg-error-container/40 sm:opacity-0 sm:group-hover:opacity-100"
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
      <textarea
        v-model="citation"
        rows="2"
        placeholder="Tulis sitasi lengkap (Penulis, Tahun, Judul, Jurnal…)"
        class="w-full rounded-xl border border-secondary bg-surface px-3 py-2 text-body-sm text-on-surface placeholder:text-outline-variant focus:border-secondary focus:ring-2 focus:ring-secondary"
      />
      <input
        type="file"
        accept="application/pdf"
        class="block w-full text-caption text-on-surface-variant file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-on-primary"
        @change="onFile"
      >
      <p
        v-if="error"
        class="text-caption text-error"
      >
        {{ error }}
      </p>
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
  </div>
</template>
