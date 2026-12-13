<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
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
import StudentAuthLayout from '@/components/auth/StudentAuthLayout.vue'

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

onBeforeUnmount(() => {
  if (nimCheckTimer) clearTimeout(nimCheckTimer)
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
  if (loading.value) return
  error.value = ''
  if (!fullName.value.trim()) {
    error.value = 'Nama lengkap wajib diisi.'
    return
  }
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
  if (nimCheckTimer) clearTimeout(nimCheckTimer)
  loading.value = true
  try {
    await checkNimTaken()
    if (nimTakenHint.value) {
      error.value = 'NIM sudah terdaftar. Silakan Masuk (Login) ke akun Anda.'
      return
    }
    const result = await auth.signUp({
      fullName: fullName.value.trim(),
      nim: nim.value.trim(),
      phone: phone.value.trim(),
      password: password.value,
    })
    if (result.signedIn) {
      await router.replace({ name: 'complete-google-profile' })
      return
    }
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
  <StudentAuthLayout
    :title="done ? 'Akun Anda telah dibuat' : 'Daftar akun mahasiswa'"
    :description="done
      ? 'Masuk dengan NIM dan kata sandi, lalu lengkapi angkatan dan konsentrasi Anda.'
      : 'Buat akun untuk mulai mengajukan judul skripsi.'"
  >
    <form
      v-if="!done"
      novalidate
      class="flex flex-col gap-3.5"
      @submit.prevent="onSubmit"
    >
      <GoogleAuthButton
        label="Daftar dengan Google"
        :loading="googleLoading"
        @click="onGoogleRegister"
      />

      <div class="flex items-center gap-3">
        <span class="h-px flex-1 bg-outline-variant" />
        <span class="text-caption font-medium text-on-surface-variant">atau daftar dengan NIM</span>
        <span class="h-px flex-1 bg-outline-variant" />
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
            autocomplete="name"
            type="text"
            required
            class="block h-12 w-full rounded-xl border border-outline bg-surface-container-lowest pl-11 pr-3 text-base text-on-surface placeholder:text-on-surface-variant transition-all duration-200 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/50"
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
            NIM ini sudah terdaftar menggunakan
            {{ nimTakenHint.toLowerCase().endsWith('@student.uncp.ac.id') ? 'akun NIM' : 'Gmail' }}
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
            class="block h-12 w-full rounded-xl border border-outline bg-surface-container-lowest pl-11 pr-3 text-base text-on-surface placeholder:text-on-surface-variant transition-all duration-200 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/50"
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
            aria-describedby="password-length"
            :type="showPassword ? 'text' : 'password'"
            required
            autocomplete="new-password"
            class="block h-12 w-full rounded-xl border bg-surface-container-lowest pl-11 pr-12 text-base text-on-surface transition-all duration-200 placeholder:text-on-surface-variant focus:bg-surface focus:ring-2"
            :class="
              password.length > 0 && password.length < 8
                ? 'border-error focus:border-error focus:ring-error/20'
                : 'border-outline focus:border-primary focus:ring-primary/50'
            "
            placeholder="Minimal 8 karakter"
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
        <p
          id="password-length"
          class="text-caption text-on-surface-variant"
          aria-live="polite"
        >
          {{ password.length >= 8 ? 'Panjang kata sandi sudah cukup.' : 'Gunakan minimal 8 karakter.' }}
        </p>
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
            :aria-describedby="passwordMismatch ? 'password-mismatch' : undefined"
            :aria-invalid="passwordMismatch || undefined"
            name="confirm_password"
            :type="showPassword ? 'text' : 'password'"
            required
            autocomplete="new-password"
            class="block h-12 w-full rounded-xl border bg-surface-container-lowest pl-11 pr-3 text-base text-on-surface transition-all duration-200 placeholder:text-on-surface-variant focus:bg-surface focus:ring-2"
            :class="
              passwordMismatch
                ? 'border-error focus:border-error focus:ring-error/20'
                : 'border-outline focus:border-primary focus:ring-primary/50'
            "
            placeholder="Ulangi kata sandi"
          >
        </div>
        <p
          v-if="passwordMismatch"
          id="password-mismatch"
          class="text-caption font-medium text-error"
        >
          Konfirmasi kata sandi tidak cocok.
        </p>
      </div>

      <label class="flex min-h-11 cursor-pointer items-center gap-3 py-1 text-caption text-on-surface-variant">
        <input
          v-model="agree"
          type="checkbox"
          class="app-choice"
        >
        <span>
          Saya menyetujui
          <span class="font-semibold text-primary">Syarat &amp; Ketentuan</span> serta
          <span class="font-semibold text-primary">Kebijakan Privasi</span> UNCP Skripsi.
        </span>
      </label>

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
        Daftar
      </AppButton>
      <p class="text-center text-body-sm text-on-surface-variant">
        Sudah punya akun?
        <RouterLink
          :to="{ name: 'login' }"
          class="inline-flex min-h-11 items-center rounded-md px-2 font-bold text-secondary underline underline-offset-4 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
        >
          Masuk
        </RouterLink>
      </p>
    </form>

    <div
      v-else
      class="flex flex-col gap-5"
    >
      <span class="flex size-12 items-center justify-center rounded-xl bg-success text-on-success">
        <CheckCircle2
          class="size-6"
          :stroke-width="1.8"
          aria-hidden="true"
        />
      </span>
      <AppButton
        size="lg"
        block
        aria-describedby="student-auth-title"
        autofocus
        @click="router.push({ name: 'login' })"
      >
        Ke Halaman Masuk
      </AppButton>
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
  </StudentAuthLayout>
</template>
