<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ArrowDown, ArrowUp, Plus } from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import AppToggle from '@/components/AppToggle.vue'
import { formatSupabaseError } from '@/lib/supabase/errors'
import {
  createCustomFormField,
  listFormFields,
  reorderFormFields,
  updateFormField,
} from '@/lib/supabase/formFields'
import type { FormField, FormFieldType } from '@/lib/supabase/types'

const fields = ref<FormField[]>([])
const loading = ref(true)
const savingId = ref<string | null>(null)
const message = ref('')
const error = ref('')

const showAdd = ref(false)
const draft = reactive({
  field_key: '',
  label: '',
  help_text: '',
  field_type: 'long_text' as Exclude<FormFieldType, 'references'>,
  min_words: null as number | null,
  required: true,
})

async function load() {
  loading.value = true
  error.value = ''
  try {
    fields.value = await listFormFields(true)
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    loading.value = false
  }
}

async function saveField(field: FormField) {
  savingId.value = field.id
  message.value = ''
  error.value = ''
  try {
    const updated = await updateFormField(field.id, {
      label: field.label,
      help_text: field.help_text,
      min_words: field.min_words,
      min_count: field.min_count,
      required: field.required,
      is_active: field.is_active,
      print_on_cover: field.print_on_cover,
      print_on_attachment: field.print_on_attachment,
    })
    const idx = fields.value.findIndex((f) => f.id === field.id)
    if (idx >= 0) fields.value[idx] = updated
    message.value = 'Field tersimpan.'
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    savingId.value = null
  }
}

async function move(index: number, direction: -1 | 1) {
  const next = index + direction
  if (next < 0 || next >= fields.value.length) return
  const copy = [...fields.value]
  const [item] = copy.splice(index, 1)
  copy.splice(next, 0, item)
  fields.value = copy
  try {
    await reorderFormFields(copy.map((f) => f.id))
    message.value = 'Urutan diperbarui.'
  } catch (e) {
    error.value = formatSupabaseError(e)
    await load()
  }
}

