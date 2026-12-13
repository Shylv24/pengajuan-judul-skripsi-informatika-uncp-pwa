<script setup lang="ts">
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { GraduationCap } from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()

onMounted(async () => {
  if (!auth.profile) await auth.loadProfile()
  if (auth.needsProfileOnboarding) {
    router.replace({ name: 'complete-google-profile' })
    return
  }
  switch (auth.role) {
    case 'admin':
      router.replace({ name: 'admin-dashboard' })
      break
    case 'kaprodi':
      router.replace({ name: 'kaprodi-dashboard' })
      break
    case 'student':
      router.replace({ name: 'student-dashboard' })
      break
    default:
      router.replace({ name: 'login' })
  }
})
</script>

<template>
  <div class="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background">
    <div class="relative">
      <span
        class="absolute inset-0 animate-ring rounded-2xl border-2 border-primary-container/40"
        aria-hidden="true"
      />
      <div
        class="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-container text-on-primary shadow-lg dark:text-on-primary-container"
      >
        <GraduationCap
          class="h-7 w-7"
          :stroke-width="1.75"
        />
      </div>
    </div>
    <div
      class="h-6 w-6 animate-spin rounded-full border-2 border-secondary border-t-transparent"
      aria-label="Memuat"
    />
  </div>
</template>
