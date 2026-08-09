<script setup lang="ts">
import { ref, watch, nextTick, onUnmounted } from 'vue'
import { KeyRound, Mail, Lock, Eye, EyeOff, X, ArrowLeft, CheckCircle2 } from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import { useAuthStore } from '@/stores/auth'

const props = defineProps<{
  modelValue: boolean
  defaultIdentifier?: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
}>()

const auth = useAuthStore()

const step = ref<1 | 2 | 3>(1)
const identifier = ref('')
const resolvedEmail = ref('')
const otpDigits = ref(['', '', '', '', '', ''])
const digitInputRefs = ref<(HTMLInputElement | null)[]>([])
const newPassword = ref('')
const confirmPassword = ref('')
const showPassword = ref(false)

const loading = ref(false)
const error = ref('')
const successMessage = ref('')
const cooldownSeconds = ref(0)
let timerId: ReturnType<typeof setInterval> | null = null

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
})

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      resetForm()
      if (props.defaultIdentifier) {
        identifier.value = props.defaultIdentifier
      }
    }
  },
)

function resetForm() {
  step.value = 1
  identifier.value = props.defaultIdentifier ?? ''
  resolvedEmail.value = ''
  otpDigits.value = ['', '', '', '', '', '']
  newPassword.value = ''
  confirmPassword.value = ''
  error.value = ''
  successMessage.value = ''
  loading.value = false
}

function closeModal() {
  emit('update:modelValue', false)
}

async function handleSendOtp() {
  error.value = ''
  if (!identifier.value.trim()) {
    error.value = 'Masukkan NIM atau Email Anda'
    return
  }
  loading.value = true
  try {
    const email = await auth.requestPasswordResetOtp(identifier.value.trim())
    resolvedEmail.value = email
    step.value = 2
    startCooldown(60)
    await nextTick()
    digitInputRefs.value[0]?.focus()
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Gagal mengirimkan kode OTP. Periksa NIM/Email Anda.'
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
    await auth.verifyPasswordResetOtp(resolvedEmail.value, token)
    step.value = 3
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Kode OTP tidak valid atau telah kadaluarsa.'
  } finally {
    loading.value = false
  }
}

async function handleSetNewPassword() {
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
    successMessage.value = 'Kata sandi berhasil diperbarui! Silakan masuk kembali.'
    setTimeout(() => {
      closeModal()
    }, 2000)
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Gagal memperbarui kata sandi. Coba lagi.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="modelValue"
      class="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      @click.self="closeModal"
    >
      <div class="relative w-full max-w-md rounded-3xl border border-secondary/30 bg-surface p-6 shadow-2xl transition-all sm:p-8">
        <!-- Close button -->
        <button
          type="button"
          class="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
          aria-label="Tutup"
          @click="closeModal"
        >
          <X class="h-5 w-5" :stroke-width="2" />
        </button>

        <!-- Header -->
        <div class="mb-6 text-center">
          <div class="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-container text-on-primary-container shadow-md">
            <KeyRound class="h-7 w-7" :stroke-width="1.75" />
          </div>
          <h2 class="text-headline-md font-bold text-primary">
            {{ step === 1 ? 'Lupa Kata Sandi' : step === 2 ? 'Verifikasi Kode OTP' : 'Kata Sandi Baru' }}
          </h2>
          <p class="mt-1 text-body-sm text-on-surface-variant">
            <template v-if="step === 1">
              Masukkan NIM atau email terdaftar Anda. Kami akan mengirimkan kode 6-digit ke email.
            </template>
            <template v-else-if="step === 2">
              Kode OTP telah dikirim ke <span class="font-semibold text-on-surface">{{ resolvedEmail }}</span>.
            </template>
            <template v-else>
              Buat kata sandi baru yang kuat untuk akun Anda.
            </template>
          </p>
        </div>

        <!-- Success Toast -->
        <div
          v-if="successMessage"
          class="mb-4 flex items-center gap-2 rounded-xl bg-success-container px-4 py-3 text-caption font-medium text-on-success-container"
        >
          <CheckCircle2 class="h-5 w-5 shrink-0" />
          <span>{{ successMessage }}</span>
        </div>

        <!-- Error Toast -->
        <div
          v-if="error"
          class="mb-4 rounded-xl bg-error-container/90 px-4 py-2.5 text-caption font-medium text-on-error-container"
          role="alert"
        >
          {{ error }}
        </div>

        <!-- STEP 1: Request OTP -->
        <form
          v-if="step === 1"
          class="space-y-4"
          @submit.prevent="handleSendOtp"
        >
          <div class="space-y-1.5">
            <label class="text-label-sm font-semibold text-on-surface" for="reset-identifier">NIM atau Email</label>
            <div class="group relative">
              <Mail class="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-outline transition-colors group-focus-within:text-primary" :stroke-width="1.75" />
              <input
                id="reset-identifier"
                v-model="identifier"
                type="text"
                required
                class="block h-12 w-full rounded-xl border border-secondary/35 bg-surface-container-lowest/60 pl-11 pr-3 text-body-sm text-on-surface transition-all focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/20"
                placeholder="Contoh: 2204411184 atau email@uncp.ac.id"
              >
            </div>
          </div>

          <AppButton
            type="submit"
            class="w-full"
            size="lg"
            :loading="loading"
          >
            Kirim Kode OTP
          </AppButton>
        </form>

        <!-- STEP 2: Input 6-Digit OTP -->
        <form
          v-else-if="step === 2"
          class="space-y-5"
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
              class="h-12 w-11 rounded-xl border-2 border-secondary/35 bg-surface-container-lowest/60 text-center text-title-lg font-bold text-primary transition-all focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/20"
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
            Verifikasi OTP
          </AppButton>

          <div class="flex items-center justify-between text-caption">
            <button
              type="button"
              class="inline-flex items-center gap-1 font-semibold text-secondary hover:text-primary"
              @click="step = 1"
            >
              <ArrowLeft class="h-4 w-4" /> Ubah Email/NIM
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

        <!-- STEP 3: Set New Password -->
        <form
          v-else-if="step === 3"
          class="space-y-4"
          @submit.prevent="handleSetNewPassword"
        >
          <div class="space-y-1.5">
            <label class="text-label-sm font-semibold text-on-surface" for="new-pass">Kata Sandi Baru</label>
            <div class="group relative">
              <Lock class="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-outline transition-colors group-focus-within:text-primary" :stroke-width="1.75" />
              <input
                id="new-pass"
                v-model="newPassword"
                :type="showPassword ? 'text' : 'password'"
                required
                minlength="8"
                class="block h-12 w-full rounded-xl border border-secondary/35 bg-surface-container-lowest/60 pl-11 pr-11 text-body-sm text-on-surface transition-all focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/20"
                placeholder="Minimal 8 karakter"
              >
              <button
                type="button"
                class="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-outline hover:text-primary"
                @click="showPassword = !showPassword"
              >
                <EyeOff v-if="showPassword" class="h-5 w-5" />
                <Eye v-else class="h-5 w-5" />
              </button>
            </div>
          </div>

          <div class="space-y-1.5">
            <label class="text-label-sm font-semibold text-on-surface" for="confirm-pass">Konfirmasi Kata Sandi Baru</label>
            <div class="group relative">
              <Lock class="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-outline transition-colors group-focus-within:text-primary" :stroke-width="1.75" />
              <input
                id="confirm-pass"
                v-model="confirmPassword"
                :type="showPassword ? 'text' : 'password'"
                required
                minlength="8"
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
      </div>
    </div>
  </Teleport>
</template>
