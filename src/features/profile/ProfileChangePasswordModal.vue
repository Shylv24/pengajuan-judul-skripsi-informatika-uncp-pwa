<script setup lang="ts">
import { DialogTitle } from '@headlessui/vue'
import AppDialog from '@/components/AppDialog.vue'
import { computed, ref, watch, nextTick, onUnmounted } from 'vue'
import { KeyRound, Mail, Lock, Eye, EyeOff, X, ArrowLeft, CheckCircle2, ShieldCheck } from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import { useAuthStore } from '@/stores/auth'
import { isSyntheticStudentEmail } from '@/lib/nimAuth'
import { formatSupabaseError } from '@/lib/supabase/errors'

const props = defineProps<{
  modelValue: boolean
  email: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
}>()

const auth = useAuthStore()

const isSyntheticAccount = computed(() => isSyntheticStudentEmail(props.email))
const step = ref<1 | 2 | 3>(1)
const otpDigits = ref(['', '', '', '', '', ''])
const digitInputRefs = ref<(HTMLInputElement | null)[]>([])
const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const showPassword = ref(false)

const loading = ref(false)
const error = ref('')
const successMessage = ref('')
const cooldownSeconds = ref(0)
let timerId: ReturnType<typeof setInterval> | null = null
let closeTimerId: number | null = null

function clearCloseTimer() {
  if (closeTimerId) {
    window.clearTimeout(closeTimerId)
    closeTimerId = null
  }
}

function startCooldown(seconds = 60) {
  cooldownSeconds.value = seconds
  if (timerId) clearInterval(timerId)
  timerId = setInterval(() => {
    if (cooldownSeconds.value > 0) {
      cooldownSeconds.value--
    } else if (timerId) {
      clearInterval(timerId)
      timerId = null
    }
  }, 1000)
}

onUnmounted(() => {
  if (timerId) clearInterval(timerId)
  clearCloseTimer()
})

watch(
  () => props.modelValue,
  (open) => {
    if (open) resetForm()
    else clearCloseTimer()
  },
)

function resetForm() {
  clearCloseTimer()
  step.value = 1
  otpDigits.value = ['', '', '', '', '', '']
  currentPassword.value = ''
  newPassword.value = ''
  confirmPassword.value = ''
  error.value = ''
  successMessage.value = ''
  loading.value = false
}

function closeModal() {
  clearCloseTimer()
  emit('update:modelValue', false)
}

async function handleSyntheticChangePassword() {
  if (loading.value) return
  error.value = ''
  if (!currentPassword.value) {
    error.value = 'Masukkan kata sandi saat ini.'
    return
  }
  if (newPassword.value.length < 8) {
    error.value = 'Kata sandi baru minimal 8 karakter.'
    return
  }
  if (newPassword.value !== confirmPassword.value) {
    error.value = 'Konfirmasi kata sandi tidak cocok.'
    return
  }
  loading.value = true
  try {
    await auth.changePasswordWithCurrent(currentPassword.value, newPassword.value)
    successMessage.value = 'Kata sandi berhasil diperbarui.'
    closeTimerId = window.setTimeout(() => {
      closeModal()
    }, 1500)
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    loading.value = false
  }
}

async function handleSendOtp() {
  error.value = ''
  if (!props.email) {
    error.value = 'Email akun tidak ditemukan. Hubungi admin untuk dibantu.'
    return
  }
  loading.value = true
  try {
    await auth.requestPasswordResetOtp(props.email)
    step.value = 2
    startCooldown(60)
    await nextTick()
    digitInputRefs.value[0]?.focus()
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    loading.value = false
  }
}

function onDigitInput(index: number, event: Event) {
  const input = event.target as HTMLInputElement
  const val = input.value.replace(/\D/g, '')
  otpDigits.value[index] = val ? val[val.length - 1] : ''

  if (val && index < 5) {
    digitInputRefs.value[index + 1]?.focus()
  }
}

