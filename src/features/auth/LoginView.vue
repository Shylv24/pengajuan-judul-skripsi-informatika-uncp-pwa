<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { GraduationCap, Hash, Lock, Eye, EyeOff } from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'
import { formatSupabaseError } from '@/lib/supabase/errors'
import AppButton from '@/components/AppButton.vue'
import GoogleAuthButton from '@/components/GoogleAuthButton.vue'
import ForgotPasswordModal from '@/features/auth/ForgotPasswordModal.vue'
import ConfirmModal from '@/components/ConfirmModal.vue'
import AuthDesktopPanel from '@/components/auth/AuthDesktopPanel.vue'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const nim = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)
const googleLoading = ref(false)
const showPassword = ref(false)
const showForgotModal = ref(false)
const ghostEmail = ref('')
const showGhostPrompt = ref(false)
const ghostBusy = ref(false)

function openGhostPrompt() {
  ghostEmail.value =
    auth.linkedGoogleEmail ?? auth.profile?.google_email ?? ''
  showGhostPrompt.value = true
}

onMounted(() => {
  // Stale Google session without NIM (e.g. returning to /login after OAuth)
  // → prompt instead of silently redirecting to onboarding. Only when a real
  // Google identity exists (needsGoogleOnboarding alone may match legacy
  // non-synthetic student emails that have no Google link).
  if (auth.needsGoogleOnboarding && (auth.linkedGoogleEmail || auth.profile?.google_email)) {
    openGhostPrompt()
  }
})

async function afterAuthRedirect() {
  if (auth.needsGoogleOnboarding && (auth.linkedGoogleEmail || auth.profile?.google_email)) {
    openGhostPrompt()
    return
  }
  const redirect = (route.query.redirect as string) || '/beranda'
  await router.push(redirect)
}

async function onSubmitNim() {
  error.value = ''
  loading.value = true
  try {
    await auth.signInStudent(nim.value.trim(), password.value)
    await afterAuthRedirect()
  } catch (e) {
    const raw = e instanceof Error ? e.message : ''
    if (raw.includes('Invalid login credentials')) {
      error.value = 'NIM atau kata sandi salah. Jika belum punya akun, silakan Daftar (Sign Up).'
    } else {
      error.value = formatSupabaseError(e)
    }
  } finally {
    loading.value = false
  }
}

