<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { GraduationCap, PlusCircle } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { useNotificationStore } from '@/stores/notifications'
import { useStudentNavStore } from '@/stores/studentNav'
import AppButton from '@/components/AppButton.vue'
import NavSlidingHighlight from '@/components/NavSlidingHighlight.vue'
import { resolveStudentNavKey, STUDENT_NAV_ITEMS } from '@/features/proposals/studentNav'

const route = useRoute()
const notifications = useNotificationStore()
const studentNav = useStudentNavStore()
const { unreadCount } = storeToRefs(notifications)
const { fab } = storeToRefs(studentNav)

const showFab = computed(() => fab.value.visible)

const activeKey = computed(() => resolveStudentNavKey(route.name as string))

function isActive(routeName: string): boolean {
  return routeName === activeKey.value
}

function onFabClick() {
  studentNav.triggerFab()
}
</script>

<template>
  <aside
    class="nav-chrome-stable sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-secondary/25 bg-surface lg:flex"
    aria-label="Navigasi mahasiswa"
  >
    <div class="flex items-center gap-3 border-b border-secondary/20 px-5 py-5">
      <span
        class="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-container text-on-primary"
      >
        <GraduationCap class="h-5 w-5" :stroke-width="1.75" />
      </span>
      <div class="min-w-0">
        <p class="truncate text-body-sm font-semibold text-primary">UNCP Skripsi</p>
        <p class="truncate text-caption text-on-surface-variant">Portal Mahasiswa</p>
      </div>
    </div>

    <NavSlidingHighlight
      :active-key="activeKey"
      variant="secondary"
      class="flex min-h-0 flex-1 flex-col gap-1 p-3"
    >
      <RouterLink
        v-for="item in STUDENT_NAV_ITEMS"
        :key="item.routeName"
        :data-nav-key="item.routeName"
        :to="{ name: item.routeName }"
        class="relative z-10 flex items-center gap-3 rounded-xl px-3 py-2.5 text-body-sm transition-colors duration-150"
        :class="
          isActive(item.routeName)
            ? 'font-semibold text-on-secondary'
            : 'text-on-surface-variant hover:text-on-surface'
        "
      >
        <span class="relative shrink-0">
          <component
            :is="item.icon"
            class="h-5 w-5"
            :stroke-width="isActive(item.routeName) ? 2.25 : 1.75"
          />
          <span
            v-if="item.badge && unreadCount > 0"
            class="absolute -right-1 -top-1 z-30 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] font-bold text-on-error"
          >
            {{ unreadCount > 9 ? '9+' : unreadCount }}
          </span>
        </span>
        <span class="min-w-0 truncate">{{ item.label }}</span>
      </RouterLink>
    </NavSlidingHighlight>

    <div v-if="showFab" class="border-t border-secondary/20 p-4">
      <p v-if="fab.disabled && fab.hint" class="mb-2 text-caption text-on-surface-variant">
        {{ fab.hint }}
      </p>
      <AppButton
        size="lg"
        block
        :variant="fab.disabled ? 'ghost' : 'primary'"
        @click="onFabClick"
      >
        <PlusCircle class="h-5 w-5" :stroke-width="2" />
        Ajukan Judul Baru
      </AppButton>
    </div>
  </aside>
</template>
