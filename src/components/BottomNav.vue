<script setup lang="ts">
import { computed, type FunctionalComponent } from 'vue'
import { useRoute } from 'vue-router'
import { Home, Bell, User, LayoutGrid } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { useNotificationStore } from '@/stores/notifications'
import { useStudentNavStore } from '@/stores/studentNav'
import { useMobileKeyboard } from '@/composables/useMobileKeyboard'
import NavSubmitFab from '@/components/NavSubmitFab.vue'
import NavSlidingHighlight from '@/components/NavSlidingHighlight.vue'
import {
  resolveStudentNavKey,
  STUDENT_NAV_ITEMS,
  type StudentNavItem,
} from '@/features/proposals/studentNav'
import type { UserRole } from '@/lib/supabase/types'

const props = defineProps<{ role: UserRole }>()

const route = useRoute()
const notifications = useNotificationStore()
const studentNav = useStudentNavStore()
const { unreadCount } = storeToRefs(notifications)
const { fab, feedback } = storeToRefs(studentNav)
const { keyboardOpen } = useMobileKeyboard()

interface StaffNavItem {
  label: string
  routeName: string
  icon: FunctionalComponent
  match: string[]
  badge?: boolean
}

const isStudent = computed(() => props.role === 'student')
const leftItems = computed(() => STUDENT_NAV_ITEMS.slice(0, 2))
const rightItems = computed(() => STUDENT_NAV_ITEMS.slice(2))
const showStudentFab = computed(() => isStudent.value && fab.value.visible)

const staffItems = computed<StaffNavItem[]>(() => {
  const notif: StaffNavItem = {
    label: 'Notifikasi',
    routeName: 'notifications',
    icon: Bell,
    match: ['notifications'],
    badge: true,
  }
  const profil: StaffNavItem = {
    label: 'Profil',
    routeName: 'profile',
    icon: User,
    match: ['profile'],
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

const activeKey = computed(() => {
  if (isStudent.value) return resolveStudentNavKey(route.name as string)
  const active = staffItems.value.find((item) => item.match.includes(route.name as string))
  return active?.routeName ?? ''
})

function isActive(item: StudentNavItem | StaffNavItem): boolean {
  return item.routeName === activeKey.value
}

function onFabClick() {
  studentNav.triggerFab()
}
</script>

<template>
  <nav
    class="nav-chrome-stable fixed inset-x-0 bottom-0 z-40 border-t border-secondary/40 bg-surface/95 backdrop-blur-md transition-transform duration-200 motion-reduce:transition-none lg:hidden"
    :class="[
      isStudent ? 'h-[4.75rem] pb-safe' : 'h-14 pb-safe',
      keyboardOpen ? 'max-lg:translate-y-full max-lg:opacity-0 max-lg:pointer-events-none' : '',
    ]"
    aria-label="Navigasi utama"
    :aria-hidden="keyboardOpen ? true : undefined"
  >
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0 translate-y-2"
      enter-to-class="opacity-100 translate-y-0"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100 translate-y-0"
      leave-to-class="opacity-0 translate-y-2"
    >
      <p
        v-if="feedback"
        class="absolute inset-x-4 -top-11 z-50 rounded-xl border border-secondary/30 bg-surface-container-lowest px-3 py-2 text-center text-caption text-on-surface"
        role="status"
      >
        {{ feedback }}
      </p>
    </Transition>

    <!-- Student: grid 5 kolom — indikator meluncur di sel penuh (ikon + label) -->
    <NavSlidingHighlight
      v-if="isStudent"
      :active-key="activeKey"
      variant="secondary"
      rounded="2xl"
      class="mx-auto grid h-full w-full max-w-lg grid-cols-5 items-end px-1"
    >
      <RouterLink
        v-for="item in leftItems"
        :key="item.routeName"
        :data-nav-key="item.routeName"
        :to="{ name: item.routeName }"
        class="relative z-10 col-span-1 flex flex-col items-center justify-end gap-0.5 rounded-2xl px-1 py-1.5 transition-colors duration-150 active:scale-95"
        :class="
          isActive(item)
            ? 'font-bold text-on-secondary'
            : 'text-on-surface-variant hover:text-on-surface'
        "
      >
        <component
          :is="item.icon"
          class="h-6 w-6"
          :stroke-width="isActive(item) ? 2.25 : 1.75"
        />
        <span class="text-label-sm leading-none">
          {{ item.label }}
        </span>
      </RouterLink>

      <div class="relative z-20 col-span-1 flex items-end justify-center">
        <NavSubmitFab
          v-if="showStudentFab"
          compact
          :disabled="fab.disabled"
          @click="onFabClick"
        />
        <div
          v-else
          class="h-14 w-14"
          aria-hidden="true"
        />
      </div>

      <RouterLink
        v-for="item in rightItems"
        :key="item.routeName"
        :data-nav-key="item.routeName"
        :to="{ name: item.routeName }"
        class="relative z-10 col-span-1 flex flex-col items-center justify-end gap-0.5 rounded-2xl px-1 py-1.5 transition-colors duration-150 active:scale-95"
        :class="
          isActive(item)
            ? 'font-bold text-on-secondary'
            : 'text-on-surface-variant hover:text-on-surface'
        "
      >
        <span class="relative">
          <component
            :is="item.icon"
            class="h-6 w-6"
            :stroke-width="isActive(item) ? 2.25 : 1.75"
          />
          <span
            v-if="item.badge && unreadCount > 0"
            class="absolute -right-2 -top-1.5 z-30 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] font-bold text-on-error"
          >
            {{ unreadCount > 9 ? '9+' : unreadCount }}
          </span>
        </span>
        <span class="text-label-sm leading-none">
          {{ item.label }}
        </span>
      </RouterLink>
    </NavSlidingHighlight>

    <!-- Staff: compact bottom nav with sliding highlight -->
    <NavSlidingHighlight
      v-else
      :active-key="activeKey"
      variant="secondary"
      rounded="2xl"
      class="mx-auto flex h-full w-full max-w-md items-end justify-around px-2"
    >
      <RouterLink
        v-for="item in staffItems"
        :key="item.routeName"
        :data-nav-key="item.routeName"
        :to="{ name: item.routeName }"
        class="relative z-10 flex flex-1 flex-col items-center justify-end gap-0.5 rounded-2xl px-2 py-1.5 transition-colors duration-150 active:scale-95"
        :class="
          isActive(item)
            ? 'font-bold text-on-secondary'
            : 'text-on-surface-variant hover:text-on-surface'
        "
      >
        <span class="relative">
          <component
            :is="item.icon"
            class="h-5 w-5"
            :stroke-width="isActive(item) ? 2.25 : 1.75"
          />
          <span
            v-if="item.badge && unreadCount > 0"
            class="absolute -right-1.5 -top-1 z-30 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] font-bold text-on-error"
          >
            {{ unreadCount > 9 ? '9+' : unreadCount }}
          </span>
        </span>
        <span class="text-label-sm leading-none">
          {{ item.label }}
        </span>
      </RouterLink>
    </NavSlidingHighlight>
  </nav>
</template>
