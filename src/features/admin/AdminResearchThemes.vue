<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { GripVertical, Plus, Trash2 } from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import AppToggle from '@/components/AppToggle.vue'
import AppSelect from '@/components/AppSelect.vue'
import ConfirmModal from '@/components/ConfirmModal.vue'
import { formatSupabaseError } from '@/lib/supabase/errors'
import { getCurrentAcademicYearId } from '@/lib/supabase/proposals'
import {
  createResearchTheme,
  deleteResearchTheme,
  listResearchThemes,
  reorderResearchThemes,
  updateResearchTheme,
} from '@/lib/supabase/researchThemes'
import { listAcademicYears } from '@/lib/supabase/schedules'
import {
  CONCENTRATION_LABELS,
  type AcademicYear,
  type Concentration,
  type ResearchTheme,
} from '@/lib/supabase/types'

const years = ref<AcademicYear[]>([])
const yearId = ref<string | null>(null)
const concentration = ref<Concentration>('desain_web')
const themes = ref<ResearchTheme[]>([])
const loading = ref(true)
const adding = ref(false)
const savingId = ref<string | null>(null)
const deleting = ref(false)
const deletionTarget = ref<ResearchTheme | null>(null)
const message = ref('')
const error = ref('')
const dragFrom = ref<number | null>(null)
const dragOver = ref<number | null>(null)
const dragAllowedIndex = ref<number | null>(null)
let themeLoadRequest = 0

const draft = reactive({
  title: '',
  description: '',
})

const concentrationOptions = Object.entries(CONCENTRATION_LABELS) as [Concentration, string][]

const yearSelectOptions = computed(() =>
  years.value.map((y) => ({
    value: y.id,
    label: `${y.label}${y.is_current ? ' (berjalan)' : ''}`,
  })),
)

const concentrationSelectOptions = computed(() =>
  concentrationOptions.map(([val, label]) => ({ value: val, label })),
)
const yearLabel = computed(
  () => years.value.find((y) => y.id === yearId.value)?.label ?? 'Tahun akademik',
)

async function loadYears() {
  years.value = await listAcademicYears().catch(() => [])
  if (!yearId.value) {
    yearId.value =
      years.value.find((y) => y.is_current)?.id ??
      (await getCurrentAcademicYearId()) ??
      years.value[0]?.id ??
      null
  }
}

async function loadThemes() {
  const req = ++themeLoadRequest
  if (!yearId.value) {
    themes.value = []
    loading.value = false
    return
  }
  loading.value = true
  error.value = ''
  try {
    const rows = await listResearchThemes({
      academicYearId: yearId.value,
      concentration: concentration.value,
      activeOnly: false,
    })
    if (req !== themeLoadRequest) return
    themes.value = rows
  } catch (e) {
    if (req !== themeLoadRequest) return
    error.value = formatSupabaseError(e)
    themes.value = []
  } finally {
    if (req === themeLoadRequest) loading.value = false
  }
}

async function addTheme() {
  if (adding.value) return
  if (!yearId.value || !draft.title.trim()) {
    error.value = 'Judul tema wajib diisi.'
    return
  }
  adding.value = true
  error.value = ''
  message.value = ''
  try {
    await createResearchTheme({
      academic_year_id: yearId.value,
      concentration: concentration.value,
      title: draft.title.trim(),
      description: draft.description.trim(),
      sort_order: (themes.value.length + 1) * 10,
    })
    draft.title = ''
    draft.description = ''
    message.value = 'Tema ditambahkan.'
    await loadThemes()
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    adding.value = false
  }
}

async function saveTheme(theme: ResearchTheme) {
  if (savingId.value) return
  if (!theme.title.trim()) {
    error.value = 'Judul tema tidak boleh kosong.'
    return
  }
  savingId.value = theme.id
  error.value = ''
  message.value = ''
  try {
    await updateResearchTheme(theme.id, {
      title: theme.title.trim(),
      description: theme.description.trim(),
      is_active: theme.is_active,
    })
    theme.title = theme.title.trim()
    theme.description = theme.description.trim()
    message.value = 'Tema disimpan.'
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    savingId.value = null
  }
}

async function confirmRemoveTheme() {
  const theme = deletionTarget.value
  if (!theme || deleting.value) return
  deleting.value = true
  error.value = ''
  message.value = ''
  try {
    await deleteResearchTheme(theme.id)
    message.value = 'Tema dihapus.'
    deletionTarget.value = null
    await loadThemes()
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    deleting.value = false
  }
}

