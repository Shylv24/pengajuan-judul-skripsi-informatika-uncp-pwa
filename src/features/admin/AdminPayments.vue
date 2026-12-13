<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  Upload,
  Wallet,
  CheckCircle2,
  AlertTriangle,
  History,
  RefreshCw,
} from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import AppDisclosure from '@/components/AppDisclosure.vue'
import AppSelect from '@/components/AppSelect.vue'
import ConfirmModal from '@/components/ConfirmModal.vue'
import {
  getCurrentAcademicPeriod,
  listAcademicPeriods,
} from '@/lib/supabase/academicPeriods'
import {
  importPayments,
  listPaymentImports,
  parsePaymentCsv,
  type ParsedPaymentRow,
  type PaymentImportWithRelations,
} from '@/lib/supabase/payments'
import { formatSupabaseError } from '@/lib/supabase/errors'
import { formatDate } from '@/lib/format'
import type { AcademicPeriod, PaymentImportResult } from '@/lib/supabase/types'

const emit = defineEmits<{ updated: [] }>()

const periods = ref<AcademicPeriod[]>([])
const currentPeriod = ref<AcademicPeriod | null>(null)
const selectedPeriodId = ref<string | null>(null)

const rows = ref<ParsedPaymentRow[]>([])
const invalidRows = ref<{ lineNumber: number; raw: string; reason: string }[]>([])
const detectedHeader = ref(false)
const fileName = ref('')
const isDragging = ref(false)
const csvInputRef = ref<HTMLInputElement | null>(null)

const imports = ref<PaymentImportWithRelations[]>([])
const lastResult = ref<PaymentImportResult | null>(null)
const loading = ref(true)
const importing = ref(false)
const error = ref('')
const message = ref('')
const expandedImportId = ref<string | null>(null)

const periodSelectOptions = computed(() => [
  { value: null, label: '— Pilih periode —', disabled: true },
  ...periods.value.map((p) => ({ value: p.id, label: p.label ?? p.term })),
])

const previewRows = computed(() => rows.value.slice(0, 5))
const totalPreviewRows = computed(() => rows.value.length + invalidRows.value.length)

const hasValidRows = computed(() => rows.value.length > 0)
const canSubmit = computed(
  () => hasValidRows.value && !!selectedPeriodId.value && !importing.value,
)

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [periodRows, current] = await Promise.all([
      listAcademicPeriods(),
      getCurrentAcademicPeriod(),
    ])
    periods.value = periodRows.sort((a, b) => {
      const ya = a.academic_year?.label ?? ''
      const yb = b.academic_year?.label ?? ''
      if (ya !== yb) return yb.localeCompare(ya, 'id')
      if (a.term !== b.term) return a.term === 'ganjil' ? -1 : 1
      return 0
    })
    currentPeriod.value = current
    if (!selectedPeriodId.value) {
      selectedPeriodId.value = current?.id ?? periods.value[0]?.id ?? null
    }
    await loadImports()
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    loading.value = false
  }
}

async function loadImports() {
  try {
    imports.value = await listPaymentImports(20)
  } catch (e) {
    imports.value = []
    // Non-blocking — keep the page usable even if audit fetch fails.
    console.warn('listPaymentImports failed:', formatSupabaseError(e))
  }
}

async function processFile(file: File) {
  message.value = ''
  error.value = ''
  lastResult.value = null
  fileName.value = file.name

  if (!/\.csv$/i.test(file.name) && file.type !== 'text/csv') {
    error.value = 'File harus berekstensi .csv'
    return
  }
  if (file.size > 5 * 1024 * 1024) {
    error.value = 'Ukuran CSV maksimal 5 MB'
    return
  }

  try {
    const text = await file.text()
    const parsed = parsePaymentCsv(text)
    rows.value = parsed.rows
    invalidRows.value = parsed.invalidRows
    detectedHeader.value = parsed.detectedHeader
    if (rows.value.length === 0) {
      error.value = 'Tidak ada baris NIM valid pada CSV.'
    }
  } catch (e) {
    error.value = formatSupabaseError(e)
    rows.value = []
  }
}

async function onFileSelected(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (file) {
    await processFile(file)
  }
  resetFileInput(input)
}

function onDrop(event: DragEvent) {
  isDragging.value = false
  const file = event.dataTransfer?.files?.[0]
  if (file) {
    processFile(file)
  }
}

