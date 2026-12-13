<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Hash, Lock, Eye, EyeOff } from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'
import { formatSupabaseError } from '@/lib/supabase/errors'
import AppButton from '@/components/AppButton.vue'
import GoogleAuthButton from '@/components/GoogleAuthButton.vue'
import ForgotPasswordModal from '@/features/auth/ForgotPasswordModal.vue'
import ConfirmModal from '@/components/ConfirmModal.vue'
import StudentAuthLayout from '@/components/auth/StudentAuthLayout.vue'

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

function safeRedirectPath(raw: unknown): string {
  if (typeof raw !== 'string') return '/beranda'
  const trimmed = raw.trim()
  return trimmed.startsWith('/') && !trimmed.startsWith('//') ? trimmed : '/beranda'
}

async function afterAuthRedirect() {
  if (auth.needsGoogleOnboarding && (auth.linkedGoogleEmail || auth.profile?.google_email)) {
    openGhostPrompt()
    return
  }
  await router.push(safeRedirectPath(route.query.redirect))
}

async function onSubmitNim() {
  error.value = ''
  if (!nim.value.trim() || !password.value) {
    error.value = 'Isi NIM dan kata sandi untuk masuk.'
    return
  }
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
    showGhostPrompt.value = false
    await router.replace({ name: 'login' })
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    ghostBusy.value = false
  }
}
</script>

<template>
  <StudentAuthLayout
    title="Masuk"
    description="Lanjutkan pengajuan judul skripsi Anda."
  >
    <form
      novalidate
      class="flex flex-col gap-3.5"
      @submit.prevent="onSubmitNim"
    >
      <GoogleAuthButton
        label="Masuk dengan Google"
        :loading="googleLoading"
        @click="onGoogle"
      />

      <div class="flex items-center gap-3">
        <span class="h-px flex-1 bg-outline-variant" />
        <span class="text-caption font-medium text-on-surface-variant">atau masuk dengan NIM</span>
        <span class="h-px flex-1 bg-outline-variant" />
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
            class="block h-12 w-full rounded-xl border border-outline bg-surface-container-lowest pl-11 pr-3 text-base text-on-surface placeholder:text-on-surface-variant transition-all duration-200 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/50"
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
            class="block h-12 w-full rounded-xl border border-outline bg-surface-container-lowest pl-11 pr-12 text-base text-on-surface placeholder:text-on-surface-variant transition-all duration-200 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/50"
            placeholder="••••••••"
          >
          <button
            type="button"
            class="absolute right-0.5 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-lg text-on-surface-variant hover:text-primary focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-primary"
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

      <div class="-my-2 flex justify-end">
        <button
          type="button"
          class="inline-flex min-h-11 items-center rounded-md px-2 text-sm font-semibold text-secondary underline underline-offset-4 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
          @click="showForgotModal = true"
        >
          Lupa kata sandi?
        </button>
      </div>

      <ForgotPasswordModal v-model="showForgotModal" />

      <p
        v-if="error"
        class="rounded-xl bg-error-container px-3.5 py-2.5 text-caption font-medium text-on-error-container"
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

      <p class="text-center text-body-sm text-on-surface-variant">
        Belum punya akun?
        <RouterLink
          :to="{ name: 'register' }"
          class="inline-flex min-h-11 items-center rounded-md px-2 font-bold text-secondary underline underline-offset-4 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
        >
          Daftar
        </RouterLink>
      </p>
    </form>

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
  </StudentAuthLayout>
</template>