async function addCustom() {
  error.value = ''
  message.value = ''
  const key = draft.field_key.trim().toLowerCase().replace(/\s+/g, '_')
  if (!/^[a-z][a-z0-9_]{1,40}$/.test(key)) {
    error.value = 'Kunci field harus diawali huruf, hanya a-z, 0-9, underscore.'
    return
  }
  if (!draft.label.trim()) {
    error.value = 'Label wajib diisi.'
    return
  }
  try {
    await createCustomFormField({
      field_key: key,
      label: draft.label.trim(),
      help_text: draft.help_text.trim(),
      field_type: draft.field_type,
      min_words: draft.field_type === 'long_text' ? draft.min_words : null,
      required: draft.required,
      sort_order: (fields.value.length + 1) * 10,
    })
    showAdd.value = false
    draft.field_key = ''
    draft.label = ''
    draft.help_text = ''
    draft.field_type = 'long_text'
    draft.min_words = null
    draft.required = true
    message.value = 'Field baru ditambahkan.'
    await load()
  } catch (e) {
    error.value = formatSupabaseError(e)
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-4">
    <header class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 class="text-headline-md text-primary">Formulir pengajuan</h2>
        <p class="mt-1 text-body-sm text-on-surface-variant">
          Atur field Lampiran, syarat (min kata / wajib), dan urutan tampil untuk mahasiswa.
        </p>
      </div>
      <AppButton size="sm" @click="showAdd = !showAdd">
        <Plus class="h-4 w-4" :stroke-width="2" /> Tambah field
      </AppButton>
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

    <section
      v-if="showAdd"
      class="space-y-3 rounded-2xl border border-secondary/30 bg-surface p-4"
    >
      <h3 class="text-body-md font-semibold text-primary">Field kustom baru</h3>
      <div class="grid gap-3 sm:grid-cols-2">
        <div class="space-y-1">
          <label class="text-label-sm text-primary">Kunci (sistem)</label>
          <input
            v-model="draft.field_key"
            type="text"
            placeholder="contoh: methodology_notes"
            class="h-11 w-full rounded-xl border border-secondary bg-surface px-3 text-body-sm"
          />
        </div>
        <div class="space-y-1">
          <label class="text-label-sm text-primary">Label</label>
          <input
            v-model="draft.label"
            type="text"
            placeholder="Judul yang dilihat mahasiswa"
            class="h-11 w-full rounded-xl border border-secondary bg-surface px-3 text-body-sm"
          />
        </div>
        <div class="space-y-1">
          <label class="text-label-sm text-primary">Tipe</label>
          <select
            v-model="draft.field_type"
            class="h-11 w-full rounded-xl border border-secondary bg-surface px-3 text-body-sm"
          >
            <option value="long_text">Teks panjang</option>
            <option value="short_text">Teks singkat</option>
          </select>
        </div>
        <div v-if="draft.field_type === 'long_text'" class="space-y-1">
          <label class="text-label-sm text-primary">Min. kata</label>
          <input
            v-model.number="draft.min_words"
            type="number"
            min="0"
            class="h-11 w-full rounded-xl border border-secondary bg-surface px-3 text-body-sm"
          />
        </div>
      </div>
      <div class="space-y-1">
        <label class="text-label-sm text-primary">Petunjuk</label>
        <input
          v-model="draft.help_text"
          type="text"
          class="h-11 w-full rounded-xl border border-secondary bg-surface px-3 text-body-sm"
        />
      </div>
      <div class="flex items-center justify-between gap-3">
        <label class="text-body-sm text-on-surface">Wajib diisi</label>
        <AppToggle :model-value="draft.required" @update:model-value="draft.required = $event" />
      </div>
      <div class="flex gap-2">
        <AppButton variant="ghost" block @click="showAdd = false">Batal</AppButton>
        <AppButton block @click="addCustom">Simpan field</AppButton>
      </div>
    </section>

    <div v-if="loading" class="space-y-2">
      <div
        v-for="i in 4"
        :key="i"
        class="h-28 animate-pulse rounded-xl border border-secondary/20 bg-surface"
      />
    </div>

    <ul v-else class="space-y-3">
      <li
        v-for="(field, index) in fields"
        :key="field.id"
        class="rounded-2xl border border-secondary/25 bg-surface p-4"
      >
        <div class="mb-3 flex items-start justify-between gap-2">
          <div class="min-w-0">
            <p class="text-body-md font-semibold text-primary">{{ field.label }}</p>
            <p class="text-caption text-on-surface-variant">
              {{ field.field_key }} · {{ field.field_type }}
              <span v-if="field.is_system"> · sistem</span>
            </p>
          </div>
          <div class="flex shrink-0 gap-1">
            <button
              type="button"
              class="flex h-9 w-9 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-low"
              :disabled="index === 0"
              aria-label="Naikkan urutan"
              @click="move(index, -1)"
            >
              <ArrowUp class="h-4 w-4" :stroke-width="2" />
            </button>
            <button
              type="button"
              class="flex h-9 w-9 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-low"
              :disabled="index === fields.length - 1"
              aria-label="Turunkan urutan"
              @click="move(index, 1)"
            >
              <ArrowDown class="h-4 w-4" :stroke-width="2" />
            </button>
          </div>
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <div class="space-y-1 sm:col-span-2">
            <label class="text-label-sm text-primary">Label</label>
            <input
              v-model="field.label"
              type="text"
              class="h-11 w-full rounded-xl border border-secondary bg-surface px-3 text-body-sm"
            />
          </div>
          <div class="space-y-1 sm:col-span-2">
            <label class="text-label-sm text-primary">Petunjuk</label>
            <input
              v-model="field.help_text"
              type="text"
              class="h-11 w-full rounded-xl border border-secondary bg-surface px-3 text-body-sm"
            />
          </div>
          <div v-if="field.field_type === 'long_text'" class="space-y-1">
            <label class="text-label-sm text-primary">Min. kata</label>
            <input
              v-model.number="field.min_words"
              type="number"
              min="0"
              class="h-11 w-full rounded-xl border border-secondary bg-surface px-3 text-body-sm"
            />
          </div>
          <div v-if="field.field_type === 'references'" class="space-y-1">
            <label class="text-label-sm text-primary">Min. jumlah</label>
            <input
              v-model.number="field.min_count"
              type="number"
              min="0"
              class="h-11 w-full rounded-xl border border-secondary bg-surface px-3 text-body-sm"
            />
          </div>
        </div>

        <div class="mt-3 flex flex-wrap items-center gap-4">
          <div class="flex items-center gap-2">
            <span class="text-body-sm text-on-surface">Wajib</span>
            <AppToggle
              :model-value="field.required"
              @update:model-value="field.required = $event"
            />
          </div>
          <div class="flex items-center gap-2">
            <span class="text-body-sm text-on-surface">Aktif</span>
            <AppToggle
              :model-value="field.is_active"
              @update:model-value="field.is_active = $event"
            />
          </div>
          <div class="flex items-center gap-2">
            <span class="text-body-sm text-on-surface">Cetak lampiran</span>
            <AppToggle
              :model-value="field.print_on_attachment"
              @update:model-value="field.print_on_attachment = $event"
            />
          </div>
        </div>

        <div class="mt-3">
          <AppButton
            size="sm"
            :loading="savingId === field.id"
            @click="saveField(field)"
          >
            Simpan perubahan
          </AppButton>
        </div>
      </li>
    </ul>
  </div>
</template>
