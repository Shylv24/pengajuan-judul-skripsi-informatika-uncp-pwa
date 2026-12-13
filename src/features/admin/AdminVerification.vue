<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { DialogTitle } from '@headlessui/vue'
import { ClipboardCheck, Search, X } from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import AppDialog from '@/components/AppDialog.vue'
import AppToggle from '@/components/AppToggle.vue'
import AppSelect from '@/components/AppSelect.vue'
import { useAuthStore } from '@/stores/auth'
import { sendPushNotification } from '@/lib/supabase/notify'
import { formatDate } from '@/lib/format'
import { formatSupabaseError } from '@/lib/supabase/errors'
import {
  listPendingVerificationRequests,
  reviewVerificationRequest,
  type VerificationRequestWithStudent,
} from '@/lib/supabase/verification'
import { CONCENTRATION_LABELS, type Concentration } from '@/lib/supabase/types'
import AdminQueuePagination from './AdminQueuePagination.vue'
import { ADMIN_QUEUE_PAGE_SIZE, readAdminQueue } from './adminQueue'

const auth = useAuthStore()
const emit = defineEmits<{ updated: [] }>()

const requests = ref<VerificationRequestWithStudent[]>([])
const loading = ref(true)
const loadFailed = ref(false)
const query = ref('')
const page = ref(1)
const search = ref<HTMLInputElement | null>(null)
const listStart = ref<HTMLElement | null>(null)
const scrollArea = ref<HTMLElement | null>(null)
const detailHeading = ref<HTMLElement | null>(null)
const active = ref<VerificationRequestWithStudent | null>(null)
const saving = ref<'approved' | 'rejected' | null>(null)
const saveError = ref('')
const savedMessage = ref('')

function initDraft(req: VerificationRequestWithStudent) {
  const student = req.student
  return {
    nim: student?.nim ?? '',
    phone: student?.phone ?? '',
    cohort_year: student?.cohort_year ?? null,
    concentration: student?.concentration ?? null,
    total_sks: student?.total_sks ?? '',
    current_semester: student?.current_semester ?? '',
    pdk_completed: student?.pdk_completed ?? false,
    is_registered_current_semester: student?.is_registered_current_semester ?? false,
    admin_note: '',
  }
}

const draft = ref<ReturnType<typeof initDraft> | null>(null)

const fieldClass =
  'mt-1 h-11 w-full rounded-xl border border-outline-variant bg-surface px-3 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary'

const currentYear = new Date().getFullYear()
const cohortSelectOptions = computed(() => {
  const years = Array.from({ length: 13 }, (_, index) => currentYear - index)
  const selected = draft.value?.cohort_year
  if (selected != null && !years.includes(selected)) years.push(selected)
  return [
    { value: null, label: '— Pilih —' },
    ...years.map((year) => ({ value: year, label: String(year) })),
  ]
})

const concentrationSelectOptions = [
  { value: null, label: '— Pilih —' },
  ...Object.entries(CONCENTRATION_LABELS).map(([value, label]) => ({ value, label })),
]

const filteredRequests = computed(() => {
  const value = query.value.trim().toLowerCase()
  return requests.value.filter(({ student }) =>
    !value ||
    student?.full_name.toLowerCase().includes(value) ||
    student?.nim?.toLowerCase().includes(value),
  )
})
const pageCount = computed(() => Math.max(1, Math.ceil(filteredRequests.value.length / ADMIN_QUEUE_PAGE_SIZE)))
const visibleRequests = computed(() => {
  const start = (page.value - 1) * ADMIN_QUEUE_PAGE_SIZE
  return filteredRequests.value.slice(start, start + ADMIN_QUEUE_PAGE_SIZE)
})
const currentIndex = computed(() => filteredRequests.value.findIndex((row) => row.id === active.value?.id))
const hasNext = computed(() => currentIndex.value >= 0 && currentIndex.value + 1 < filteredRequests.value.length)

watch(query, () => { page.value = 1 })
watch(pageCount, (count) => { page.value = Math.min(page.value, count) })

async function load() {
  loading.value = true
  loadFailed.value = false
  try {
    requests.value = await readAdminQueue(listPendingVerificationRequests)
  } catch {
    loadFailed.value = true
  } finally {
    loading.value = false
  }
}

function openReview(request: VerificationRequestWithStudent, keepFeedback = false) {
  draft.value = initDraft(request)
  saveError.value = ''
  if (!keepFeedback) savedMessage.value = ''
  active.value = request
}

function closeReview() {
  if (!saving.value) active.value = null
}

