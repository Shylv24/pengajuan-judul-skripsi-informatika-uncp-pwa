<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  BookOpen,
  Plus,
  Trash2,
  Pencil,
  Download,
  Save,
  X,
  RefreshCw,
} from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import ConfirmModal from '@/components/ConfirmModal.vue'
import AppToggle from '@/components/AppToggle.vue'
import AppSelect from '@/components/AppSelect.vue'
import {
  WRITING_GUIDE_CATEGORY_LABELS,
  createWritingGuide,
  deleteWritingGuide,
  guideDownloadUrl,
  listWritingGuides,
  updateWritingGuide,
} from '@/lib/supabase/writingGuides'
import { formatSupabaseError } from '@/lib/supabase/errors'
import { formatDate } from '@/lib/format'
import { useAuthStore } from '@/stores/auth'
import type { WritingGuide, WritingGuideCategory } from '@/lib/supabase/types'

const auth = useAuthStore()

const guides = ref<WritingGuide[]>([])
const loading = ref(true)
const saving = ref(false)
const togglingId = ref<string | null>(null)
const deleting = ref<string | null>(null)
const deletionTarget = ref<WritingGuide | null>(null)
const error = ref('')
const message = ref('')
const showCreate = ref(false)
const editingId = ref<string | null>(null)

const draft = ref({
  title: '',
  description: '',
  category: 'proposal' as WritingGuideCategory,
  visibleAfterApproval: true,
  sortOrder: 0,
})
const file = ref<File | null>(null)
const fileLabel = ref('')
const fileInputRef = ref<HTMLInputElement | null>(null)
const isDragging = ref(false)

const categoryOptions = computed(() =>
  (Object.entries(WRITING_GUIDE_CATEGORY_LABELS) as [WritingGuideCategory, string][]).map(
    ([value, label]) => ({ value, label }),
  ),
)

async function load() {
  loading.value = true
  error.value = ''
  try {
    // Admin views all guides (active + inactive) by passing activeOnly=false.
    guides.value = await listWritingGuides({ activeOnly: false })
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    loading.value = false
  }
}

function resetDraft() {
  draft.value = {
    title: '',
    description: '',
    category: 'proposal',
    visibleAfterApproval: true,
    sortOrder: 0,
  }
  file.value = null
  fileLabel.value = ''
  editingId.value = null
}

function openCreate() {
  resetDraft()
  showCreate.value = true
}

function processFile(f: File) {
  error.value = ''
  message.value = ''
  if (f.type !== 'application/pdf' && !/\.pdf$/i.test(f.name)) {
    error.value = 'File harus berekstensi .pdf'
    return
  }
  if (f.size > 10 * 1024 * 1024) {
    error.value = 'Ukuran maksimal PDF 10 MB'
    return
  }
  file.value = f
  fileLabel.value = f.name
}

function onFileSelected(event: Event) {
  const input = event.target as HTMLInputElement
  const f = input.files?.[0]
  if (f) processFile(f)
  input.value = ''
}

function onDrop(event: DragEvent) {
  isDragging.value = false
  const f = event.dataTransfer?.files?.[0]
  if (!f) return
  processFile(f)
}

function triggerFileInput() {
  fileInputRef.value?.click()
}

async function saveDraft() {
  if (saving.value) return
  error.value = ''
  message.value = ''
  if (!draft.value.title.trim()) {
    error.value = 'Judul panduan wajib diisi.'
    return
  }
  if (!editingId.value && !file.value) {
    error.value = 'File PDF panduan wajib diunggah untuk panduan baru.'
    return
  }
  if (!auth.userId) {
    error.value = 'Sesi habis. Silakan masuk kembali.'
    return
  }

  saving.value = true
  try {
    if (editingId.value) {
      const updated = await updateWritingGuide(editingId.value, {
        title: draft.value.title.trim(),
        description: draft.value.description.trim(),
        category: draft.value.category,
        visible_after_approval: draft.value.visibleAfterApproval,
        sort_order: draft.value.sortOrder,
      })
      const idx = guides.value.findIndex((g) => g.id === updated.id)
      if (idx >= 0) guides.value[idx] = updated
      message.value = 'Panduan diperbarui.'
    } else {
      if (!file.value) throw new Error('File panduan wajib diunggah.')
      const created = await createWritingGuide({
        title: draft.value.title,
        description: draft.value.description,
        category: draft.value.category,
        file: file.value,
        visibleAfterApproval: draft.value.visibleAfterApproval,
        createdBy: auth.userId,
        sortOrder: draft.value.sortOrder,
      })
      guides.value = [...guides.value, created].sort((a, b) => a.sort_order - b.sort_order)
      message.value = 'Panduan ditambahkan.'
    }
    showCreate.value = false
    resetDraft()
    await load()
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    saving.value = false
  }
}

