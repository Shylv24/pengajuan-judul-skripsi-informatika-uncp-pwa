<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { GraduationCap } from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'
import { formatSupabaseError } from '@/lib/supabase/errors'

const auth = useAuthStore()
const router = useRouter()
const error = ref('')

onMounted(async () => {
  try {
    const mode = await auth.finishOAuthCallback()
    if (auth.needsGoogleOnboarding) {
      await router.replace({ name: 'complete-google-profile' })
      return
    }
    if (mode === 'link') {
      await router.replace({ name: 'profile', query: { linked: '1' } })
      return
    }
    await router.replace({ name: 'home-redirect' })
  } catch (e) {
    error.value = formatSupabaseError(e)
    window.setTimeout(() => router.replace({ name: 'login' }), 4000)
  }
})
</script>

<template>
  <div class="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-6 text-center">
    <div
      class="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-container text-on-primary shadow-lg"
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
  </div>
</template>
