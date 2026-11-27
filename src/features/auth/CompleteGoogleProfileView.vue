<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { User, Hash, Phone, Info } from 'lucide-vue-next'
import { isValidNim, isValidPhone } from '@/lib/nimAuth'
import { useAuthStore } from '@/stores/auth'
import { getNimRegistrationInfo } from '@/lib/supabase/identityIntegrity'
import AppButton from '@/components/AppButton.vue'
import { formatSupabaseError } from '@/lib/supabase/errors'
import StudentAuthLayout from '@/components/auth/StudentAuthLayout.vue'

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
            class="block h-12 w-full rounded-xl border border-outline bg-surface-container-lowest pl-11 pr-3 text-base text-on-surface placeholder:text-on-surface-variant transition-all duration-200 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/50"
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
  </StudentAuthLayout>
</template>
