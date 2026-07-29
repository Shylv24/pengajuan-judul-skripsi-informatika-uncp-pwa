<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { GraduationCap, Hash, Lock, Eye, EyeOff } from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'
import AppButton from '@/components/AppButton.vue'
import GoogleAuthButton from '@/components/GoogleAuthButton.vue'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const nim = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)
const googleLoading = ref(false)
const showPassword = ref(false)
const showForgotHint = ref(false)

async function afterAuthRedirect() {
  if (auth.needsGoogleOnboarding) {
    await router.push({ name: 'complete-google-profile' })
    return
  }
  const redirect = (route.query.redirect as string) || '/beranda'
  await router.push(redirect)
}

async function onSubmitStudent() {
  error.value = ''
  loading.value = true
  try {
    await auth.signInStudent(nim.value.trim(), password.value)
    await afterAuthRedirect()
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Gagal masuk. Periksa NIM dan kata sandi.'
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
    error.value = e instanceof Error ? e.message : 'Gagal membuka login Google.'
    googleLoading.value = false
  }
}
</script>

<template>
  <div
    class="auth-screen relative flex min-h-dvh w-full flex-col justify-center overflow-y-auto overflow-x-clip px-4 py-10 max-lg:justify-start max-lg:py-8"
  >
    <div
      class="pointer-events-none absolute -left-16 -top-10 h-64 w-64 animate-float rounded-full bg-secondary-container/50 blur-3xl"
      aria-hidden="true"
    />
    <div
      class="pointer-events-none absolute -bottom-16 -right-10 h-72 w-72 animate-float rounded-full bg-tertiary-fixed-dim/40 blur-3xl"
      style="animation-delay: 1.2s"
      aria-hidden="true"
    />

    <div class="relative mx-auto w-full max-w-md animate-fade-in-up">
      <div class="mb-6 flex flex-col items-center text-center">
        <div class="relative mb-4">
          <span
            class="absolute inset-0 animate-ring rounded-2xl border-2 border-primary-container/40"
            aria-hidden="true"
          />
          <div
            class="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-container text-on-primary shadow-lg"
          >
            <GraduationCap
              class="h-8 w-8"
              :stroke-width="1.75"
            />
          </div>
        </div>
        <h1 class="text-headline-lg text-primary">
          Pengajuan Judul Skripsi
        </h1>
        <p class="mt-1 text-body-sm text-on-surface-variant">
          Program Studi Informatika — Universitas Cokroaminoto Palopo
        </p>
      </div>

      <form
        class="space-y-4 rounded-2xl border border-secondary/40 bg-surface p-6 shadow-xl"
        @submit.prevent="onSubmitStudent"
      >
        <GoogleAuthButton
          :loading="googleLoading"
          @click="onGoogle"
        />

        <div class="flex items-center gap-3">
          <span class="h-px flex-1 bg-outline-variant/50" />
          <span class="text-caption text-on-surface-variant">atau NIM</span>
          <span class="h-px flex-1 bg-outline-variant/50" />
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
              autocomplete="username"
              class="block h-12 w-full rounded-xl border border-secondary bg-surface pl-11 pr-3 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary"
              placeholder="Contoh: 2204411184"
            >
          </div>
        </div>

        <div class="space-y-1.5">
          <label
            class="text-label-sm text-on-surface"
            for="password"
          >Kata Sandi</label>
          <div class="relative">
            <Lock
              class="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-outline"
              :stroke-width="1.75"
            />
            <input
              id="password"
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              required
              autocomplete="current-password"
              class="block h-12 w-full rounded-xl border border-secondary bg-surface pl-11 pr-11 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary"
              placeholder="••••••••"
            >
            <button
              type="button"
              class="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-outline hover:text-primary"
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

        <button
          type="button"
          class="text-caption font-semibold text-secondary hover:underline"
          @click="showForgotHint = !showForgotHint"
        >
          Lupa kata sandi?
        </button>
        <p
          v-if="showForgotHint"
          class="rounded-xl bg-surface-container-low px-3 py-2 text-caption text-on-surface-variant"
        >
          Hubungi admin prodi untuk reset sandi, atau masuk dengan Google jika sudah terhubung.
        </p>

        <p
          v-if="error"
          class="rounded-xl bg-error-container px-3 py-2 text-caption text-on-error-container"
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
          Masuk
        </AppButton>

        <p class="text-center text-body-sm text-on-surface-variant">
          Belum punya akun?
          <RouterLink
            :to="{ name: 'register' }"
            class="font-semibold text-secondary hover:underline"
          >
            Daftar
          </RouterLink>
        </p>
      </form>

      <p class="mt-8 text-center text-caption text-on-surface-variant/80">
        © 2026 Universitas Cokroaminoto Palopo
      </p>
    </div>
  </div>
</template>
