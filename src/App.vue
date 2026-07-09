<script setup lang="ts">
import { onMounted, watch } from 'vue'
import { useOfflineSync } from '@/composables/useOfflineSync'
import { useAuthStore } from '@/stores/auth'
import { usePwaStore } from '@/stores/pwa'
import { useNotificationStore } from '@/stores/notifications'
import OfflineBar from '@/components/OfflineBar.vue'
import PwaPrompt from '@/components/PwaPrompt.vue'

useOfflineSync()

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
  <div class="min-h-dvh bg-background text-on-surface">
    <RouterView v-slot="{ Component }">
      <Transition name="route-fade" mode="out-in">
        <component :is="Component" />
      </Transition>
    </RouterView>
    <OfflineBar />
    <PwaPrompt />
  </div>
</template>
