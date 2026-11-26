<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  GraduationCap,
  User,
  Hash,
  Phone,
  Lock,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  Info,
} from 'lucide-vue-next'
import { isValidNim, isValidPhone } from '@/lib/nimAuth'
import { useAuthStore } from '@/stores/auth'
import { formatSupabaseError } from '@/lib/supabase/errors'
import { getNimRegistrationInfo } from '@/lib/supabase/identityIntegrity'
import AppButton from '@/components/AppButton.vue'
import GoogleAuthButton from '@/components/GoogleAuthButton.vue'
import ConfirmModal from '@/components/ConfirmModal.vue'
import AuthDesktopPanel from '@/components/auth/AuthDesktopPanel.vue'

const auth = useAuthStore()
const router = useRouter()

const googleLoading = ref(false)

const fullName = ref('')
const nim = ref('')
const phone = ref('')
const password = ref('')
const confirm = ref('')
const agree = ref(false)
const error = ref('')
const done = ref(false)
const loading = ref(false)
const showPassword = ref(false)
const ghostEmail = ref('')
const showGhostPrompt = ref(false)
const ghostBusy = ref(false)

/** NIM already registered — masked gmail hint from the server (e.g. jo***oe@gmail.com). */
const nimTakenHint = ref<string | null>(null)
let nimCheckTimer: ReturnType<typeof setTimeout> | null = null

const passwordMismatch = computed(
  () => confirm.value.length > 0 && confirm.value !== password.value,
)

onMounted(() => {
  // A Google session without NIM visiting /register (e.g. abandoned OAuth):
  // offer to continue onboarding or discard the ghost — otherwise a fresh
  // NIM+password signup would create a second account blocked from linking.
  if (auth.needsGoogleOnboarding && (auth.linkedGoogleEmail || auth.profile?.google_email)) {
    ghostEmail.value =
      auth.linkedGoogleEmail ?? auth.profile?.google_email ?? ''
    showGhostPrompt.value = true
  }
})

