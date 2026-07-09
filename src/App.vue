<script setup lang="ts">
import { onMounted, watch } from 'vue'
import { useOfflineSync } from '@/composables/useOfflineSync'
import { usePwaInstallPrompt } from '@/composables/usePwaInstallPrompt'
import { useAuthStore } from '@/stores/auth'
import { usePwaStore } from '@/stores/pwa'
import { useNotificationStore } from '@/stores/notifications'
import OfflineBar from '@/components/OfflineBar.vue'
import PwaPrompt from '@/components/PwaPrompt.vue'

useOfflineSync()
usePwaInstallPrompt()

const auth = useAuthStore()
const pwa = usePwaStore()
const notifications = useNotificationStore()

onMounted(() => pwa.setup())

// Keep the in-app notification center (and bottom-nav badge) in sync with the
// signed-in user across login/logout and role changes.
watch(
  () => [auth.role, auth.userId] as const,
  ([role, userId]) => {
    void notifications.refresh(role, userId)
  },
  { immediate: true },
)
</script>

<template>
  <div class="min-h-dvh overflow-x-hidden bg-background text-on-surface">
    <RouterView v-slot="{ Component, route }">
      <Transition
        v-if="!route.matched.some((r) => r.meta.tabShell)"
        name="route-fade"
        mode="out-in"
      >
        <component :is="Component" :key="route.path" />
      </Transition>
      <component v-else :is="Component" />
    </RouterView>
    <OfflineBar />
    <PwaPrompt />
  </div>
</template>