function resetFileInput(input: HTMLInputElement) {
  // Allow re-selecting the same file to trigger `change` again.
  input.value = ''
}

const confirmOpen = ref(false)

function openImportConfirm() {
  if (!canSubmit.value) return
  confirmOpen.value = true
}

async function doImport() {
  if (!selectedPeriodId.value || importing.value) return
  importing.value = true
  error.value = ''
  message.value = ''
  try {
    const result = await importPayments(rows.value, selectedPeriodId.value, fileName.value)
    lastResult.value = result
    message.value = `Import selesai: ${result.matched} NIM cocok, ${result.unmatchedCount} tidak ditemukan, ${result.autoApproved} verifikasi otomatis disetujui.`
    rows.value = []
    invalidRows.value = []
    fileName.value = ''
    emit('updated')
    await loadImports()
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    importing.value = false
    confirmOpen.value = false
  }
}

function toggleImportDetail(id: string) {
  expandedImportId.value = expandedImportId.value === id ? null : id
}

onMounted(load)
</script>

<template>
  <div class="space-y-5">
    <p class="text-body-sm text-on-surface-variant">
      Import daftar NIM yang sudah membayar registrasi semester. Sistem mencocokkan tiap NIM
      dengan profil mahasiswa, menandai registrasi aktif, dan
      menyetujui verifikasi tertunda secara otomatis bila seluruh kriteria kelayakan terpenuhi.
      NIM yang tidak ditemukan tetap menunggu peninjauan manual admin pada tab Verifikasi.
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
      class="panel-enter rounded-xl bg-success/10 px-3 py-2 text-caption font-medium text-success"
      role="status"
    >
      {{ message }}
    </p>

    <section class="rounded-2xl border border-secondary/25 bg-surface p-4 lg:p-5">
      <h3 class="flex items-center gap-2 text-headline-md text-primary">
        <Upload
          class="h-5 w-5"
          :stroke-width="2"
        /> Import Pembayaran
      </h3>

      <div class="mt-3 space-y-3">
        <AppSelect
          :model-value="selectedPeriodId"
          label="Periode akademik (target import)"
          :options="periodSelectOptions"
          @update:model-value="selectedPeriodId = $event as string | null"
        />

        <div class="space-y-1 text-caption text-on-surface-variant">
          <p class="font-medium text-on-surface">Format CSV:</p>
          <ul class="ml-4 list-disc space-y-0.5">
            <li>Kolom wajib: <code class="rounded bg-surface-container-low px-1">nim</code>.</li>
            <li>
              Kolom opsional: <code class="rounded bg-surface-container-low px-1">paid_at</code>
              (format tanggal ISO atau YYYY-MM-DD).
            </li>
            <li>Baris header (mis. <code>nim,paid_at</code>) opsional — dideteksi otomatis.</li>
          </ul>
        </div>

        <div
          class="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center text-body-sm transition-colors"
          :class="isDragging ? 'border-primary bg-primary-container/20 text-primary' : 'border-secondary/40 bg-surface-container-low/30 text-on-surface-variant hover:border-secondary hover:bg-surface-container-low/60'"
          role="button"
          tabindex="0"
          @click="csvInputRef?.click()"
          @keydown.enter.prevent="csvInputRef?.click()"
          @keydown.space.prevent="csvInputRef?.click()"
          @dragover.prevent="isDragging = true"
          @dragenter.prevent="isDragging = true"
          @dragleave.prevent="isDragging = false"
          @drop.prevent="onDrop"
        >
          <Upload
            class="h-5 w-5 pointer-events-none"
            :stroke-width="2"
          />
          <span class="pointer-events-none">{{ fileName || 'Pilih atau seret file CSV…' }}</span>
          <input
            ref="csvInputRef"
            type="file"
            accept=".csv,text/csv"
            class="hidden"
            @change="onFileSelected"
          >
        </div>

        <div
          v-if="hasValidRows || invalidRows.length"
          class="space-y-3 rounded-xl border border-outline-variant/50 bg-surface-container-low/40 p-3"
        >
          <p class="text-body-sm text-on-surface">
            Pratinjau <span class="font-semibold">{{ totalPreviewRows }}</span> baris dari CSV,
            <span v-if="detectedHeader" class="text-success">header terdeteksi</span>
            <span
              v-else
              class="text-on-tertiary-container"
            >tanpa header</span>.
            Valid: <span class="font-semibold text-success">{{ rows.length }}</span>.
            Tidak valid: <span class="font-semibold text-error">{{ invalidRows.length }}</span>.
          </p>

          <div
            v-if="previewRows.length"
            class="overflow-x-auto"
          >
            <table class="w-full text-left text-caption">
              <thead class="text-label-sm text-on-surface-variant">
                <tr>
                  <th class="px-2 py-1">#</th>
                  <th class="px-2 py-1">NIM</th>
                  <th class="px-2 py-1">paid_at</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(r, i) in previewRows"
                  :key="i"
                  class="text-on-surface"
                >
                  <td class="px-2 py-0.5">{{ i + 1 }}</td>
                  <td class="px-2 py-0.5 font-mono">{{ r.nim }}</td>
                  <td class="px-2 py-0.5">{{ r.paid_at ?? '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <AppDisclosure
            v-if="invalidRows.length"
            :label="'Baris tidak valid (' + invalidRows.length + ')'"
            class="rounded-lg bg-error-container p-2 text-caption text-on-error-container"
          >
            <ul class="space-y-0.5 px-2">
              <li
                v-for="r in invalidRows.slice(0, 50)"
                :key="r.lineNumber"
              >
                Baris {{ r.lineNumber }}: {{ r.reason }} — <code>{{ r.raw }}</code>
              </li>
              <li v-if="invalidRows.length > 50">
                …dan {{ invalidRows.length - 50 }} baris lainnya.
              </li>
            </ul>
          </AppDisclosure>
        </div>

        <div class="flex flex-wrap gap-2">
          <AppButton
            :loading="importing"
            :disabled="!canSubmit"
            @click="openImportConfirm"
          >
            <Upload
              class="h-4 w-4"
              :stroke-width="2"
            /> Import {{ rows.length }} baris
          </AppButton>
          <AppButton
            variant="ghost"
            @click="loadImports"
          >
            <RefreshCw
              class="h-4 w-4"
              :stroke-width="2"
            /> Muat ulang riwayat
          </AppButton>
        </div>
      </div>
    </section>

    <ConfirmModal
      :open="confirmOpen"
      title="Konfirmasi import pembayaran"
      confirm-label="Import"
      :loading="importing"
      @confirm="doImport"
      @cancel="confirmOpen = false"
    >
      <p>
        Tambahkan {{ rows.length }} baris pembayaran ke periode
        <strong>{{ periods.find((p) => p.id === selectedPeriodId)?.label ?? '?' }}</strong>.
      </p>
      <p class="mt-2">
        Mahasiswa dengan NIM cocok akan ditandai registrasi aktif. Verifikasi tertunda akan
        disetujui otomatis bila seluruh kriteria kelayakan sudah terpenuhi.
      </p>
    </ConfirmModal>

    <section
      v-if="lastResult"
      class="panel-enter rounded-2xl border border-success/30 bg-success/5 p-4"
    >
      <h3 class="flex items-center gap-2 text-body-md font-bold text-success">
        <CheckCircle2
          class="h-5 w-5"
          :stroke-width="2"
        /> Hasil Import Terakhir
      </h3>
      <div class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div class="rounded-xl bg-surface px-3 py-2 text-center">
          <p class="text-label-sm text-on-surface-variant">Cocok</p>
          <p class="text-headline-md font-bold text-primary">{{ lastResult.matched }}</p>
        </div>
        <div class="rounded-xl bg-surface px-3 py-2 text-center">
          <p class="text-label-sm text-on-surface-variant">Baru</p>
          <p class="text-headline-md font-bold text-primary">{{ lastResult.inserted }}</p>
        </div>
        <div class="rounded-xl bg-surface px-3 py-2 text-center">
          <p class="text-label-sm text-on-surface-variant">Diperbarui</p>
          <p class="text-headline-md font-bold text-primary">{{ lastResult.updated }}</p>
        </div>
        <div class="rounded-xl bg-surface px-3 py-2 text-center">
          <p class="text-label-sm text-on-surface-variant">Auto-approve</p>
          <p class="text-headline-md font-bold text-primary">{{ lastResult.autoApproved }}</p>
        </div>
      </div>

      <AppDisclosure
        v-if="lastResult.unmatchedCount > 0"
        :label="lastResult.unmatchedCount + ' NIM tidak ditemukan'"
        class="mt-3 rounded-lg border border-outline-variant bg-surface p-2 text-caption text-on-surface"
      >
        <p class="px-2">Periksa NIM berikut secara manual.</p>
        <p class="wrap-anywhere px-2 font-mono">
          {{ lastResult.unmatchedNims.filter(Boolean).join(', ') || '—' }}
        </p>
      </AppDisclosure>
    </section>

    <section>
      <h3 class="flex items-center gap-2 text-headline-md text-primary">
        <History
          class="h-5 w-5"
          :stroke-width="2"
        /> Riwayat Import
      </h3>

      <div
        v-if="loading"
        class="mt-3 space-y-3"
      >
        <div
          v-for="i in 2"
          :key="i"
          class="h-20 animate-pulse rounded-2xl border border-secondary/20 bg-surface"
        />
      </div>

      <div
        v-else-if="imports.length"
        class="mt-3 space-y-3"
      >
        <div
          v-for="imp in imports"
          :key="imp.id"
          class="rounded-2xl border border-secondary/20 bg-surface p-4"
        >
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="text-body-md font-semibold text-primary">
                {{ imp.file_name || 'CSV tanpa nama' }}
              </p>
              <p class="text-caption text-on-surface-variant">
                {{ formatDate(imp.created_at) }} ·
                {{ imp.importer?.full_name ?? 'Admin' }} ·
                Periode {{ imp.academic_period?.label ?? imp.academic_period_id.slice(0, 8) }}
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="inline-flex items-center gap-1 rounded-full bg-success/15 px-2.5 py-0.5 text-label-sm text-success">
                <CheckCircle2
                  class="h-3.5 w-3.5"
                  :stroke-width="2"
                /> {{ imp.matched_count }} cocok
              </span>
              <span
                v-if="imp.unmatched_count > 0"
                class="inline-flex items-center gap-1 rounded-full bg-tertiary-fixed-dim/30 px-2.5 py-0.5 text-label-sm text-on-tertiary-fixed-variant dark:bg-tertiary-container/50 dark:text-on-tertiary-container"
              >
                <AlertTriangle
                  class="h-3.5 w-3.5"
                  :stroke-width="2"
                /> {{ imp.unmatched_count }} tidak ada
              </span>
              <span
                v-if="imp.auto_approved_count > 0"
                class="inline-flex items-center gap-1 rounded-full bg-secondary-container/60 px-2.5 py-0.5 text-label-sm text-on-secondary-container"
              >
                <CheckCircle2
                  class="h-3.5 w-3.5"
                  :stroke-width="2"
                /> {{ imp.auto_approved_count }} verifikasi
              </span>
            </div>
          </div>

          <button
            class="mt-2 inline-flex items-center gap-1 text-label-sm text-secondary hover:underline"
            @click="toggleImportDetail(imp.id)"
          >
            {{ expandedImportId === imp.id ? 'Sembunyikan' : 'Tampilkan' }} statistik detail
          </button>
          <div
            v-if="expandedImportId === imp.id"
            class="panel-enter mt-2 grid grid-cols-2 gap-2 text-caption sm:grid-cols-4"
          >
            <div class="rounded-lg bg-surface-container-low/60 px-2.5 py-1.5">
              <span class="block text-label-sm text-on-surface-variant">Total baris</span>
              <span class="font-semibold text-on-surface">{{ imp.row_count }}</span>
            </div>
            <div class="rounded-lg bg-surface-container-low/60 px-2.5 py-1.5">
              <span class="block text-label-sm text-on-surface-variant">Cocok</span>
              <span class="font-semibold text-success">{{ imp.matched_count }}</span>
            </div>
            <div class="rounded-lg bg-surface-container-low/60 px-2.5 py-1.5">
              <span class="block text-label-sm text-on-surface-variant">Tidak ada</span>
              <span class="font-semibold text-on-tertiary-container">{{ imp.unmatched_count }}</span>
            </div>
            <div class="rounded-lg bg-surface-container-low/60 px-2.5 py-1.5">
              <span class="block text-label-sm text-on-surface-variant">Auto-approve</span>
              <span class="font-semibold text-primary">{{ imp.auto_approved_count }}</span>
            </div>
          </div>
        </div>
      </div>

      <p
        v-else
        class="mt-3 rounded-2xl border border-dashed border-secondary/40 bg-surface/60 py-8 text-center text-body-sm text-on-surface-variant"
      >
        <Wallet
          class="mx-auto mb-2 h-8 w-8"
          :stroke-width="1.75"
        />
        Belum ada import yang dicatat.
      </p>
    </section>
  </div>
</template>
