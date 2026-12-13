<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { GraduationCap } from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'
import { formatSupabaseError } from '@/lib/supabase/errors'
import ConfirmModal from '@/components/ConfirmModal.vue'

const auth = useAuthStore()
const router = useRouter()
const error = ref('')
const ghostEmail = ref('')
const showGhostPrompt = ref(false)
const ghostBusy = ref(false)
let errorRedirectTimer: number | null = null

onBeforeUnmount(() => {
  if (errorRedirectTimer !== null) window.clearTimeout(errorRedirectTimer)
})

onMounted(async () => {
  try {
    const mode = await auth.finishOAuthCallback()
    if (mode === 'ghost') {
      ghostEmail.value =
        auth.linkedGoogleEmail ?? auth.profile?.google_email ?? ''
      showGhostPrompt.value = true
      return
    }
    if (mode === 'link') {
      await router.replace({ name: 'profile', query: { linked: '1' } })
      return
    }
    await router.replace({ name: 'home-redirect' })
  } catch (e) {
    error.value = formatSupabaseError(e)
    errorRedirectTimer = window.setTimeout(() => {
      void router.replace({ name: 'login' })
    }, 4000)
  }
})

async function onGhostRegister() {
  await router.replace({ name: 'complete-google-profile' })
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
  <div class="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-6 text-center">
    <div
      class="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-container text-on-primary shadow-lg dark:text-on-primary-container"
    >
      <GraduationCap
        class="h-7 w-7"
        :stroke-width="1.75"
      />
    </div>
    <div
      v-if="!error"
      class="h-6 w-6 animate-spin rounded-full border-2 border-secondary border-t-transparent"
      aria-label="Memuat"
    />
    <p
      v-if="!error"
      class="text-body-sm text-on-surface-variant"
    >
      Menyelesaikan masuk Google…
    </p>
    <p
      v-else
      class="rounded-xl bg-error-container px-4 py-3 text-body-sm text-on-error-container"
      role="alert"
    >
      {{ error }}
    </p>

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