function editGuide(g: WritingGuide) {
  editingId.value = g.id
  draft.value = {
    title: g.title,
    description: g.description,
    category: g.category,
    visibleAfterApproval: g.visible_after_approval,
    sortOrder: g.sort_order,
  }
  file.value = null
  fileLabel.value = ''
  showCreate.value = true
}

async function removeGuide() {
  const g = deletionTarget.value
  if (!g || deleting.value) return

  deleting.value = g.id
  error.value = ''
  message.value = ''
  try {
    await deleteWritingGuide(g.id, g.file_path)
    guides.value = guides.value.filter((x) => x.id !== g.id)
    message.value = 'Panduan dihapus.'
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    deleting.value = null
    deletionTarget.value = null
  }
}

async function toggleActive(g: WritingGuide) {
  if (togglingId.value) return
  togglingId.value = g.id
  error.value = ''
  try {
    const updated = await updateWritingGuide(g.id, { is_active: !g.is_active })
    const idx = guides.value.findIndex((x) => x.id === updated.id)
    if (idx >= 0) guides.value[idx] = updated
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    togglingId.value = null
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-5">
    <p class="text-body-sm text-on-surface-variant">
      Unggah dokumen panduan (PDF) bagi mahasiswa. Pilih apakah panduan selalu tampil di beranda
      mahasiswa atau hanya muncul setelah judul disetujui Kaprodi.
    </p>

    <p
      v-if="error"
      class="rounded-xl bg-error-container px-3 py-2 text-caption text-on-error-container"
      role="alert"
    >
      {{ error }}
    </p>
    <p
      v-if="message"
      class="rounded-xl bg-success/10 px-3 py-2 text-caption font-medium text-success"
      role="status"
    >
      {{ message }}
    </p>

    <div class="flex flex-wrap gap-2">
      <AppButton @click="openCreate">
        <Plus
          class="h-4 w-4"
          :stroke-width="2"
        /> Tambah Panduan
      </AppButton>
      <AppButton
        variant="ghost"
        @click="load"
      >
        <RefreshCw
          class="h-4 w-4"
          :stroke-width="2"
        /> Muat ulang
      </AppButton>
    </div>

    <div
      v-if="loading"
      class="space-y-3"
    >
      <div
        v-for="i in 2"
        :key="i"
        class="h-24 animate-pulse rounded-2xl border border-secondary/20 bg-surface"
      />
    </div>

    <ul
      v-else-if="guides.length"
      class="space-y-3"
    >
      <li
        v-for="g in guides"
        :key="g.id"
        class="rounded-2xl border border-secondary/25 bg-surface p-4"
        :class="{ 'opacity-60': !g.is_active }"
      >
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <h4 class="text-body-md font-bold text-primary">
                {{ g.title }}
              </h4>
              <span class="rounded-full bg-secondary-container/60 px-2.5 py-0.5 text-label-sm text-on-secondary-container">
                {{ WRITING_GUIDE_CATEGORY_LABELS[g.category] ?? g.category }}
              </span>
              <span
                v-if="!g.is_active"
                class="rounded-full bg-error-container/40 px-2.5 py-0.5 text-label-sm text-on-error-container"
              >
                Nonaktif
              </span>
            </div>
            <p
              v-if="g.description"
              class="mt-1 text-caption text-on-surface-variant"
            >
              {{ g.description }}
            </p>
            <p class="mt-1 text-caption text-on-surface-variant">
              {{ g.file_size_kb > 0 ? `${g.file_size_kb} KB · ` : '' }}{{
                formatDate(g.created_at)
              }}
              <span v-if="g.visible_after_approval">· Tampil setelah disetujui</span>
              <span v-else>· Tampil selalu</span>
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-1.5">
            <div class="flex items-center justify-between rounded-xl bg-surface-container-low/60 px-2.5 py-1.5">
              <span class="mr-2 text-label-sm text-on-surface">Aktif</span>
              <AppToggle
                :model-value="g.is_active"
                :disabled="togglingId === g.id"
                :aria-label="'Aktifkan panduan: ' + g.title"
                @update:model-value="toggleActive(g)"
              />
            </div>
            <a
              :href="guideDownloadUrl(g.file_path)"
              target="_blank"
              rel="noopener noreferrer"
              :aria-label="'Unduh panduan ' + g.title"
              class="inline-flex items-center justify-center gap-2 rounded-xl border border-secondary px-3 py-2 text-label-sm font-semibold text-secondary hover:bg-secondary-container"
            >
              <Download
                class="h-4 w-4"
                :stroke-width="2"
              />
            </a>
            <AppButton
              variant="ghost"
              size="sm"
              :aria-label="'Edit panduan ' + g.title"
              @click="editGuide(g)"
            >
              <Pencil
                class="h-4 w-4"
                :stroke-width="2"
              />
            </AppButton>
            <AppButton
              variant="danger"
              size="sm"
              :loading="deleting === g.id"
              :aria-label="'Hapus panduan ' + g.title"
              @click="deletionTarget = g"
            >
              <Trash2
                class="h-4 w-4"
                :stroke-width="2"
              />
            </AppButton>
          </div>
        </div>
      </li>
    </ul>

    <div
      v-else
      class="rounded-2xl border border-dashed border-secondary/40 bg-surface/60 py-10 text-center text-body-sm text-on-surface-variant"
    >
      <BookOpen
        class="mx-auto mb-2 h-10 w-10 pointer-events-none"
        :stroke-width="1.75"
      />
      Belum ada panduan. Klik Tambah Panduan untuk mengunggah PDF.
    </div>

    <!-- Form Tambah/Edit (di-mount saat diperlukan) -->
    <div
      v-if="showCreate"
      class="panel-enter rounded-2xl border border-secondary/25 bg-surface p-4 lg:p-5"
    >
      <div class="mb-3 flex items-center justify-between">
        <h3 class="text-headline-md text-primary">
          {{ editingId ? 'Edit Panduan' : 'Tambah Panduan' }}
        </h3>
        <button
          type="button"
          class="rounded-full p-1.5 text-on-surface-variant hover:bg-surface-container-low"
          aria-label="Tutup"
          @click="showCreate = false"
        >
          <X
            class="h-5 w-5"
            :stroke-width="2"
          />
        </button>
      </div>

      <div class="space-y-3">
        <label class="block text-label-sm text-on-surface-variant">
          Judul
          <input
            v-model="draft.title"
            type="text"
            class="mt-0.5 h-10 w-full rounded-lg border border-secondary bg-surface px-2.5 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary"
            placeholder="mis. Panduan Penulisan Proposal Skripsi"
          >
        </label>

        <label class="block text-label-sm text-on-surface-variant">
          Deskripsi (opsional)
          <textarea
            v-model="draft.description"
            rows="2"
            class="mt-0.5 w-full rounded-lg border border-secondary bg-surface px-2.5 py-2 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary"
            placeholder="Penjelasan singkat isi panduan"
          />
        </label>

        <AppSelect
          :model-value="draft.category"
          label="Kategori"
          :options="categoryOptions"
          @update:model-value="draft.category = $event as WritingGuideCategory"
        />

        <label class="block text-label-sm text-on-surface-variant">
          Urutan tampil
          <input
            v-model.number="draft.sortOrder"
            type="number"
            min="0"
            class="mt-0.5 h-10 w-full rounded-lg border border-secondary bg-surface px-2.5 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary"
          >
        </label>

        <div class="flex items-center justify-between rounded-xl bg-surface-container-low/60 px-3 py-2">
          <span class="text-body-sm text-on-surface">Tampil setelah judul disetujui</span>
          <AppToggle v-model="draft.visibleAfterApproval" aria-label="Tampil setelah judul disetujui" />
        </div>

        <div
          v-if="!editingId"
          class="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center text-body-sm transition-colors"
          :class="isDragging ? 'border-primary bg-primary-container/20 text-primary' : 'border-secondary/40 bg-surface-container-low/30 text-on-surface-variant hover:border-secondary hover:bg-surface-container-low/60'"
          role="button"
          tabindex="0"
          @click="triggerFileInput"
          @keydown.enter.prevent="triggerFileInput"
          @keydown.space.prevent="triggerFileInput"
          @dragover.prevent="isDragging = true"
          @dragenter.prevent="isDragging = true"
          @dragleave.prevent="isDragging = false"
          @drop.prevent="onDrop"
        >
          <Plus
            class="h-5 w-5 pointer-events-none"
            :stroke-width="2"
          />
          <span class="pointer-events-none">{{ fileLabel || 'Pilih atau seret file PDF (maks 10 MB)…' }}</span>
          <input
            ref="fileInputRef"
            type="file"
            accept="application/pdf,.pdf"
            class="hidden"
            @change="onFileSelected"
          >
        </div>

        <p
          v-if="editingId"
          class="rounded-lg bg-secondary-container/30 px-3 py-2 text-caption text-on-surface-variant"
        >
          File PDF tidak diubah saat edit. Untuk mengganti file, hapus panduan ini dan unggah ulang.
        </p>

        <div class="flex flex-wrap gap-2">
          <AppButton
            :loading="saving"
            @click="saveDraft"
          >
            <Save
              class="h-4 w-4"
              :stroke-width="2"
            /> Simpan
          </AppButton>
          <AppButton
            variant="ghost"
            @click="showCreate = false"
          >
            Batal
          </AppButton>
        </div>
      </div>
    </div>
    <ConfirmModal
      :open="Boolean(deletionTarget)"
      :loading="Boolean(deleting)"
      :confirmation-text="deletionTarget ? 'HAPUS PANDUAN ' + deletionTarget.title : undefined"
      title="Hapus panduan"
      confirm-label="Hapus panduan"
      variant="danger"
      @cancel="deletionTarget = null"
      @confirm="removeGuide"
    >
      Panduan <strong>{{ deletionTarget?.title }}</strong> beserta file PDF akan dihapus secara permanen.
    </ConfirmModal>
  </div>
</template>