async function persistOrder(next: ResearchTheme[]) {
  themes.value = next
  try {
    await reorderResearchThemes(next.map((t) => t.id))
    message.value = 'Urutan tema diperbarui.'
  } catch (e) {
    error.value = formatSupabaseError(e)
    await loadThemes()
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
  const copy = [...themes.value]
  const [item] = copy.splice(from, 1)
  copy.splice(index, 0, item)
  void persistOrder(copy)
}

function onDragEnd() {
  dragFrom.value = null
  dragOver.value = null
  dragAllowedIndex.value = null
}

watch([yearId, concentration], () => {
  void loadThemes()
})

onMounted(async () => {
  await loadYears()
  if (!yearId.value) await loadThemes()
})
</script>

<template>
  <div class="space-y-4">
    <p class="text-body-sm text-on-surface-variant">
      Tema pokok penelitian untuk <strong>{{ yearLabel }}</strong>. Mahasiswa memilih dari daftar ini
      sesuai konsentrasi mereka (mengikuti surat edaran prodi).
    </p>

    <div class="grid gap-3 sm:grid-cols-2">
      <AppSelect
        v-model="yearId"
        label="Tahun akademik"
        :options="yearSelectOptions"
        placeholder="Pilih tahun"
      />
      <AppSelect
        v-model="concentration"
        label="Konsentrasi"
        :options="concentrationSelectOptions"
      />
    </div>

    <p
      v-if="message"
      class="rounded-xl bg-secondary-container px-4 py-3 text-body-sm text-on-secondary-container"
    >
      {{ message }}
    </p>
    <p
      v-if="error"
      class="rounded-xl bg-error-container px-4 py-3 text-body-sm text-on-error-container"
    >
      {{ error }}
    </p>

    <section class="space-y-3 rounded-2xl border border-secondary/30 bg-surface p-4">
      <p class="text-body-md font-semibold text-primary">
        Tambah tema
      </p>
      <input
        v-model="draft.title"
        type="text"
        placeholder="Contoh: Mobile App/Web App berbasis PWA"
        class="h-11 w-full rounded-xl border border-secondary bg-surface px-3 text-body-sm"
      >
      <input
        v-model="draft.description"
        type="text"
        placeholder="Catatan singkat (opsional)"
        class="h-10 w-full rounded-xl border border-secondary/60 bg-surface px-3 text-body-sm"
      >
      <AppButton
        size="sm"
        :loading="adding"
        @click="addTheme"
      >
        <Plus
          class="h-4 w-4"
          :stroke-width="2"
        /> Tambah tema
      </AppButton>
    </section>

    <div
      v-if="loading"
      class="space-y-2"
    >
      <div
        v-for="i in 3"
        :key="i"
        class="h-16 animate-pulse rounded-xl border border-secondary/20 bg-surface"
      />
    </div>

    <ul
      v-else-if="themes.length"
      class="space-y-2"
    >
      <li
        v-for="(theme, index) in themes"
        :key="theme.id"
        :draggable="dragAllowedIndex === index"
        class="flex items-start gap-2 rounded-xl border bg-surface p-3"
        :class="dragOver === index ? 'border-secondary ring-2 ring-secondary/30' : 'border-secondary/25'"
        @dragstart="onDragStart(index, $event)"
        @dragover="onDragOver(index, $event)"
        @drop="onDrop(index, $event)"
        @dragend="onDragEnd"
      >
        <button
          type="button"
          class="mt-1 cursor-grab rounded-lg p-1 text-on-surface-variant hover:bg-surface-container-low"
          aria-label="Seret urutan"
          @pointerdown="dragAllowedIndex = index"
          @pointerup="dragAllowedIndex = null"
        >
          <GripVertical
            class="h-4 w-4"
            :stroke-width="2"
          />
        </button>
        <div class="min-w-0 flex-1 space-y-2">
          <input
            v-model="theme.title"
            type="text"
            class="h-10 w-full border-0 border-b border-outline-variant bg-transparent text-body-sm font-medium focus:border-secondary focus:ring-0"
          >
          <input
            v-model="theme.description"
            type="text"
            placeholder="Deskripsi"
            class="h-9 w-full border-0 border-b border-outline-variant/50 bg-transparent text-caption focus:border-secondary focus:ring-0"
          >
          <div class="flex flex-wrap items-center gap-3">
            <div class="flex items-center gap-2">
              <span class="text-caption">Aktif</span>
              <AppToggle
                :model-value="theme.is_active"
                :aria-label="'Aktifkan tema: ' + theme.title"
                @update:model-value="theme.is_active = $event"
              />
            </div>
            <AppButton
              size="sm"
              variant="ghost"
              :loading="savingId === theme.id"
              @click="saveTheme(theme)"
            >
              Simpan
            </AppButton>
            <button
              type="button"
              class="rounded-lg p-1.5 text-error hover:bg-error-container/30"
              aria-label="Hapus tema"
              @click="deletionTarget = theme"
            >
              <Trash2
                class="h-4 w-4"
                :stroke-width="2"
              />
            </button>
          </div>
        </div>
      </li>
    </ul>

    <p
      v-else
      class="rounded-xl border border-dashed border-secondary/40 bg-surface/60 px-4 py-8 text-center text-body-sm text-on-surface-variant"
    >
      Belum ada tema untuk konsentrasi ini. Tambahkan sesuai surat edaran prodi.
    </p>
    <ConfirmModal
      :open="Boolean(deletionTarget)"
      :loading="deleting"
      title="Hapus tema penelitian?"
      confirm-label="Hapus tema"
      variant="danger"
      @cancel="deletionTarget = null"
      @confirm="confirmRemoveTheme"
    >
      Tema <strong>{{ deletionTarget?.title }}</strong> akan dihapus dari daftar pilihan.
    </ConfirmModal>
  </div>
</template>
