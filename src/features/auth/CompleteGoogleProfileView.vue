<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { User, Hash, Phone, Info } from 'lucide-vue-next'
import { isValidNim, isValidPhone } from '@/lib/nimAuth'
import { useAuthStore } from '@/stores/auth'
import { getNimRegistrationInfo } from '@/lib/supabase/identityIntegrity'
import { listStudentOnboardingCohorts, type StudentOnboardingCohort } from '@/lib/supabase/googleAuth'
import { listRules } from '@/lib/supabase/schedules'
import { CONCENTRATION_LABELS, type Concentration } from '@/lib/supabase/types'
import AppButton from '@/components/AppButton.vue'
import AppSelect from '@/components/AppSelect.vue'
import { formatSupabaseError } from '@/lib/supabase/errors'
import StudentAuthLayout from '@/components/auth/StudentAuthLayout.vue'

const auth = useAuthStore()
const router = useRouter()

const fullName = ref(auth.profile?.full_name || '')
const nim = ref('')
const phone = ref('')
const error = ref('')
const loading = ref(false)
const recordedConcentration = auth.profile?.concentration ?? null
const recordedCohort = auth.profile?.cohort_year ?? null
const concentration = ref<Concentration | null>(recordedConcentration)
const cohortYear = ref<number | null>(recordedCohort)
const cohorts = ref<StudentOnboardingCohort[]>([])
const cohortLoading = ref(true)
const cohortLoadFailed = ref(false)

const concentrationOptions = Object.entries(CONCENTRATION_LABELS).map(([value, label]) => ({ value, label }))
const cohortOptions = computed(() => recordedCohort !== null
  ? [{ value: recordedCohort, label: String(recordedCohort) }]
  : cohorts.value.map((cohort) => ({ value: cohort.cohort_year, label: String(cohort.cohort_year) })),
)
const period = computed(() => cohorts.value[0])
const selectedCohort = computed(() => cohorts.value.find((cohort) => cohort.cohort_year === cohortYear.value))
const needsCohort = recordedCohort === null

/** NIM already registered — masked gmail hint from the server (e.g. jo***oe@gmail.com). */
const nimTakenHint = ref<string | null>(null)
let nimCheckTimer: ReturnType<typeof setTimeout> | null = null

const googleEmail = computed(
  () => auth.profile?.google_email || auth.linkedGoogleEmail || '—',
)

onMounted(() => {
  // This page is the Google registration form — without a Google identity
  // there is nothing to complete (direct URL access or stale session).
  if (!auth.linkedGoogleEmail && !auth.profile?.google_email) {
    void router.replace({ name: 'login' })
    return
  }
  void loadCohorts()
})

onBeforeUnmount(() => {
  if (nimCheckTimer) clearTimeout(nimCheckTimer)
})

async function loadCohorts() {
  cohortLoading.value = true
  cohortLoadFailed.value = false
  try {
    const [choices, rules] = await Promise.all([listStudentOnboardingCohorts(), listRules()])
    const configuredMinimum = Number(rules.find((rule) => rule.rule_key === 'min_semester')?.rule_value)
    if (!Number.isInteger(configuredMinimum) || configuredMinimum < 1) {
      throw new Error('The cohort picker requires a valid minimum semester setting')
    }

    cohorts.value = choices.flatMap((choice) => {
      const minimumSemester = Math.max(configuredMinimum, choice.minimum_semester)
      return choice.estimated_semester >= minimumSemester || choice.cohort_year === recordedCohort
        ? [{ ...choice, minimum_semester: minimumSemester }]
        : []
    })
  } catch {
    cohorts.value = []
    cohortLoadFailed.value = true
  } finally {
    if (needsCohort && !selectedCohort.value) cohortYear.value = null
    cohortLoading.value = false
  }
}

async function checkNimTaken() {
  nimTakenHint.value = null
  const checkedNim = nim.value
  if (!isValidNim(checkedNim)) return
  try {
    const info = await getNimRegistrationInfo(checkedNim)
    if (info.registered && nim.value === checkedNim) nimTakenHint.value = info.maskedEmail
  } catch {
    // Offline / RPC unavailable — the server-side RPC still guards on submit.
  }
}

