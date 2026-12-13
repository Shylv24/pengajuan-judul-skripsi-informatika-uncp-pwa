<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Lock, Mail, Shield, Eye, EyeOff } from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'
import { isStaffPortalEnabled } from '@/lib/supabase/schedules'
import { formatSupabaseError } from '@/lib/supabase/errors'
import AppButton from '@/components/AppButton.vue'
import ForgotPasswordModal from '@/features/auth/ForgotPasswordModal.vue'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const staffEmail = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)
const showPassword = ref(false)
const showForgotModal = ref(false)

const previousTitle = document.title
let robotsMeta: HTMLMetaElement | null = null

const portalDisabled = ref(false)

function safeRedirectPath(raw: unknown): string {
  if (typeof raw !== 'string') return '/beranda'
  const trimmed = raw.trim()
  return trimmed.startsWith('/') && !trimmed.startsWith('//') ? trimmed : '/beranda'
}

onMounted(async () => {
  document.title = 'Portal Staf — Universitas Cokroaminoto Palopo'
  robotsMeta = document.createElement('meta')
  robotsMeta.name = 'robots'
  robotsMeta.content = 'noindex, nofollow'
  document.head.appendChild(robotsMeta)

  if (auth.loading) await auth.init()
  if (auth.isAuthenticated && (auth.role === 'admin' || auth.role === 'kaprodi')) {
    await router.replace(safeRedirectPath(route.query.redirect))
    return
  }

  // Check if staff portal is disabled by Superadmin
  try {
    const enabled = await isStaffPortalEnabled()
    if (!enabled) portalDisabled.value = true
  } catch {
    // Ignore error if offline or network issue
  }
})

onUnmounted(() => {
  document.title = previousTitle
  robotsMeta?.remove()
})

async function onSubmit(event: SubmitEvent) {
  if (loading.value || portalDisabled.value) return
  error.value = ''
  const form = event.currentTarget as HTMLFormElement
  const invalid = form.querySelector<HTMLInputElement>('input:invalid')
  if (invalid) {
    error.value = invalid.type === 'email' ? 'Isi alamat email staf yang valid.' : 'Kata sandi wajib diisi.'
    invalid.focus()
    return
  }
  loading.value = true
  try {
    const enabled = await isStaffPortalEnabled().catch(() => true)
    if (!enabled) {
      portalDisabled.value = true
      return
    }
    await auth.signInStaff(staffEmail.value.trim(), password.value)
    await router.push(safeRedirectPath(route.query.redirect))
  } catch (e) {
    const raw = e instanceof Error ? e.message : ''
    if (raw.includes('Invalid login credentials')) {
      error.value = 'Email atau kata sandi salah. Pastikan akun staf Anda telah didaftarkan oleh Superadmin.'
    } else {
      error.value = formatSupabaseError(e)
    }
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div
    role="main"
    class="auth-screen relative flex min-h-dvh w-full flex-col justify-center overflow-x-clip bg-surface-container-low px-4 py-6 sm:py-8"
  >
    <div class="relative mx-auto w-full max-w-sm">
      <div class="mb-6 flex flex-col items-center text-center">
        <div
          class="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-on-primary shadow-md"
        >
          <Shield
            class="h-6 w-6"
            :stroke-width="1.75"
          />
        </div>
        <h1 class="text-headline-md text-primary">
          Portal Staf
        </h1>
        <p class="mt-1 text-caption text-on-surface-variant">
          Akses terbatas — email terdaftar prodi
        </p>
      </div>

      <form
        novalidate
        class="space-y-4 rounded-2xl border border-outline-variant bg-surface p-5 sm:p-8"
        @submit.prevent="onSubmit"
      >
        <div class="space-y-1.5">
          <label
            class="text-label-sm text-on-surface"
            for="staff-email"
          >Email</label>
          <div class="relative">
            <Mail
              class="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-outline"
              :stroke-width="1.75"
            />
            <input
              id="staff-email"
              v-model="staffEmail"
              type="email"
              required
              autocomplete="username"
              class="block h-11 w-full rounded-xl border border-outline-variant bg-surface pl-11 pr-3 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary"
              placeholder="staf@uncp.ac.id"
            >
          </div>
        </div>

        <div class="space-y-1.5">
          <label
            class="text-label-sm text-on-surface"
            for="staff-password"
          >Kata Sandi</label>
          <div class="relative">
            <Lock
              class="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-outline"
              :stroke-width="1.75"
            />
            <input
              id="staff-password"
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              required
              autocomplete="current-password"
              class="block h-11 w-full rounded-xl border border-outline-variant bg-surface pl-11 pr-11 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary"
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
          :default-identifier="staffEmail"
        />

        <p
          v-if="portalDisabled"
          class="rounded-xl bg-error-container/80 p-3 text-body-sm font-medium text-on-error-container"
          role="alert"
        >
          Portal Login Staf saat ini sedang ditutup atau dalam pemeliharaan oleh Superadmin.
        </p>

        <p
          v-else-if="error"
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
          :disabled="portalDisabled"
        >
          Masuk
        </AppButton>
      </form>
    </div>
  </div>
</template>
