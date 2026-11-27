<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { CheckCircle2, XCircle, Phone, Hash } from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import AppToggle from '@/components/AppToggle.vue'
import AppSelect from '@/components/AppSelect.vue'
import { useAuthStore } from '@/stores/auth'
import { sendPushNotification } from '@/lib/supabase/notify'
import { formatSupabaseError } from '@/lib/supabase/errors'
import {
  listPendingVerificationRequests,
  reviewVerificationRequest,
  type VerificationRequestWithStudent,
} from '@/lib/supabase/verification'
import { CONCENTRATION_LABELS, type Concentration } from '@/lib/supabase/types'

const auth = useAuthStore()

const emit = defineEmits<{ updated: [] }>()

const requests = ref<VerificationRequestWithStudent[]>([])
const loading = ref(true)
const savingId = ref<string | null>(null)
const error = ref('')

type Draft = {
  nim: string
  phone: string
  cohort_year: number | null
  concentration: Concentration | null
  total_sks: number
  current_semester: number
  pdk_completed: boolean
  is_registered_current_semester: boolean
  admin_note: string
}

const drafts = ref<Record<string, Draft>>({})

const concentrationOptions = Object.entries(CONCENTRATION_LABELS) as [Concentration, string][]

const fieldClass =
  'mt-0.5 h-10 w-full rounded-lg border border-secondary bg-surface px-2.5 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary'

function initDraft(req: VerificationRequestWithStudent): Draft {
  const s = req.student
  return {
    nim: s?.nim ?? '',
    phone: s?.phone ?? '',
    cohort_year: s?.cohort_year ?? null,
    concentration: s?.concentration ?? null,
    total_sks: 0,
    current_semester: 1,
    pdk_completed: false,
    is_registered_current_semester: false,
    admin_note: '',
  }
}

function draftFor(req: VerificationRequestWithStudent): Draft {
  if (!drafts.value[req.id]) {
    drafts.value[req.id] = initDraft(req)
  }
  return drafts.value[req.id]
}

const currentYear = new Date().getFullYear()
const cohortOptions = computed(() => {
  const years: number[] = []
  for (let y = currentYear; y >= currentYear - 12; y--) years.push(y)
  return years
})

const cohortSelectOptions = computed(() => [
  { value: null, label: '— Pilih —' },
  ...cohortOptions.value.map((y) => ({ value: y, label: String(y) })),
])

const concentrationSelectOptions = computed(() => [
  { value: null, label: '— Pilih —' },
  ...concentrationOptions.map(([val, label]) => ({ value: val, label })),
])

async function load() {
  loading.value = true
  error.value = ''
  try {
    requests.value = await listPendingVerificationRequests()
    for (const r of requests.value) {
      drafts.value[r.id] = initDraft(r)
    }
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    loading.value = false
  }
}

