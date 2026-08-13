<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { GraduationCap, User, Hash, Phone, Info } from 'lucide-vue-next'
import { isValidNim, isValidPhone } from '@/lib/nimAuth'
import { useAuthStore } from '@/stores/auth'
import { getNimRegistrationInfo } from '@/lib/supabase/identityIntegrity'
import AppButton from '@/components/AppButton.vue'
import { formatSupabaseError } from '@/lib/supabase/errors'
import AuthDesktopPanel from '@/components/auth/AuthDesktopPanel.vue'

const auth = useAuthStore()
const router = useRouter()

const fullName = ref(auth.profile?.full_name || '')
const nim = ref('')
const phone = ref('')
const error = ref('')
const loading = ref(false)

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
  }
})

async function checkNimTaken() {
  nimTakenHint.value = null
  if (!isValidNim(nim.value)) return
  try {
    const info = await getNimRegistrationInfo(nim.value)
    if (info.registered) nimTakenHint.value = info.maskedEmail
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
  await checkNimTaken()
  if (nimTakenHint.value) {
    error.value = 'NIM sudah terdaftar pada akun lain. Gunakan NIM Anda sendiri.'
    return
  }
  loading.value = true
  try {
    await auth.completeGoogleOnboarding({
      fullName: fullName.value.trim(),
      nim: nim.value.trim(),
      phone: phone.value.trim(),
    })
    await router.replace({ name: 'student-dashboard' })
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div
    class="auth-screen relative flex min-h-dvh w-full flex-col justify-center overflow-x-clip px-4 py-6 sm:py-8 lg:block lg:px-0 lg:py-0"
  >
    <div
      class="pointer-events-none absolute inset-0 overflow-hidden lg:hidden"
      aria-hidden="true"
    >
      <div
        class="absolute -right-16 -top-10 h-64 w-64 rounded-full"
        style="background: radial-gradient(circle, rgba(190, 241, 165, 0.35) 0%, transparent 70%)"
      />
    </div>

    <div class="lg:grid lg:h-dvh lg:grid-cols-[1.05fr_1fr]">
      <AuthDesktopPanel
        title="Satu Gmail, satu akun mahasiswa."
        accent-word="satu"
        subtitle="Lengkapi data berikut untuk menyelesaikan pendaftaran. NIM Anda menjadi pengenal resmi di portal pengajuan."
        :steps="[
          { num: '1', label: 'Masuk dengan Gmail' },
          { num: '2', label: 'Isi NIM & data diri' },
          { num: '3', label: 'Mulai mengajukan judul' },
        ]"
      />

      <div class="relative flex flex-col justify-center lg:max-h-dvh lg:overflow-y-auto lg:px-12 lg:py-10">
        <div class="relative mx-auto w-full max-w-md lg:max-w-xl lg:animate-auth-rise lg:[animation-delay:80ms]">
          <div class="mb-6 flex flex-col items-center text-center lg:hidden">
            <div
              class="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-container text-on-primary shadow-lg dark:text-on-primary-container"
            >
              <GraduationCap
                class="h-7 w-7"
                :stroke-width="1.75"
              />
            </div>
            <h1 class="text-headline-lg text-primary">
              Buat Akun Mahasiswa
            </h1>
            <p class="mt-1 text-body-sm text-on-surface-variant">
              Daftar sekali dengan Gmail Anda — satu NIM hanya untuk satu Gmail.
            </p>
          </div>

          <div class="hidden lg:block">
            <h2 class="text-headline-lg font-extrabold tracking-tight text-primary">
              Buat Akun Mahasiswa
            </h2>
            <p class="mb-6 mt-1 text-body-sm text-on-surface-variant">
              Daftar sekali dengan Gmail Anda — satu NIM hanya untuk satu Gmail.
            </p>
          </div>

          <div class="lg:rounded-[2rem] lg:bg-primary-container/10 lg:p-1.5 lg:shadow-[0_40px_80px_-48px_rgba(19,41,16,0.45)] lg:ring-1 lg:ring-primary-container/20 lg:dark:bg-white/5 lg:dark:ring-white/10">
          <form
        class="space-y-4 rounded-2xl border border-secondary/40 bg-surface p-6 shadow-xl lg:rounded-[1.625rem] lg:border-secondary/20 lg:bg-surface/95 lg:shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] lg:backdrop-blur-sm lg:dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]"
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
          <div class="relative">
            <User
              class="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-outline"
              :stroke-width="1.75"
            />
            <input
              id="name"
              v-model="fullName"
              type="text"
              required
              class="block h-12 w-full rounded-xl border border-secondary bg-surface pl-11 pr-3 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary"
              placeholder="Nama sesuai KTM"
            >
          </div>
        </div>

        <div class="space-y-1.5">
          <label
            class="text-label-sm text-on-surface"
            for="nim"
          >NIM</label>
          <div class="relative">
            <Hash
              class="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-outline"
              :stroke-width="1.75"
            />
            <input
              id="nim"
              v-model="nim"
              type="text"
              inputmode="numeric"
              required
              class="block h-12 w-full rounded-xl border border-secondary bg-surface pl-11 pr-3 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary"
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
          <div class="relative">
            <Phone
              class="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-outline"
              :stroke-width="1.75"
            />
            <input
              id="phone"
              v-model="phone"
              type="tel"
              required
              class="block h-12 w-full rounded-xl border border-secondary bg-surface pl-11 pr-3 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary"
              placeholder="08xxxxxxxxxx"
            >
          </div>
        </div>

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
        >
          Simpan &amp; Lanjutkan
        </AppButton>
      </form>
      </div>
        </div>
      </div>
    </div>
  </div>
</template>
