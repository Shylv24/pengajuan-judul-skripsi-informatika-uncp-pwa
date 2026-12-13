<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { GripVertical, Plus, Trash2 } from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import AppToggle from '@/components/AppToggle.vue'
import AppSelect from '@/components/AppSelect.vue'
import AdminResearchThemes from './AdminResearchThemes.vue'
import { formatSupabaseError } from '@/lib/supabase/errors'
import {
  createCustomFormField,
  listFormFields,
  reorderFormFields,
  updateFormField,
} from '@/lib/supabase/formFields'
import type { FormField, FormFieldType } from '@/lib/supabase/types'

type Panel = 'questions' | 'themes'

const panel = ref<Panel>('questions')
const fields = ref<FormField[]>([])
const loading = ref(true)
const savingId = ref<string | null>(null)
const adding = ref(false)
const message = ref('')
const error = ref('')
const dragFrom = ref<number | null>(null)
const dragOver = ref<number | null>(null)
const dragAllowedIndex = ref<number | null>(null)
const expandedId = ref<string | null>(null)

const showAdd = ref(false)
const draft = reactive({
  label: '',
  help_text: '',
  field_type: 'long_text' as Exclude<FormFieldType, 'references' | 'theme_select'>,
  min_words: null as number | null,
  required: true,
})

const TYPE_LABELS: Record<FormFieldType, string> = {
  short_text: 'Jawaban singkat',
  long_text: 'Paragraf',
  select: 'Pilihan',
  references: 'Referensi',
  theme_select: 'Tema edaran (dropdown)',
}

const fieldTypeSelectOptions = [
  { value: 'long_text' as const, label: 'Paragraf' },
  { value: 'short_text' as const, label: 'Jawaban singkat' },
]

const activeCount = computed(() => fields.value.filter((f) => f.is_active).length)

async function load() {
  loading.value = true
  error.value = ''
  try {
    fields.value = await listFormFields(true)
    if (!expandedId.value && fields.value[0]) expandedId.value = fields.value[0].id
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    loading.value = false
  }
}

function toOptionalNonNegInt(val: unknown): number | null {
  if (val === '' || val === null || val === undefined) return null
  const n = Number(val)
  if (!Number.isFinite(n) || n < 0) return null
  return Math.trunc(n)
}

async function saveField(field: FormField): Promise<boolean> {
  if (savingId.value) return false
  savingId.value = field.id
  message.value = ''
  error.value = ''
  try {
    const updated = await updateFormField(field.id, {
      label: field.label,
      help_text: field.help_text,
      min_words: toOptionalNonNegInt(field.min_words),
      min_count: toOptionalNonNegInt(field.min_count),
      required: field.required,
      is_active: field.is_active,
      print_on_cover: field.print_on_cover,
      print_on_attachment: field.print_on_attachment,
    })
    const idx = fields.value.findIndex((f) => f.id === field.id)
    if (idx >= 0) fields.value[idx] = updated
    message.value = 'Pertanyaan tersimpan.'
    return true
  } catch (e) {
    error.value = formatSupabaseError(e)
    return false
  } finally {
    savingId.value = null
  }
}

async function persistOrder(next: FormField[]) {
  fields.value = next
  try {
    await reorderFormFields(next.map((f) => f.id))
    message.value = 'Urutan diperbarui.'
  } catch (e) {
    error.value = formatSupabaseError(e)
    await load()
  }
}

function onDragStart(index: number, e: DragEvent) {
  if (dragAllowedIndex.value !== index) {
    e.preventDefault()
    return
  }
  dragFrom.value = index
  e.dataTransfer?.setData('text/plain', String(index))
  if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'
}

function onDragOver(index: number, e: DragEvent) {
  e.preventDefault()
  dragOver.value = index
}

function onDrop(index: number, e: DragEvent) {
  e.preventDefault()
  const from = dragFrom.value
  dragFrom.value = null
  dragOver.value = null
  if (from === null || from === index) return
  const copy = [...fields.value]
  const [item] = copy.splice(from, 1)
  copy.splice(index, 0, item)
  void persistOrder(copy)
}

function onDragEnd() {
  dragFrom.value = null
  dragOver.value = null
  dragAllowedIndex.value = null
}

async function addCustom() {
  if (adding.value) return
  error.value = ''
  message.value = ''
  if (!draft.label.trim()) {
    error.value = 'Judul pertanyaan wajib diisi.'
    return
  }
  adding.value = true
  const key = `custom_${Date.now().toString(36)}`
  try {
    await createCustomFormField({
      field_key: key,
      label: draft.label.trim(),
      help_text: draft.help_text.trim(),
      field_type: draft.field_type,
      min_words: draft.field_type === 'long_text' ? toOptionalNonNegInt(draft.min_words) : null,
      required: draft.required,
      sort_order: (fields.value.length + 1) * 10,
    })
    showAdd.value = false
    draft.label = ''
    draft.help_text = ''
    draft.field_type = 'long_text'
    draft.min_words = null
    draft.required = true
    message.value = 'Pertanyaan ditambahkan.'
    await load()
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    adding.value = false
  }
}