async function checkNimTaken() {
  nimTakenHint.value = null
  if (!isValidNim(nim.value)) return
  try {
    const info = await getNimRegistrationInfo(nim.value)
    if (info.registered) nimTakenHint.value = info.maskedEmail
  } catch {
    // Offline / RPC not deployed yet — submit-time check still guards.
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
  if (password.value.length < 8) {
    error.value = 'Kata sandi minimal 8 karakter.'
    return
  }
  if (password.value !== confirm.value) {
    error.value = 'Konfirmasi kata sandi tidak cocok.'
    return
  }
  if (!agree.value) {
    error.value = 'Anda harus menyetujui syarat & ketentuan.'
    return
  }
  await checkNimTaken()
  if (nimTakenHint.value) {
    error.value = 'NIM sudah terdaftar. Silakan Masuk (Login) ke akun Anda.'
    return
  }
  loading.value = true
  try {
    await auth.signUp({
      fullName: fullName.value.trim(),
      nim: nim.value.trim(),
      phone: phone.value.trim(),
      password: password.value,
    })
    done.value = true
  } catch (e) {
    const raw = e instanceof Error ? e.message : ''
    if (
      raw.includes('User already registered') ||
      raw.toLowerCase().includes('already exists') ||
      raw.toLowerCase().includes('profiles_nim_unique') ||
      raw.toLowerCase().includes('duplicate key') ||
      raw.toLowerCase().includes('nim sudah terdaftar')
    ) {
      error.value = 'NIM atau Email sudah terdaftar. Silakan Masuk (Login) ke akun Anda.'
    } else {
      error.value = formatSupabaseError(e)
    }
  } finally {
    loading.value = false
  }
}

async function onGoogleRegister() {
  error.value = ''
  googleLoading.value = true
  try {
    await auth.startGoogleSignIn()
  } catch (e) {
    error.value = formatSupabaseError(e)
    googleLoading.value = false
  }
}

async function onGhostRegister() {
  await router.push({ name: 'complete-google-profile' })
}

async function onGhostCancel() {
  ghostBusy.value = true
  try {
    await auth.discardGhostAccount()
    showGhostPrompt.value = false
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    ghostBusy.value = false
  }
}
</script>

<template>
  <div
    v-if="done"
    role="main"
    class="auth-screen relative flex min-h-dvh w-full items-center justify-center px-4 py-8"
  >
    <div class="mx-auto w-full max-w-md rounded-3xl border border-secondary/30 bg-surface/90 p-8 text-center shadow-2xl">
      <div class="mx-auto mb-3 flex h-14 w-14 animate-pop items-center justify-center rounded-full bg-success text-on-success">
        <CheckCircle2
          class="h-8 w-8"
          :stroke-width="2"
        />
      </div>
      <h2 class="text-headline-md text-primary">
        Akun Anda telah dibuat
      </h2>
      <p class="mt-1 text-body-sm text-on-surface-variant">
        Masuk dengan NIM dan kata sandi. Data kelayakan akan diverifikasi admin.
      </p>
      <AppButton
        class="mt-6"
        size="lg"
        block
        @click="router.push({ name: 'login' })"
      >
        Ke Halaman Masuk
      </AppButton>
    </div>
  </div>

  <div
    v-else
    role="main"
    class="auth-screen relative flex min-h-dvh w-full flex-col justify-center overflow-x-clip px-4 py-6 sm:py-8 lg:block lg:px-0 lg:py-0"
  >
    <div class="lg:grid lg:h-dvh lg:grid-cols-[1.05fr_1fr]">
      <AuthDesktopPanel
        title="Daftar sekali, ajukan judul dari mana saja."
        accent-word="sekali"
        subtitle="Pilih Gmail untuk daftar instan, atau gunakan NIM Anda — keduanya menuju alur pengajuan yang sama."
        :steps="[
          { num: '1', label: 'Daftar dengan Gmail atau NIM' },
          { num: '2', label: 'Lengkapi data diri & NIM' },
          { num: '3', label: 'Ajukan judul skripsi' },
        ]"
      />

      <div class="relative flex flex-col justify-center-safe lg:max-h-dvh lg:overflow-y-auto lg:px-12 lg:py-10">
        <div class="relative mx-auto w-full max-w-md lg:max-w-xl lg:animate-auth-rise lg:[animation-delay:80ms]">
          <div class="mb-6 flex flex-col items-center text-center lg:hidden">
            <div class="relative mb-3.5">
              <div
                class="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-on-primary"
              >
                <GraduationCap
                  class="h-8 w-8 drop-shadow-sm"
                  :stroke-width="1.75"
                />
              </div>
            </div>
            <h1 class="text-headline-lg font-extrabold tracking-tight text-primary">
              Daftar Mahasiswa
            </h1>
            <p class="mt-1.5 inline-flex items-center flex-wrap justify-center gap-x-1.5 text-caption font-medium text-on-surface-variant">
              <span>Informatika</span>
              <span class="text-outline/40">•</span>
              <span>Universitas Cokroaminoto Palopo</span>
            </p>
          </div>

          <div class="hidden lg:block">
            <h2 class="text-headline-lg font-extrabold tracking-tight text-primary">
              Daftar
            </h2>
            <p class="mb-6 mt-1 text-body-sm text-on-surface-variant">
              Buat akun mahasiswa untuk mulai mengajukan judul skripsi.
            </p>
          </div>

          <div class="lg:rounded-[2rem] lg:bg-primary-container/10 lg:p-1.5 lg:shadow-[0_40px_80px_-48px_rgba(19,41,16,0.45)] lg:ring-1 lg:ring-primary-container/20 lg:dark:bg-white/5 lg:dark:ring-white/10">
            <form
              class="space-y-4 rounded-2xl border border-outline-variant bg-surface p-5 sm:p-8"
              @submit.prevent="onSubmit"
            >
              <div class="auth-google-shine lg:transition-[transform,box-shadow] lg:duration-300 lg:ease-out lg:hover:-translate-y-0.5 lg:hover:shadow-xl">
                <GoogleAuthButton
                  label="Daftar dengan Google"
                  :loading="googleLoading"
                  @click="onGoogleRegister"
                />
              </div>

              <div class="flex items-center gap-3">
                <span class="h-px flex-1 bg-outline-variant/40" />
                <span class="text-caption font-medium text-on-surface-variant/80">atau daftar dengan NIM</span>
                <span class="h-px flex-1 bg-outline-variant/40" />
              </div>

              <div class="space-y-1.5">
                <label
                  class="text-label-sm font-semibold text-on-surface"
                  for="name"
                >Nama Lengkap</label>
                <div class="group relative">
                  <User
                    class="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-outline transition-colors group-focus-within:text-primary"
                    :stroke-width="1.75"
                  />
                  <input
                    id="name"
                    v-model="fullName"
                    name="full_name"
                    type="text"
                    required
                    class="block h-12 w-full rounded-xl border border-secondary/35 bg-surface-container-lowest/60 pl-11 pr-3 text-body-sm text-on-surface placeholder:text-on-surface-variant transition-all duration-200 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/20"
                    placeholder="Nama sesuai KTM"
                  >
                </div>
              </div>

              <div class="space-y-1.5">
                <label
                  class="text-label-sm font-semibold text-on-surface"
                  for="nim"
                >NIM</label>
                <div class="group relative">
                  <Hash
                    class="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-outline transition-colors group-focus-within:text-primary"
                    :stroke-width="1.75"
                  />
                  <input
                    id="nim"
                    v-model="nim"
                    name="nim"
                    type="text"
                    inputmode="numeric"
                    required
                    autocomplete="username"
                    class="block h-12 w-full rounded-xl border border-secondary/35 bg-surface-container-lowest/60 pl-11 pr-3 text-body-sm text-on-surface placeholder:text-on-surface-variant transition-all duration-200 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/20"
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
                    NIM ini sudah terdaftar menggunakan Gmail
                    <span class="font-semibold">{{ nimTakenHint }}</span>.
                    Jika itu akun Anda: masuk dengan NIM &amp; kata sandi, lalu hubungkan Gmail di Profil.
                  </span>
                </p>
              </div>

              <div class="space-y-1.5">
                <label
                  class="text-label-sm font-semibold text-on-surface"
                  for="phone"
                >No. Telepon</label>
                <div class="group relative">
                  <Phone
                    class="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-outline transition-colors group-focus-within:text-primary"
                    :stroke-width="1.75"
                  />
                  <input
                    id="phone"
                    v-model="phone"
                    name="phone"
                    type="tel"
                    required
                    autocomplete="tel"
                    class="block h-12 w-full rounded-xl border border-secondary/35 bg-surface-container-lowest/60 pl-11 pr-3 text-body-sm text-on-surface placeholder:text-on-surface-variant transition-all duration-200 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/20"
                    placeholder="08xxxxxxxxxx"
                  >
                </div>
              </div>

              <div class="space-y-1.5">
                <label
                  class="text-label-sm font-semibold text-on-surface"
                  for="password"
                >Kata Sandi</label>
                <div class="group relative">
                  <Lock
                    class="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-outline transition-colors group-focus-within:text-primary"
                    :stroke-width="1.75"
                  />
                  <input
                    id="password"
                    v-model="password"
                    name="password"
                    :type="showPassword ? 'text' : 'password'"
                    required
                    autocomplete="new-password"
                    class="block h-12 w-full rounded-xl border bg-surface-container-lowest/60 pl-11 pr-11 text-body-sm text-on-surface transition-all duration-200 placeholder:text-on-surface-variant focus:bg-surface focus:ring-2"
                    :class="
                      password.length > 0 && password.length < 8
                        ? 'border-error focus:border-error focus:ring-error/20'
                        : 'border-secondary/35 focus:border-primary focus:ring-primary/20'
                    "
                    placeholder="Minimal 8 karakter"
                  >
                  <button
                    type="button"
                    class="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-outline transition-colors hover:text-primary"
                    :aria-label="showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'"
                    @click="showPassword = !showPassword"
                  >
                    <EyeOff
                      v-if="showPassword"
                      class="h-5 w-5"
                      :stroke-width="1.75"
                    />
                    <Eye
                      v-else
                      class="h-5 w-5"
                      :stroke-width="1.75"
                    />
                  </button>
                </div>
              </div>

              <div class="space-y-1.5">
                <label
                  class="text-label-sm font-semibold text-on-surface"
                  for="confirm"
                >Konfirmasi Kata Sandi</label>
                <div class="group relative">
                  <KeyRound
                    class="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-outline transition-colors group-focus-within:text-primary"
                    :stroke-width="1.75"
                  />
                  <input
                    id="confirm"
                    v-model="confirm"
                    name="confirm_password"
                    :type="showPassword ? 'text' : 'password'"
                    required
                    autocomplete="new-password"
                    class="block h-12 w-full rounded-xl border bg-surface-container-lowest/60 pl-11 pr-3 text-body-sm text-on-surface transition-all duration-200 placeholder:text-on-surface-variant focus:bg-surface focus:ring-2"
                    :class="
                      passwordMismatch
                        ? 'border-error focus:border-error focus:ring-error/20'
                        : 'border-secondary/35 focus:border-primary focus:ring-primary/20'
                    "
                    placeholder="Ulangi kata sandi"
                  >
                </div>
                <p
                  v-if="passwordMismatch"
                  class="text-caption font-medium text-error"
                >
                  Konfirmasi kata sandi tidak cocok.
                </p>
              </div>

              <label class="flex items-start gap-2.5 pt-1 text-caption text-on-surface-variant">
                <input
                  v-model="agree"
                  type="checkbox"
                  class="mt-0.5 h-4 w-4 rounded border-secondary/40 text-primary focus:ring-primary/20"
                >
                <span>
                  Saya menyetujui
                  <span class="font-semibold text-primary">Syarat &amp; Ketentuan</span> serta
                  <span class="font-semibold text-primary">Kebijakan Privasi</span> UNCP Skripsi.
                </span>
              </label>

              <p
                v-if="error"
                class="rounded-xl bg-error-container/90 px-3.5 py-2.5 text-caption font-medium text-on-error-container lg:animate-auth-shake"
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
                Daftar
              </AppButton>
              <p class="pt-1 text-center text-body-sm text-on-surface-variant">
                Sudah punya akun?
                <RouterLink
                  :to="{ name: 'login' }"
                  class="font-bold text-secondary transition-colors hover:text-primary hover:underline"
                >
                  Masuk
                </RouterLink>
              </p>
            </form>
          </div>

          <p class="mt-8 text-center text-caption text-on-surface-variant">
            © 2026 Universitas Cokroaminoto Palopo
          </p>
        </div>
      </div>
    </div>

    <ConfirmModal
      :open="showGhostPrompt"
      :loading="ghostBusy"
      title="Akun belum terdaftar"
      confirm-label="Daftar dengan NIM"
      @confirm="onGhostRegister"
      @cancel="onGhostCancel"
    >
      <p>
        Gmail
        <span class="font-semibold text-on-surface">{{ ghostEmail || '—' }}</span>
        belum terhubung ke akun mahasiswa mana pun.
      </p>
      <p class="mt-2">
        Lanjutkan pendaftaran dengan NIM Anda, atau pilih
        <span class="font-medium text-on-surface">Batal</span>
        untuk kembali (akun sementara ini akan dihapus).
      </p>
    </ConfirmModal>
  </div>
</template>