async function complete(status: 'approved' | 'rejected') {
  const request = active.value
  const fields = draft.value
  const reviewerId = auth.userId
  if (!request || !fields || !reviewerId || saving.value) return
  if (status === 'approved' && !request.student) return

  saving.value = status
  saveError.value = ''
  try {
    await reviewVerificationRequest({
      requestId: request.id,
      status,
      adminNote: fields.admin_note,
      studentId: request.student_id,
      reviewerId,
      profilePatch: status === 'approved'
        ? {
            nim: fields.nim.trim() || null,
            phone: fields.phone.trim() || null,
            cohort_year: fields.cohort_year,
            concentration: fields.concentration,
            total_sks: Number(fields.total_sks),
            current_semester: Number(fields.current_semester),
            pdk_completed: fields.pdk_completed,
            is_registered_current_semester: fields.is_registered_current_semester,
          }
        : {},
    })

    const index = currentIndex.value
    const next = status === 'approved' && hasNext.value
      ? filteredRequests.value[index + 1]
      : undefined
    requests.value = requests.value.filter((row) => row.id !== request.id)
    const name = request.student?.full_name || 'mahasiswa'
    savedMessage.value = status === 'approved'
      ? `Verifikasi ${name} disetujui.`
      : `Permintaan ${name} ditolak.`
    emit('updated')

    if (next) {
      page.value = Math.floor(index / ADMIN_QUEUE_PAGE_SIZE) + 1
      openReview(next, true)
      await nextTick()
      if (scrollArea.value) scrollArea.value.scrollTop = 0
      detailHeading.value?.focus({ preventScroll: true })
    } else {
      active.value = null
    }

    const note = fields.admin_note.trim()
    void sendPushNotification({
      userId: request.student_id,
      title: status === 'approved' ? 'Verifikasi Kelayakan Selesai' : 'Verifikasi Kelayakan Ditolak',
      body: status === 'approved'
        ? 'Data kelayakan Anda telah diperbarui admin. Cek status di Beranda.'
        : note ? `Catatan admin: ${note}` : 'Permintaan verifikasi ditolak. Hubungi admin prodi atau ajukan ulang.',
      url: '/mahasiswa',
    }).catch(() => {
      // Push is best-effort.
    })
  } catch (err) {
    const message = formatSupabaseError(err)
    saveError.value = message === 'Data tersebut sudah ada. Gunakan nilai yang berbeda.'
      ? 'NIM sudah digunakan. Periksa kembali NIM mahasiswa.'
      : 'Verifikasi gagal disimpan. Periksa isian, lalu coba lagi.'
  } finally {
    saving.value = null
  }
}

onMounted(load)
</script>