async function deactivate(field: FormField) {
  const previous = field.is_active
  field.is_active = false
  const ok = await saveField(field)
  if (!ok) field.is_active = previous
}

onMounted(load)
</script>

<template>
  <div class="space-y-4">
    <header class="space-y-3">
      <div>
        <h2 class="text-headline-md text-primary">
          Penyusun formulir
        </h2>
        <p class="mt-1 text-body-sm text-on-surface-variant">
          Susun pertanyaan seperti Google Form — seret kartu untuk mengubah urutan. Kelola juga tema
          edaran skripsi per konsentrasi.
        </p>
      </div>

      <div
        class="inline-flex rounded-xl border border-outline-variant bg-surface-container-low p-1"
        role="group"
        aria-label="Bagian formulir"
      >
        <button
          type="button"
          :aria-pressed="panel === 'questions'"
          class="min-h-11 rounded-lg px-4 py-2 text-label-sm transition-colors"
          :class="
            panel === 'questions'
              ? 'bg-surface font-semibold text-primary shadow-sm'
              : 'text-on-surface-variant hover:text-on-surface'
          "
          @click="panel = 'questions'"
        >
          Pertanyaan ({{ activeCount }})
        </button>
        <button
          type="button"
          :aria-pressed="panel === 'themes'"
          class="min-h-11 rounded-lg px-4 py-2 text-label-sm transition-colors"
          :class="
            panel === 'themes'
              ? 'bg-surface font-semibold text-primary shadow-sm'
              : 'text-on-surface-variant hover:text-on-surface'
          "
          @click="panel = 'themes'"
        >
          Tema penelitian
        </button>
      </div>
    </header>

    <p
      v-if="message"
      class="rounded-xl bg-secondary-container px-4 py-3 text-body-sm text-on-secondary-container"
      role="status"
    >
      {{ message }}
    </p>
    <p
      v-if="error"
      class="rounded-xl bg-error-container px-4 py-3 text-body-sm text-on-error-container"
      role="alert"
    >
      {{ error }}
    </p>

    <AdminResearchThemes v-if="panel === 'themes'" class="panel-enter" />

    <template v-else>
      <div class="flex justify-end">
        <AppButton
          size="sm"
          @click="showAdd = !showAdd"
        >
          <Plus
            class="h-4 w-4"
            :stroke-width="2"
          /> Tambah pertanyaan
        </AppButton>
      </div>

      <section
        v-if="showAdd"
        class="panel-enter space-y-3 rounded-2xl border-2 border-secondary/40 bg-surface p-4 shadow-sm"
      >
        <p class="text-body-md font-semibold text-primary">
          Pertanyaan baru
        </p>
        <input
          v-model="draft.label"
          type="text"
          placeholder="Judul pertanyaan"
          class="h-12 w-full border-0 border-b border-outline-variant bg-transparent px-1 text-body-md focus:border-secondary focus:ring-0"
        >
        <input
          v-model="draft.help_text"
          type="text"
          placeholder="Deskripsi (opsional)"
          class="h-10 w-full border-0 border-b border-outline-variant/60 bg-transparent px-1 text-body-sm text-on-surface-variant focus:border-secondary focus:ring-0"
        >
        <div class="grid gap-3 sm:grid-cols-2">
          <AppSelect
            v-model="draft.field_type"
            label="Tipe pertanyaan"
            :options="fieldTypeSelectOptions"
          />
          <input
            v-if="draft.field_type === 'long_text'"
            v-model.number="draft.min_words"
            type="number"
            min="0"
            placeholder="Min. kata"
            class="h-11 rounded-xl border border-secondary bg-surface px-3 text-body-sm"
          >
        </div>
        <div class="flex items-center justify-between">
          <span class="text-body-sm">Wajib</span>
          <AppToggle
            :model-value="draft.required"
            aria-label="Pertanyaan baru wajib diisi"
            @update:model-value="draft.required = $event"
          />
        </div>
        <div class="flex gap-2">
          <AppButton
            variant="ghost"
            block
            @click="showAdd = false"
          >
            Batal
          </AppButton>
          <AppButton
            block
            :loading="adding"
            @click="addCustom"
          >
            Tambahkan
          </AppButton>
        </div>
      </section>

      <div
        v-if="loading"
        class="space-y-3"
      >
        <div
          v-for="i in 4"
          :key="i"
          class="h-24 animate-pulse rounded-2xl border border-secondary/20 bg-surface"
        />
      </div>

      <ul
        v-else
        class="space-y-3"
      >
        <li
          v-for="(field, index) in fields"
          :key="field.id"
          :draggable="dragAllowedIndex === index"
          class="rounded-2xl border bg-surface shadow-sm transition-all"
          :class="[
            dragOver === index ? 'border-secondary ring-2 ring-secondary/30' : 'border-secondary/25',
            dragFrom === index ? 'opacity-60' : '',
            !field.is_active ? 'opacity-55' : '',
            expandedId === field.id ? 'border-l-4 border-l-primary' : '',
          ]"
          @dragstart="onDragStart(index, $event)"
          @dragover="onDragOver(index, $event)"
          @drop="onDrop(index, $event)"
          @dragend="onDragEnd"
        >
          <div class="flex items-start gap-2 p-3 sm:p-4">
            <button
              type="button"
              class="flex size-11 items-center justify-center cursor-grab touch-none rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-container-low active:cursor-grabbing"
              aria-label="Seret untuk mengubah urutan"
              @pointerdown="dragAllowedIndex = index"
              @pointerup="dragAllowedIndex = null"
              @click.stop
            >
              <GripVertical
                class="h-5 w-5"
                :stroke-width="2"
              />
            </button>

            <div class="min-w-0 flex-1 space-y-2">
              <button
                type="button"
                class="min-h-11 w-full rounded-lg text-left transition-colors hover:bg-surface-container-low"
                :aria-expanded="expandedId === field.id"
                @click="expandedId = expandedId === field.id ? null : field.id"
              >
                <p class="text-body-md font-semibold text-primary">
                  {{ field.label }}
                  <span
                    v-if="field.required"
                    class="text-error"
                  >*</span>
                </p>
                <p class="text-caption text-on-surface-variant">
                  {{ TYPE_LABELS[field.field_type] }}
                  <span v-if="!field.is_active"> · nonaktif</span>
                </p>
              </button>

              <div
                v-if="expandedId === field.id"
                class="panel-enter space-y-3 border-t border-outline-variant/50 pt-3"
              >
                <div class="space-y-1">
                  <label
                    :for="`field-label-${field.id}`"
                    class="text-label-sm text-on-surface-variant"
                  >Judul pertanyaan</label>
                  <input
                    :id="`field-label-${field.id}`"
                    v-model="field.label"
                    type="text"
                    class="h-11 w-full border-0 border-b border-outline-variant bg-transparent px-0 text-body-md focus:border-secondary focus:ring-0"
                  >
                </div>
                <div class="space-y-1">
                  <label
                    :for="`field-help-${field.id}`"
                    class="text-label-sm text-on-surface-variant"
                  >Deskripsi</label>
                  <input
                    :id="`field-help-${field.id}`"
                    v-model="field.help_text"
                    type="text"
                    class="h-10 w-full border-0 border-b border-outline-variant/70 bg-transparent px-0 text-body-sm focus:border-secondary focus:ring-0"
                  >
                </div>
                <div
                  v-if="field.field_type === 'long_text'"
                  class="space-y-1"
                >
                  <label
                    :for="`field-min-words-${field.id}`"
                    class="text-label-sm text-on-surface-variant"
                  >Minimal kata</label>
                  <input
                    :id="`field-min-words-${field.id}`"
                    v-model.number="field.min_words"
                    type="number"
                    min="0"
                    class="h-10 w-32 rounded-lg border border-secondary bg-surface px-3 text-body-sm"
                  >
                </div>
                <div
                  v-if="field.field_type === 'references'"
                  class="space-y-1"
                >
                  <label
                    :for="`field-min-count-${field.id}`"
                    class="text-label-sm text-on-surface-variant"
                  >Minimal jumlah</label>
                  <input
                    :id="`field-min-count-${field.id}`"
                    v-model.number="field.min_count"
                    type="number"
                    min="0"
                    class="h-10 w-32 rounded-lg border border-secondary bg-surface px-3 text-body-sm"
                  >
                </div>
                <div class="flex flex-wrap items-center gap-4">
                  <div class="flex items-center gap-2">
                    <span class="text-body-sm">Wajib</span>
                    <AppToggle
                      :model-value="field.required"
                      :aria-label="'Wajib diisi: ' + field.label"
                      @update:model-value="field.required = $event"
                    />
                  </div>
                  <div class="flex items-center gap-2">
                    <span class="text-body-sm">Aktif</span>
                    <AppToggle
                      :model-value="field.is_active"
                      :aria-label="'Aktifkan pertanyaan: ' + field.label"
                      @update:model-value="field.is_active = $event"
                    />
                  </div>
                </div>
                <div class="flex flex-wrap gap-2">
                  <AppButton
                    size="sm"
                    :loading="savingId === field.id"
                    @click="saveField(field)"
                  >
                    Simpan
                  </AppButton>
                  <AppButton
                    v-if="field.is_active"
                    size="sm"
                    variant="ghost"
                    @click="deactivate(field)"
                  >
                    <Trash2
                      class="h-4 w-4"
                      :stroke-width="2"
                    /> Nonaktifkan
                  </AppButton>
                </div>
                <p
                  v-if="field.field_type === 'theme_select'"
                  class="text-caption text-on-surface-variant"
                >
                  Opsi dropdown diambil dari tab <strong>Tema penelitian</strong> menurut konsentrasi
                  mahasiswa dan tahun akademik berjalan.
                </p>
              </div>
            </div>
          </div>
        </li>
      </ul>
    </template>
  </div>
</template>