function onNimInput() {
  nimTakenHint.value = null
  if (nimCheckTimer) clearTimeout(nimCheckTimer)
  nimCheckTimer = setTimeout(() => void checkNimTaken(), 450)
}

async function onSubmit() {
  if (loading.value) return
  error.value = ''
  if (!isValidNim(nim.value)) {
    error.value = 'NIM harus berupa 6–14 digit angka.'
    return
  }
  if (!isValidPhone(phone.value)) {
    error.value = 'Nomor telepon tidak valid (10–13 digit).'
    return
  }
  if (!fullName.value.trim()) {
    error.value = 'Nama lengkap wajib diisi.'
    return
  }
  const selectedConcentration = concentration.value
  const year = cohortYear.value
  if (!selectedConcentration) {
    error.value = 'Pilih konsentrasi Anda.'
    return
  }
  if (year === null || (needsCohort && !selectedCohort.value)) {
    error.value = 'Pilih angkatan Anda.'
    return
  }
  if (nimCheckTimer) clearTimeout(nimCheckTimer)
  loading.value = true
  try {
    await checkNimTaken()
    if (nimTakenHint.value) {
      error.value = 'NIM sudah terdaftar pada akun lain. Gunakan NIM Anda sendiri.'
      return
    }
    await auth.completeGoogleOnboarding({
      fullName: fullName.value.trim(),
      nim: nim.value.trim(),
      phone: phone.value.trim(),
      concentration: selectedConcentration,
      cohortYear: year,
      academicPeriodId: selectedCohort.value?.academic_period_id ?? null,
    })
    await router.replace({ name: 'student-dashboard' })
  } catch (e) {
    const message = formatSupabaseError(e)
    if (message.startsWith('Periode akademik aktif berubah') || message.startsWith('Angkatan tidak memenuhi batas semester')) {
      if (needsCohort) cohortYear.value = null
      await loadCohorts()
    }
    error.value = message
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <StudentAuthLayout
    title="Lengkapi profil"
    description="Isi data mahasiswa untuk menyelesaikan pendaftaran."
  >
    <form
      novalidate
      class="flex flex-col gap-3.5"
      @submit.prevent="onSubmit"
    >
      <div class="rounded-xl bg-surface-container-low/70 px-3 py-2.5 text-caption text-on-surface-variant">
        Gmail terhubung: <span class="font-semibold text-on-surface">{{ googleEmail }}</span>
      </div>

      <div class="space-y-1.5">
        <label
          class="text-label-sm text-on-surface"
          for="name"
        >Nama Lengkap</label>
        <div class="group relative">
          <User
            class="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-outline"
            :stroke-width="1.75"
          />
          <input
            id="name"
            v-model="fullName"
            name="full_name"
            autocomplete="name"
            type="text"
            required
            :disabled="loading"
            class="block h-12 w-full rounded-xl border border-outline bg-surface-container-lowest pl-11 pr-3 text-base text-on-surface placeholder:text-on-surface-variant transition-all duration-200 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/50"
            placeholder="Nama sesuai KTM"
          >
        </div>
      </div>

      <div class="space-y-1.5">
        <label
          class="text-label-sm text-on-surface"
          for="nim"
        >NIM</label>
        <div class="group relative">
          <Hash
            class="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-outline"
            :stroke-width="1.75"
          />
          <input
            id="nim"
            v-model="nim"
            name="nim"
            autocomplete="username"
            type="text"
            inputmode="numeric"
            required
            :disabled="loading"
            class="block h-12 w-full rounded-xl border border-outline bg-surface-container-lowest pl-11 pr-3 text-base text-on-surface placeholder:text-on-surface-variant transition-all duration-200 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/50"
            placeholder="Contoh: 2204411184"
            @input="onNimInput"
          >
        </div>
        <p
          v-if="nimTakenHint"
          class="flex items-start gap-1.5 rounded-lg border border-tertiary-container/40 bg-tertiary-fixed-dim/10 px-3 py-2 text-caption text-on-surface"
          role="status"
        >
          <Info
            class="mt-0.5 h-4 w-4 shrink-0 text-tertiary-fixed-dim"
            :stroke-width="2"
          />
          <span>
            NIM ini sudah terdaftar pada akun lain (Gmail
            <span class="font-semibold">{{ nimTakenHint }}</span>).
            Jika itu NIM Anda, masuk dengan NIM &amp; kata sandi, lalu hubungkan Gmail di Profil.
          </span>
        </p>
      </div>

      <div class="space-y-1.5">
        <label
          class="text-label-sm text-on-surface"
          for="phone"
        >No. Telepon</label>
        <div class="group relative">
          <Phone
            class="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-outline"
            :stroke-width="1.75"
          />
          <input
            id="phone"
            v-model="phone"
            name="phone"
            autocomplete="tel"
            type="tel"
            required
            :disabled="loading"
            class="block h-12 w-full rounded-xl border border-outline bg-surface-container-lowest pl-11 pr-3 text-base text-on-surface placeholder:text-on-surface-variant transition-all duration-200 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/50"
            placeholder="08xxxxxxxxxx"
          >
        </div>
      </div>

      <fieldset class="min-w-0 space-y-2.5 border-t border-outline-variant/60 pt-2">
        <legend class="pr-2 text-label-md font-semibold text-on-surface">
          Data akademik
        </legend>
        <p
          v-if="period"
          id="student-onboarding-period"
          class="text-caption text-on-surface-variant"
        >
          {{ period.period_label }} · Estimasi semester {{ period.minimum_semester }}–{{ period.maximum_semester }}
        </p>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <AppSelect
            :model-value="concentration"
            label="Konsentrasi"
            placeholder="Pilih konsentrasi"
            :options="concentrationOptions"
            :disabled="loading || recordedConcentration !== null"
            @update:model-value="concentration = $event as Concentration | null"
          />
          <AppSelect
            :model-value="cohortYear"
            label="Angkatan"
            placeholder="Pilih angkatan"
            :options="cohortOptions"
            :described-by="period ? 'student-onboarding-period' : undefined"
            :disabled="loading || !needsCohort || cohortLoading || !cohortOptions.length"
            @update:model-value="cohortYear = $event as number | null"
          />
        </div>
        <p
          v-if="selectedCohort"
          class="rounded-lg bg-surface-container-low/70 px-3 py-2 text-caption text-on-surface-variant"
          role="status"
        >
          <strong class="text-on-surface">Estimasi semester {{ selectedCohort.estimated_semester }}.</strong>
          Semester resmi diverifikasi Admin Prodi.
        </p>
        <p
          v-else-if="cohortLoading && needsCohort"
          class="text-caption text-on-surface-variant"
          role="status"
        >
          Memuat pilihan angkatan…
        </p>
        <div
          v-else-if="needsCohort && !cohortOptions.length"
          class="space-y-1"
        >
          <p
            class="text-caption text-on-surface-variant"
            role="status"
          >
            {{ cohortLoadFailed ? 'Gagal memuat pilihan angkatan.' : 'Pilihan angkatan belum tersedia. Hubungi Admin Prodi untuk memeriksa periode aktif dan batas semester.' }}
          </p>
          <AppButton
            size="sm"
            variant="tonal"
            @click="loadCohorts"
          >
            Muat ulang angkatan
          </AppButton>
        </div>
      </fieldset>

      <p
        v-if="error"
        class="rounded-xl bg-error-container px-3 py-2 text-caption text-on-error-container lg:animate-auth-shake"
        role="alert"
      >
        {{ error }}
      </p>

      <AppButton
        type="submit"
        size="lg"
        block
        :loading="loading"
        :disabled="needsCohort && (cohortLoading || !cohortOptions.length)"
      >
        Simpan &amp; Lanjutkan
      </AppButton>
    </form>
  </StudentAuthLayout>
</template>