async function complete(
  req: VerificationRequestWithStudent,
  status: 'approved' | 'rejected',
) {
  if (!auth.userId) return
  const d = draftFor(req)
  savingId.value = req.id
  error.value = ''
  try {
    await reviewVerificationRequest({
      requestId: req.id,
      status,
      adminNote: d.admin_note,
      studentId: req.student_id,
      reviewerId: auth.userId,
      profilePatch:
        status === 'approved'
          ? {
              nim: d.nim.trim() || null,
              phone: d.phone.trim() || null,
              cohort_year: d.cohort_year,
              concentration: d.concentration,
              total_sks: Number(d.total_sks),
              current_semester: Number(d.current_semester),
              pdk_completed: d.pdk_completed,
              is_registered_current_semester: d.is_registered_current_semester,
            }
          : {},
    })

    if (status === 'approved') {
      try {
        await sendPushNotification({
          userId: req.student_id,
          title: 'Verifikasi Kelayakan Selesai',
          body: 'Data kelayakan Anda telah diperbarui admin. Cek status di Beranda.',
          url: '/mahasiswa',
        })
      } catch {
        // Push is best-effort.
      }
    } else {
      try {
        await sendPushNotification({
          userId: req.student_id,
          title: 'Verifikasi Kelayakan Ditolak',
          body: d.admin_note
            ? `Catatan admin: ${d.admin_note}`
            : 'Permintaan verifikasi ditolak. Hubungi admin prodi atau ajukan ulang.',
          url: '/mahasiswa',
        })
      } catch {
        // Push is best-effort.
      }
    }

    requests.value = requests.value.filter((r) => r.id !== req.id)
    delete drafts.value[req.id]
    emit('updated')
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    savingId.value = null
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-3">
    <p class="text-body-sm text-on-surface-variant">
      Cocokkan data mahasiswa dengan catatan kampus, lalu isi kelayakan (SKS, semester, PDK,
      registrasi, konsentrasi, angkatan).
    </p>

    <p
      v-if="error"
      class="rounded-xl bg-error-container px-3 py-2 text-caption text-on-error-container"
      role="alert"
    >
      {{ error }}
    </p>

    <div
      v-if="loading"
      class="space-y-3"
    >
      <div
        v-for="i in 2"
        :key="i"
        class="h-52 animate-pulse rounded-2xl border border-secondary/20 bg-surface"
      />
    </div>

    <ul
      v-else-if="requests.length"
      class="space-y-4"
    >
      <li
        v-for="req in requests"
        :key="req.id"
        class="rounded-2xl border border-secondary/25 bg-surface p-4"
      >
        <div class="mb-3 flex items-start justify-between gap-2">
          <div>
            <p class="text-body-md font-semibold text-primary">
              {{ req.student?.full_name || 'Mahasiswa' }}
            </p>
            <p class="mt-0.5 flex flex-wrap items-center gap-3 text-caption text-on-surface-variant">
              <span
                v-if="req.student?.nim"
                class="inline-flex items-center gap-1"
              >
                <Hash
                  class="h-3.5 w-3.5"
                  :stroke-width="1.75"
                />
                {{ req.student.nim }}
              </span>
              <span
                v-if="req.student?.phone"
                class="inline-flex items-center gap-1"
              >
                <Phone
                  class="h-3.5 w-3.5"
                  :stroke-width="1.75"
                />
                {{ req.student.phone }}
              </span>
            </p>
          </div>
          <span class="shrink-0 rounded-full bg-tertiary-fixed-dim/30 px-2.5 py-0.5 text-label-sm text-on-tertiary-fixed-variant">
            Menunggu
          </span>
        </div>

        <p
          v-if="req.student_note"
          class="mb-3 rounded-lg bg-surface-container-low/70 px-3 py-2 text-caption text-on-surface-variant"
        >
          Catatan mahasiswa: {{ req.student_note }}
        </p>

        <div class="grid grid-cols-2 gap-3">
          <label class="text-label-sm text-on-surface-variant">
            NIM
            <input
              v-model="draftFor(req).nim"
              type="text"
              :class="fieldClass"
            >
          </label>
          <label class="text-label-sm text-on-surface-variant">
            No. HP
            <input
              v-model="draftFor(req).phone"
              type="text"
              :class="fieldClass"
            >
          </label>
          <AppSelect
            :model-value="draftFor(req).cohort_year"
            label="Angkatan"
            :options="cohortSelectOptions"
            @update:model-value="draftFor(req).cohort_year = $event as number | null"
          />
          <AppSelect
            :model-value="draftFor(req).concentration"
            label="Konsentrasi"
            :options="concentrationSelectOptions"
            @update:model-value="draftFor(req).concentration = $event as Concentration | null"
          />
          <label class="text-label-sm text-on-surface-variant">
            Total SKS
            <input
              v-model.number="draftFor(req).total_sks"
              type="number"
              min="0"
              :class="fieldClass"
            >
          </label>
          <label class="text-label-sm text-on-surface-variant">
            Semester
            <input
              v-model.number="draftFor(req).current_semester"
              type="number"
              min="1"
              :class="fieldClass"
            >
          </label>
        </div>

        <div class="mt-3 space-y-2">
          <div class="flex items-center justify-between rounded-xl bg-surface-container-low/60 px-3 py-2">
            <span class="text-body-sm text-on-surface">PDK selesai</span>
            <AppToggle v-model="draftFor(req).pdk_completed" aria-label="PDK selesai" />
          </div>
          <div class="flex items-center justify-between rounded-xl bg-surface-container-low/60 px-3 py-2">
            <span class="text-body-sm text-on-surface">Registrasi aktif</span>
            <AppToggle v-model="draftFor(req).is_registered_current_semester" aria-label="Registrasi aktif" />
          </div>
        </div>

        <label class="mt-3 block text-label-sm text-on-surface-variant">
          Catatan admin (opsional)
          <textarea
            v-model="draftFor(req).admin_note"
            rows="2"
            class="mt-0.5 w-full rounded-lg border border-secondary bg-surface px-2.5 py-2 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary"
            placeholder="Catatan untuk mahasiswa jika ditolak"
          />
        </label>

        <div class="mt-4 flex flex-wrap gap-2">
          <AppButton
            :loading="savingId === req.id"
            @click="complete(req, 'approved')"
          >
            <CheckCircle2
              class="h-4 w-4"
              :stroke-width="2"
            />
            Selesai &amp; Setujui
          </AppButton>
          <AppButton
            variant="ghost"
            :loading="savingId === req.id"
            @click="complete(req, 'rejected')"
          >
            <XCircle
              class="h-4 w-4"
              :stroke-width="2"
            />
            Tolak
          </AppButton>
        </div>
      </li>
    </ul>

    <p
      v-else
      class="py-10 text-center text-body-sm text-on-surface-variant"
    >
      Tidak ada permintaan verifikasi yang menunggu.
    </p>
  </div>
</template>
