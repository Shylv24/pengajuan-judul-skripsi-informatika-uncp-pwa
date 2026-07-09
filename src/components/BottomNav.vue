<script setup lang="ts">
import { computed, type FunctionalComponent } from 'vue'
import { useRoute } from 'vue-router'
import { Home, FileText, Bell, User, LayoutGrid } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { useNotificationStore } from '@/stores/notifications'
import type { UserRole } from '@/lib/supabase/types'

const props = defineProps<{ role: UserRole }>()

const route = useRoute()
const notifications = useNotificationStore()
const { unreadCount } = storeToRefs(notifications)

interface NavItem {
  label: string
  routeName: string
  icon: FunctionalComponent
  match: string[]
  badge?: boolean
}

const items = computed<NavItem[]>(() => {
  const notif: NavItem = {
    label: 'Notifikasi',
    routeName: 'notifications',
    icon: Bell,
    match: ['notifications'],
    badge: true,
  }
  const profil: NavItem = {
    label: 'Profil',
    routeName: 'profile',
    icon: User,
    match: ['profile'],
  }
  if (props.role === 'student') {
    return [
      { label: 'Beranda', routeName: 'student-dashboard', icon: Home, match: ['student-dashboard'] },
      {
        label: 'Pengajuan',
        routeName: 'student-proposals',
        icon: FileText,
        match: ['student-proposals', 'proposal-form'],
      },
      notif,
      profil,
    ]
  }
  if (props.role === 'kaprodi') {
    return [
      {
        label: 'Beranda',
        routeName: 'kaprodi-dashboard',
        icon: Home,
        match: ['kaprodi-dashboard', 'kaprodi-review'],
      },
      notif,
      profil,
    ]
  }
  return [
    {
      label: 'Beranda',
      routeName: 'admin-dashboard',
      icon: LayoutGrid,
      match: ['admin-dashboard'],
    },
    notif,
    profil,
  ]
})

function isActive(item: NavItem): boolean {
  return item.match.includes(route.name as string)
}
</script>

<template>
  <nav
    class="fixed inset-x-0 bottom-0 z-50 h-14 border-t border-secondary/40 bg-surface/95 pb-safe backdrop-blur-md"
    aria-label="Navigasi utama"
  >
    <div class="mx-auto flex h-full max-w-3xl items-center justify-around px-2">
      <RouterLink
        v-for="item in items"
        :key="item.routeName"
        :to="{ name: item.routeName }"
        class="relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1 transition-all duration-150 active:scale-95"
        :class="
          isActive(item)
            ? 'bg-secondary-container text-on-secondary-container'
            : 'text-on-surface-variant hover:bg-surface-container-high'
        "
      >
        <span class="relative">
          <component
            :is="item.icon"
            class="h-6 w-6"
            :stroke-width="isActive(item) ? 2.25 : 1.75"
            :fill="isActive(item) ? 'currentColor' : 'none'"
            :fill-opacity="isActive(item) ? 0.15 : 0"
          />
          <span
            v-if="item.badge && unreadCount > 0"
            class="absolute -right-1.5 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] font-bold text-on-error"
          >
            {{ unreadCount > 9 ? '9+' : unreadCount }}
          </span>
        </span>
        <span class="text-label-sm" :class="isActive(item) ? 'font-bold' : ''">
          {{ item.label }}
        </span>
      </RouterLink>
    </div>
  </nav>
</template>