function onDigitKeyDown(index: number, event: KeyboardEvent) {
  if (event.key === 'Backspace' && !otpDigits.value[index] && index > 0) {
    digitInputRefs.value[index - 1]?.focus()
  }
}

function onDigitPaste(event: ClipboardEvent) {
  event.preventDefault()
  const pasted = event.clipboardData?.getData('text').replace(/\D/g, '') || ''
  if (!pasted) return
  for (let i = 0; i < 6; i++) {
    otpDigits.value[i] = pasted[i] || ''
  }
  const lastIndex = Math.min(pasted.length, 6) - 1
  if (lastIndex >= 0) {
    digitInputRefs.value[lastIndex]?.focus()
  }
}

async function handleVerifyOtp() {
  error.value = ''
  const token = otpDigits.value.join('')
  if (token.length < 6) {
    error.value = 'Masukkan 6 digit kode OTP secara lengkap'
    return
  }
  loading.value = true
  try {
    await auth.verifyPasswordResetOtp(props.email, token)
    step.value = 3
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    loading.value = false
  }
}

async function handleSetNewPassword() {
  if (loading.value) return
  error.value = ''
  if (newPassword.value.length < 8) {
    error.value = 'Kata sandi minimal 8 karakter'
    return
  }
  if (newPassword.value !== confirmPassword.value) {
    error.value = 'Konfirmasi kata sandi tidak cocok'
    return
  }
  loading.value = true
  try {
    await auth.changePassword(newPassword.value)
    successMessage.value = 'Kata sandi berhasil diperbarui.'
    closeTimerId = window.setTimeout(() => {
      closeModal()
    }, 1500)
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <AppDialog
    :open="modelValue"
    panel-class="max-w-md p-5 sm:p-8"
    centered
    @close="closeModal"
  >
  <button
    type="button"
    class="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
    aria-label="Tutup"
    @click="closeModal"
  >
    <X class="h-5 w-5" :stroke-width="2" />
  </button>

  <div class="mb-6 text-center">
    <div class="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-container text-on-primary-container shadow-md">
      <KeyRound class="h-7 w-7" :stroke-width="1.75" />
    </div>
    <DialogTitle class="text-headline-md font-bold text-primary">
      {{ isSyntheticAccount ? 'Ganti Kata Sandi' : step === 1 ? 'Ganti Kata Sandi' : step === 2 ? 'Verifikasi Kode OTP' : 'Kata Sandi Baru' }}
    </DialogTitle>
    <p class="mt-1 text-body-sm text-on-surface-variant">
      <template v-if="isSyntheticAccount">
        Masukkan kata sandi saat ini untuk memverifikasi identitas akun NIM Anda.
      </template>
      <template v-else-if="step === 1">
        Untuk keamanan, kami akan mengirim kode verifikasi 6-digit ke email terdaftar Anda.
      </template>
      <template v-else-if="step === 2">
        Kode OTP telah dikirim ke <span class="font-semibold text-on-surface">{{ email }}</span>.
      </template>
      <template v-else>
        Buat kata sandi baru yang kuat untuk akun Anda.
      </template>
    </p>
  </div>

  <div
    v-if="successMessage"
    role="status"
    class="panel-enter mb-4 flex items-center gap-2 rounded-xl bg-secondary-container px-4 py-3 text-caption font-medium text-on-secondary-container"
  >
    <CheckCircle2 class="h-5 w-5 shrink-0" />
    <span>{{ successMessage }}</span>
  </div>

  <div
    v-if="error"
    class="mb-4 rounded-xl bg-error-container/90 px-4 py-2.5 text-caption font-medium text-on-error-container"
    role="alert"
  >
    {{ error }}
  </div>

  <form
    v-if="isSyntheticAccount"
    novalidate
    class="panel-enter space-y-4"
    @submit.prevent="handleSyntheticChangePassword"
  >
    <div class="space-y-1.5">
      <label class="text-label-sm font-semibold text-on-surface" for="profile-pwd-current">Kata Sandi Saat Ini</label>
      <div class="group relative">
        <Lock class="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-outline transition-colors group-focus-within:text-primary" :stroke-width="1.75" />
        <input
          id="profile-pwd-current"
          v-model="currentPassword"
          name="current_password"
          :type="showPassword ? 'text' : 'password'"
          required
          autocomplete="current-password"
          class="block h-12 w-full rounded-xl border border-secondary/35 bg-surface-container-lowest/60 pl-11 pr-11 text-body-sm text-on-surface transition-all focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/20"
          placeholder="Masukkan kata sandi lama"
        >
        <button
          type="button"
          class="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-outline hover:text-primary"
          :aria-label="showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'"
          @click="showPassword = !showPassword"
        >
          <EyeOff v-if="showPassword" class="h-5 w-5" />
          <Eye v-else class="h-5 w-5" />
        </button>
      </div>
    </div>

    <div class="space-y-1.5">
      <label class="text-label-sm font-semibold text-on-surface" for="profile-pwd-new-nim">Kata Sandi Baru</label>
      <div class="group relative">
        <Lock class="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-outline transition-colors group-focus-within:text-primary" :stroke-width="1.75" />
        <input
          id="profile-pwd-new-nim"
          v-model="newPassword"
          name="new_password"
          :type="showPassword ? 'text' : 'password'"
          required
          minlength="8"
          autocomplete="new-password"
          class="block h-12 w-full rounded-xl border border-secondary/35 bg-surface-container-lowest/60 pl-11 pr-11 text-body-sm text-on-surface transition-all focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/20"
          placeholder="Minimal 8 karakter"
        >
      </div>
    </div>

    <div class="space-y-1.5">
      <label class="text-label-sm font-semibold text-on-surface" for="profile-pwd-confirm-nim">Konfirmasi Kata Sandi Baru</label>
      <div class="group relative">
        <Lock class="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-outline transition-colors group-focus-within:text-primary" :stroke-width="1.75" />
        <input
          id="profile-pwd-confirm-nim"
          v-model="confirmPassword"
          name="confirm_password"
          :type="showPassword ? 'text' : 'password'"
          required
          minlength="8"
          autocomplete="new-password"
          class="block h-12 w-full rounded-xl border border-secondary/35 bg-surface-container-lowest/60 pl-11 pr-11 text-body-sm text-on-surface transition-all focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/20"
          placeholder="Ulangi kata sandi baru"
        >
      </div>
    </div>

    <AppButton
      type="submit"
      class="w-full"
      size="lg"
      :loading="loading"
    >
      Simpan Kata Sandi Baru
    </AppButton>
  </form>

  <form
    v-else-if="step === 1"
    class="panel-enter space-y-4"
    @submit.prevent="handleSendOtp"
  >
    <div class="space-y-1.5">
      <label class="text-label-sm font-semibold text-on-surface" for="profile-pwd-email">Email Terdaftar</label>
      <div class="group relative">
        <Mail class="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-outline transition-colors group-focus-within:text-primary" :stroke-width="1.75" />
        <input
          id="profile-pwd-email"
          :value="email"
          type="email"
          readonly
          class="block h-12 w-full cursor-not-allowed rounded-xl border border-secondary/35 bg-surface-container-lowest/60 pl-11 pr-3 text-body-sm text-on-surface opacity-80"
        >
      </div>
    </div>

    <AppButton
      type="submit"
      class="w-full"
      size="lg"
      :loading="loading"
    >
      Kirim Kode Verifikasi
    </AppButton>

    <p class="flex items-center justify-center gap-1.5 text-caption text-on-surface-variant">
      <ShieldCheck class="h-4 w-4 text-secondary" :stroke-width="2" />
      Verifikasi ini melindungi akun Anda dari perubahan tanpa izin.
    </p>
  </form>

  <form
    v-else-if="step === 2"
    class="panel-enter space-y-5"
    @submit.prevent="handleVerifyOtp"
  >
    <div class="flex justify-center gap-2" @paste="onDigitPaste">
      <input
        v-for="(_, i) in 6"
        :key="i"
        :ref="(el) => { if (el) digitInputRefs[i] = el as HTMLInputElement }"
        v-model="otpDigits[i]"
        type="text"
        inputmode="numeric"
        maxlength="1"
        :aria-label="`Digit kode OTP ke-${i + 1}`"
        class="h-12 w-11 rounded-xl border-2 border-secondary/35 bg-surface-container-lowest/60 text-center text-headline-md font-bold text-primary transition-all focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/20"
        @input="onDigitInput(i, $event)"
        @keydown="onDigitKeyDown(i, $event)"
      >
    </div>

    <AppButton
      type="submit"
      class="w-full"
      size="lg"
      :loading="loading"
    >
      Verifikasi Kode
    </AppButton>

    <div class="flex items-center justify-between text-caption">
      <button
        type="button"
        class="inline-flex items-center gap-1 font-semibold text-secondary hover:text-primary"
        @click="step = 1"
      >
        <ArrowLeft class="h-4 w-4" /> Kembali
      </button>

      <button
        type="button"
        :disabled="cooldownSeconds > 0 || loading"
        class="font-semibold text-secondary hover:text-primary disabled:opacity-50"
        @click="handleSendOtp"
      >
        {{ cooldownSeconds > 0 ? `Kirim Ulang (${cooldownSeconds}s)` : 'Kirim Ulang OTP' }}
      </button>
    </div>
  </form>

  <form
    v-else-if="step === 3"
    novalidate
    class="panel-enter space-y-4"
    @submit.prevent="handleSetNewPassword"
  >
    <div class="space-y-1.5">
      <label class="text-label-sm font-semibold text-on-surface" for="profile-pwd-new">Kata Sandi Baru</label>
      <div class="group relative">
        <Lock class="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-outline transition-colors group-focus-within:text-primary" :stroke-width="1.75" />
        <input
          id="profile-pwd-new"
          v-model="newPassword"
          name="new_password"
          :type="showPassword ? 'text' : 'password'"
          required
          minlength="8"
          autocomplete="new-password"
          class="block h-12 w-full rounded-xl border border-secondary/35 bg-surface-container-lowest/60 pl-11 pr-11 text-body-sm text-on-surface transition-all focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/20"
          placeholder="Minimal 8 karakter"
        >
        <button
          type="button"
          class="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-outline hover:text-primary"
          :aria-label="showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'"
          @click="showPassword = !showPassword"
        >
          <EyeOff v-if="showPassword" class="h-5 w-5" />
          <Eye v-else class="h-5 w-5" />
        </button>
      </div>
    </div>

    <div class="space-y-1.5">
      <label class="text-label-sm font-semibold text-on-surface" for="profile-pwd-confirm">Konfirmasi Kata Sandi Baru</label>
      <div class="group relative">
        <Lock class="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-outline transition-colors group-focus-within:text-primary" :stroke-width="1.75" />
        <input
          id="profile-pwd-confirm"
          v-model="confirmPassword"
          name="confirm_password"
          :type="showPassword ? 'text' : 'password'"
          required
          minlength="8"
          autocomplete="new-password"
          class="block h-12 w-full rounded-xl border border-secondary/35 bg-surface-container-lowest/60 pl-11 pr-11 text-body-sm text-on-surface transition-all focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/20"
          placeholder="Ulangi kata sandi baru"
        >
      </div>
    </div>

    <AppButton
      type="submit"
      class="w-full"
      size="lg"
      :loading="loading"
    >
      Simpan Kata Sandi Baru
    </AppButton>
  </form>
  </AppDialog>
</template>