async function onGoogle() {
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
    await router.replace({ name: 'login' })
  } catch (e) {
    error.value = formatSupabaseError(e)
    ghostBusy.value = false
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
        class="absolute -left-16 -top-10 h-64 w-64 rounded-full"
        style="background: radial-gradient(circle, rgba(190, 241, 165, 0.35) 0%, transparent 70%)"
      />
      <div
        class="absolute -bottom-16 -right-10 h-72 w-72 rounded-full"
        style="background: radial-gradient(circle, rgba(251, 188, 0, 0.25) 0%, transparent 70%)"
      />
    </div>

    <div class="lg:grid lg:h-dvh lg:grid-cols-[1.05fr_1fr]">
      <AuthDesktopPanel
        title="Ajukan judul skripsi langsung dari Gmail Anda."
        accent-word="langsung"
        subtitle="Portal pengajuan judul skripsi Program Studi Informatika Universitas Cokroaminoto Palopo — formal, terlacak, tanpa kertas."
        :steps="[
          { num: '1', label: 'Masuk dengan Gmail Anda' },
          { num: '2', label: 'Terhubung ke NIM mahasiswa' },
          { num: '3', label: 'Ajukan judul skripsi' },
        ]"
      />

      <div class="relative flex flex-col justify-center lg:max-h-dvh lg:overflow-y-auto lg:px-12 lg:py-10">
        <div class="relative mx-auto w-full max-w-md lg:max-w-xl lg:animate-auth-rise lg:[animation-delay:80ms]">
          <div class="mb-6 flex flex-col items-center text-center lg:hidden">
            <div class="relative mb-3.5">
              <div
                class="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-container to-secondary-container text-on-primary shadow-lg shadow-primary/20 dark:text-on-primary-container"
              >
                <GraduationCap
                  class="h-8 w-8 drop-shadow-sm"
                  :stroke-width="1.75"
                />
              </div>
            </div>
            <h1 class="text-headline-lg font-extrabold tracking-tight text-primary">
              Pengajuan Judul Skripsi
            </h1>
            <p class="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-secondary/20 bg-surface-container-high/60 px-3 py-1 text-caption font-medium text-on-surface-variant backdrop-blur-sm">
              <span>Informatika</span>
              <span class="text-outline/40">•</span>
              <span>Universitas Cokroaminoto Palopo</span>
            </p>
          </div>

          <div class="hidden lg:block">
            <h2 class="text-headline-lg font-extrabold tracking-tight text-primary">
              Masuk
            </h2>
            <p class="mb-6 mt-1 text-body-sm text-on-surface-variant">
              Lanjutkan pengajuan judul skripsi Anda.
            </p>
          </div>

          <div class="lg:rounded-[2rem] lg:bg-primary-container/10 lg:p-1.5 lg:shadow-[0_40px_80px_-48px_rgba(19,41,16,0.45)] lg:ring-1 lg:ring-primary-container/20 lg:dark:bg-white/5 lg:dark:ring-white/10">
            <form
              class="space-y-4 rounded-3xl border border-secondary/30 bg-surface/90 p-6 backdrop-blur-md shadow-2xl shadow-primary/5 sm:p-8 lg:rounded-[1.625rem] lg:border-secondary/20 lg:bg-surface/95 lg:shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] lg:backdrop-blur-sm lg:dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]"
              @submit.prevent="onSubmitNim"
            >
        <div class="auth-google-shine lg:transition-[transform,box-shadow] lg:duration-300 lg:ease-out lg:hover:-translate-y-0.5 lg:hover:shadow-xl">
          <GoogleAuthButton
            :loading="googleLoading"
            @click="onGoogle"
          />
        </div>

        <div class="flex items-center gap-3">
          <span class="h-px flex-1 bg-outline-variant/40" />
          <span class="text-caption font-medium text-on-surface-variant/80">atau masuk dengan NIM</span>
          <span class="h-px flex-1 bg-outline-variant/40" />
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
              class="block h-12 w-full rounded-xl border border-secondary/35 bg-surface-container-lowest/60 pl-11 pr-3 text-body-sm text-on-surface placeholder:text-outline/60 transition-all duration-200 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/20"
              placeholder="Contoh: 2204411184"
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
              autocomplete="current-password"
              class="block h-12 w-full rounded-xl border border-secondary/35 bg-surface-container-lowest/60 pl-11 pr-11 text-body-sm text-on-surface placeholder:text-outline/60 transition-all duration-200 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/20"
              placeholder="••••••••"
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

        <div class="flex items-center justify-end">
          <button
            type="button"
            class="text-caption font-semibold text-secondary transition-colors hover:text-primary hover:underline"
            @click="showForgotModal = true"
          >
            Lupa kata sandi?
          </button>
        </div>

        <ForgotPasswordModal
          v-model="showForgotModal"
          :default-identifier="nim"
        />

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
          Masuk dengan NIM
        </AppButton>

        <p class="pt-1 text-center text-body-sm text-on-surface-variant">
          Belum punya akun?
          <RouterLink
            :to="{ name: 'register' }"
            class="font-bold text-secondary transition-colors hover:text-primary hover:underline"
          >
            Daftar
          </RouterLink>
        </p>
          </form>
          </div>

          <p class="mt-8 text-center text-caption text-on-surface-variant/70">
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
        Daftarkan NIM Anda untuk membuat akun, atau pilih
        <span class="font-medium text-on-surface">Batal</span>
        untuk kembali (akun sementara ini akan dihapus).
      </p>
    </ConfirmModal>
  </div>
</template>