<template>
  <div>
    <section
      aria-labelledby="verification-queue-title"
      class="overflow-clip rounded-2xl border border-outline-variant bg-surface"
    >
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 p-4 md:p-5">
        <div class="flex min-w-0 items-center gap-3">
          <div class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
            <ClipboardCheck
              class="size-5"
              aria-hidden="true"
            />
          </div>
          <div class="min-w-0">
            <h2
              id="verification-queue-title"
              class="text-body-md font-semibold text-primary"
            >
              Antrean verifikasi
            </h2>
            <p
              v-if="!loading && !loadFailed"
              class="text-body-sm text-on-surface-variant"
            >
              {{ requests.length }} menunggu · Terlama lebih dulu
            </p>
          </div>
        </div>
        <label class="relative w-full sm:w-72">
          <span class="sr-only">Cari nama atau NIM</span>
          <Search
            class="pointer-events-none absolute top-3.5 left-3 size-4 text-on-surface-variant"
            aria-hidden="true"
          />
          <input
            ref="search"
            v-model="query"
            type="search"
            placeholder="Cari nama atau NIM"
            class="h-11 w-full rounded-xl border border-outline-variant bg-surface-container-low pr-3 pl-9 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary"
          >
        </label>
      </div>

      <p
        v-if="savedMessage && !active"
        role="status"
        class="mx-4 mb-3 rounded-xl bg-secondary-container px-4 py-3 text-body-sm text-on-secondary-container md:mx-5"
      >
        {{ savedMessage }}
      </p>

      <div
        v-if="loading"
        class="space-y-2 border-t border-outline-variant/60 px-4 py-4"
        role="status"
      >
        <span class="sr-only">Memuat antrean verifikasi</span>
        <div
          v-for="index in 4"
          :key="index"
          class="h-12 rounded-lg bg-surface-container-low motion-safe:animate-pulse"
        />
      </div>

      <div
        v-else-if="loadFailed"
        class="grid justify-items-center gap-3 border-t border-outline-variant/60 px-4 py-8"
      >
        <p
          role="alert"
          class="text-center text-body-sm text-error"
        >
          Antrean verifikasi gagal dimuat.
        </p>
        <AppButton
          variant="tonal"
          @click="load"
        >
          Coba lagi
        </AppButton>
      </div>

      <template v-else-if="visibleRequests.length">
        <div
          aria-hidden="true"
          class="hidden grid-cols-[minmax(0,1fr)_8rem_10rem_6rem] gap-4 border-y border-outline-variant/60 bg-surface-container-low px-5 py-3 text-label-sm font-semibold text-on-surface-variant md:grid"
        >
          <span>Mahasiswa / NIM</span>
          <span>Angkatan</span>
          <span>Masuk antrean</span>
          <span class="text-right">Aksi</span>
        </div>
        <ul
          ref="listStart"
          tabindex="-1"
          aria-label="Permintaan verifikasi"
          class="scroll-mt-24 divide-y divide-outline-variant/60 border-t border-outline-variant/60 md:border-t-0"
        >
          <li
            v-for="request in visibleRequests"
            :key="request.id"
            class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-2.5 text-body-sm hover:bg-surface-container-low/60 md:min-h-15 md:grid-cols-[minmax(0,1fr)_8rem_10rem_6rem] md:gap-4 md:px-5"
          >
            <div class="min-w-0">
              <p class="font-semibold wrap-anywhere text-on-surface">
                {{ request.student?.full_name || 'Mahasiswa' }}
              </p>
              <p class="text-caption tabular-nums text-on-surface-variant">
                {{ request.student?.nim || 'Tanpa NIM' }}<span v-if="request.student?.concentration"> · {{ CONCENTRATION_LABELS[request.student.concentration] }}</span>
              </p>
            </div>
            <p class="hidden text-on-surface-variant md:block">
              {{ request.student?.cohort_year ?? '—' }}
            </p>
            <p class="hidden tabular-nums text-on-surface-variant md:block">
              {{ formatDate(request.created_at) }}
            </p>
            <AppButton
              size="sm"
              variant="tonal"
              class="col-start-2 row-span-2 row-start-1 justify-self-end md:col-start-4 md:row-span-1"
              :aria-label="'Periksa ' + (request.student?.full_name || 'mahasiswa')"
              @click="openReview(request)"
            >
              Periksa
            </AppButton>
            <p class="text-caption text-on-surface-variant md:hidden">
              <span v-if="request.student?.cohort_year">Angkatan {{ request.student.cohort_year }} · </span>
              {{ formatDate(request.created_at) }}
            </p>
          </li>
        </ul>
        <AdminQueuePagination
          v-model:page="page"
          :total="filteredRequests.length"
          :focus-target="listStart"
        />
      </template>

      <div
        v-else
        class="grid justify-items-center gap-3 border-t border-outline-variant/60 px-4 py-8"
      >
        <p class="text-center text-body-sm text-on-surface-variant">
          {{ requests.length ? 'Nama atau NIM tidak ditemukan.' : 'Tidak ada permintaan verifikasi yang menunggu.' }}
        </p>
        <AppButton
          v-if="requests.length"
          variant="tonal"
          @click="query = ''; search?.focus()"
        >
          Hapus pencarian
        </AppButton>
        <AppButton
          v-else
          variant="tonal"
          @click="load"
        >
          Muat ulang
        </AppButton>
      </div>
    </section>

    <AppDialog
      :open="Boolean(active)"
      :fallback-focus="search"
      panel-class="max-w-xl"
      @close="closeReview"
    >
      <form
        v-if="active && draft"
        class="flex max-h-[calc(100dvh-2rem)] flex-col"
        @submit.prevent="complete('approved')"
      >
        <div class="flex shrink-0 items-start justify-between gap-2 border-b border-outline-variant/60 px-4 py-3 sm:px-5">
          <div class="min-w-0">
            <p class="text-label-sm text-on-surface-variant">
              Verifikasi kelayakan
            </p>
            <DialogTitle as="template">
              <h2
                ref="detailHeading"
                tabindex="-1"
                class="wrap-anywhere text-headline-md text-primary focus:outline-none"
              >
                {{ active.student?.full_name || 'Mahasiswa' }}
              </h2>
            </DialogTitle>
            <p class="text-caption tabular-nums text-on-surface-variant">
              {{ active.student?.nim || 'Tanpa NIM' }} · {{ formatDate(active.created_at) }}
            </p>
          </div>
          <AppButton
            variant="tonal"
            class="size-11 shrink-0 p-0!"
            aria-label="Tutup verifikasi"
            :disabled="Boolean(saving)"
            @click="closeReview"
          >
            <X
              class="size-5"
              aria-hidden="true"
            />
          </AppButton>
        </div>

        <div
          ref="scrollArea"
          class="min-h-0 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5"
        >
          <p
            v-if="savedMessage"
            role="status"
            class="rounded-lg bg-secondary-container px-3 py-2 text-body-sm text-on-secondary-container"
          >
            {{ savedMessage }}
          </p>
          <div
            v-if="active.student_note"
            class="rounded-xl bg-surface-container-low px-3 py-2 text-body-sm"
          >
            <p class="font-semibold text-on-surface">
              Catatan mahasiswa
            </p>
            <p class="whitespace-pre-wrap wrap-anywhere text-on-surface-variant">
              {{ active.student_note }}
            </p>
          </div>
          <p
            v-if="!active.student"
            class="text-body-sm text-error"
          >
            Profil mahasiswa tidak tersedia. Muat ulang antrean sebelum menyetujui permintaan.
          </p>
          <fieldset
            :disabled="Boolean(saving)"
            class="min-w-0 space-y-3"
          >
            <legend class="mb-2 text-body-sm font-semibold text-on-surface">
              Data kelayakan
            </legend>
            <div class="grid grid-cols-2 gap-3">
              <label class="text-label-sm text-on-surface-variant">
                Total SKS
                <input
                  v-model.number="draft.total_sks"
                  type="number"
                  min="0"
                  required
                  :class="fieldClass"
                >
              </label>
              <label class="text-label-sm text-on-surface-variant">
                Semester
                <input
                  v-model.number="draft.current_semester"
                  type="number"
                  min="1"
                  required
                  :class="fieldClass"
                >
              </label>
            </div>
            <div class="grid gap-2 sm:grid-cols-2">
              <div class="flex items-center justify-between gap-2 rounded-xl bg-surface-container-low px-3 py-1">
                <span class="text-body-sm text-on-surface">PDK selesai</span>
                <AppToggle
                  v-model="draft.pdk_completed"
                  :disabled="Boolean(saving)"
                  aria-label="PDK selesai"
                />
              </div>
              <div class="flex items-center justify-between gap-2 rounded-xl bg-surface-container-low px-3 py-1">
                <span class="text-body-sm text-on-surface">Registrasi aktif</span>
                <AppToggle
                  v-model="draft.is_registered_current_semester"
                  :disabled="Boolean(saving)"
                  aria-label="Registrasi aktif"
                />
              </div>
            </div>
          </fieldset>
          <fieldset
            :disabled="Boolean(saving)"
            class="min-w-0 space-y-3 border-t border-outline-variant/60 pt-3"
          >
            <legend class="pr-2 text-body-sm font-semibold text-on-surface">
              Data profil
            </legend>
            <div class="grid grid-cols-2 gap-3">
              <label class="text-label-sm text-on-surface-variant">
                NIM
                <input
                  v-model="draft.nim"
                  type="text"
                  :class="fieldClass"
                >
              </label>
              <label class="text-label-sm text-on-surface-variant">
                No. HP
                <input
                  v-model="draft.phone"
                  type="tel"
                  :class="fieldClass"
                >
              </label>
              <AppSelect
                :model-value="draft.cohort_year"
                :disabled="Boolean(saving)"
                label="Angkatan"
                :options="cohortSelectOptions"
                @update:model-value="draft.cohort_year = $event as number | null"
              />
              <AppSelect
                :model-value="draft.concentration"
                :disabled="Boolean(saving)"
                label="Konsentrasi"
                :options="concentrationSelectOptions"
                @update:model-value="draft.concentration = $event as Concentration | null"
              />
            </div>
            <label class="block text-label-sm text-on-surface-variant">
              Catatan admin (opsional)
              <textarea
                v-model="draft.admin_note"
                rows="2"
                class="mt-1 w-full rounded-xl border border-outline-variant bg-surface px-3 py-2 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary"
              />
            </label>
          </fieldset>
        </div>
        <div class="shrink-0 space-y-2 border-t border-outline-variant/60 bg-surface px-4 py-3 sm:px-5">
          <p
            v-if="saveError"
            role="alert"
            class="rounded-lg bg-error-container px-3 py-2 text-body-sm text-on-error-container"
          >
            {{ saveError }}
          </p>
          <div class="flex flex-wrap justify-end gap-2">
            <AppButton
              size="sm"
              variant="ghost"
              class="md:min-h-11"
              :disabled="Boolean(saving)"
              @click="closeReview"
            >
              Batal
            </AppButton>
            <AppButton
              size="sm"
              variant="ghost"
              class="border-error text-error hover:bg-error-container hover:text-on-error-container md:min-h-11"
              :loading="saving === 'rejected'"
              :disabled="Boolean(saving)"
              @click="complete('rejected')"
            >
              Tolak
            </AppButton>
            <AppButton
              size="sm"
              type="submit"
              class="md:min-h-11"
              :loading="saving === 'approved'"
              :disabled="Boolean(saving) || !active.student"
            >
              {{ hasNext ? 'Setujui & lanjut' : 'Setujui' }}
            </AppButton>
          </div>
        </div>
      </form>
    </AppDialog>
  </div>
</template>
