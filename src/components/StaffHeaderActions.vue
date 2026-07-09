<script setup lang="ts">
import { Bell, User } from 'lucide-vue-next'
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute } from 'vue-router'
import { useNotificationStore } from '@/stores/notifications'
import NavSlidingHighlight from '@/components/NavSlidingHighlight.vue'

const route = useRoute()
const notifications = useNotificationStore()
const { unreadCount } = storeToRefs(notifications)

const activeKey = computed(() => {
  if (route.name === 'notifications') return 'notifications'
  if (route.name === 'profile') return 'profile'
  return ''
})

function isActive(name: string): boolean {
  return activeKey.value === name
}
</script>

<template>
  <NavSlidingHighlight :active-key="activeKey" rounded="full" class="flex items-center gap-0.5">
    <RouterLink
      data-nav-key="notifications"
      :to="{ name: 'notifications' }"
      class="relative z-10 flex h-10 w-10 items-center justify-center rounded-full transition-colors duration-150"
      :class="
        isActive('notifications')
          ? 'text-on-secondary-container'
          : 'text-on-surface-variant hover:text-on-surface'
      "
      aria-label="Notifikasi"
    >
      <Bell class="h-5 w-5" :stroke-width="1.75" />
      <span
        v-if="unreadCount > 0"
        class="absolute right-1 top-1 z-20 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] font-bold text-on-error"
      >
        {{ unreadCount > 9 ? '9+' : unreadCount }}
      </span>
    </RouterLink>
    <RouterLink
      data-nav-key="profile"
      :to="{ name: 'profile' }"
      class="relative z-10 flex h-10 w-10 items-center justify-center rounded-full transition-colors duration-150"
      :class="
        isActive('profile')
          ? 'text-on-secondary-container'
          : 'text-on-surface-variant hover:text-on-surface'
      "
      aria-label="Profil"
    >
      <User class="h-5 w-5" :stroke-width="1.75" />
    </RouterLink>
  </NavSlidingHighlight>
</template>
