<script setup lang="ts">
import { onMounted, watch } from 'vue'
import { useOfflineSync } from '@/composables/useOfflineSync'
import { usePwaInstallPrompt } from '@/composables/usePwaInstallPrompt'
import { initMobileKeyboard, useKeyboardRootClass } from '@/composables/useMobileKeyboard'
import { useAuthStore } from '@/stores/auth'
import { usePwaStore } from '@/stores/pwa'
import { useThemeStore } from '@/stores/theme'
import { useNotificationStore } from '@/stores/notifications'
import { isSupabaseConfigured } from '@/lib/supabase/client'
import { ensurePushAfterLogin } from '@/lib/push'
import OfflineBar from '@/components/OfflineBar.vue'
import PwaPrompt from '@/components/PwaPrompt.vue'

useOfflineSync()
usePwaInstallPrompt()
useKeyboardRootClass()

const auth = useAuthStore()
const pwa = usePwaStore()
const theme = useThemeStore()
const notifications = useNotificationStore()

onMounted(() => {
  initMobileKeyboard()
  pwa.setup()
  theme.init()
})

// Keep the in-app notification center (and bottom-nav badge) in sync with the
// signed-in user across login/logout and role changes.
watch(
  () => [auth.role, auth.userId] as const,
  ([role, userId]) => {
    void notifications.refresh(role, userId)
  },
  { immediate: true },
)

// Ask for Web Push once after login; Profil toggle reflects subscription state.
watch(
  () => [auth.userId, auth.loading] as const,
  ([userId, loading]) => {
    if (!userId || loading) return
    // Defer so login navigation + SW registration settle first.
    window.setTimeout(() => {
      void ensurePushAfterLogin(userId)
    }, 1200)
  },
  { immediate: true },
)
</script>

<template>
  <div class="min-h-dvh overflow-x-clip bg-background text-on-surface">
    <div
      v-if="!isSupabaseConfigured"
      class="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center"
      role="alert"
    >
      <p class="text-headline-md text-error">
        Konfigurasi server belum lengkap
      </p>
      <p class="text-body-sm text-on-surface-variant">
        Variabel <code class="text-label-sm">VITE_SUPABASE_URL</code> dan
        <code class="text-label-sm">VITE_SUPABASE_ANON_KEY</code> belum tersedia saat build.
        Tambahkan di Vercel → Settings → Environment Variables, lalu <strong>Redeploy</strong>.
      </p>
    </div>
    <template v-else>
      <RouterView v-slot="{ Component, route }">
        <Transition
          v-if="!route.matched.some((r) => r.meta.tabShell)"
          name="route-fade"
          mode="out-in"
        >
          <component
            :is="Component"
            :key="route.path"
          />
        </Transition>
        <component
          :is="Component"
          v-else
        />
      </RouterView>
      <OfflineBar />
      <PwaPrompt />
    </template>
  </div>
</template>
