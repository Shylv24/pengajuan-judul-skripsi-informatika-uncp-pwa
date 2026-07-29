<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { GraduationCap, PlusCircle } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { useNotificationStore } from '@/stores/notifications'
import { useStudentNavStore } from '@/stores/studentNav'
import NavSlidingHighlight from '@/components/NavSlidingHighlight.vue'
import SidebarAccountNav from '@/components/SidebarAccountNav.vue'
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
    class="desktop-sidebar group/sidebar nav-chrome-stable"
    aria-label="Navigasi mahasiswa"
  >
    <RouterLink
      :to="{ name: 'student-dashboard' }"
      class="desktop-sidebar__brand"
      title="Beranda"
    >
      <span class="desktop-sidebar__brand-icon">
        <GraduationCap
          class="h-5 w-5"
          :stroke-width="1.75"
        />
      </span>
      <div class="desktop-sidebar__label-block">
        <p class="truncate whitespace-nowrap text-body-sm font-semibold text-primary">
          UNCP Skripsi
        </p>
        <p class="truncate whitespace-nowrap text-caption text-on-surface-variant">
          Portal Mahasiswa
        </p>
      </div>
    </RouterLink>

    <NavSlidingHighlight
      :active-key="activeKey"
      variant="secondary"
      class="desktop-sidebar__nav"
    >
      <RouterLink
        v-for="item in STUDENT_NAV_ITEMS"
        :key="item.routeName"
        :data-nav-key="item.routeName"
        :to="{ name: item.routeName }"
        :title="item.label"
        class="desktop-sidebar__item"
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
        <span class="desktop-sidebar__item-label">{{ item.label }}</span>
      </RouterLink>
    </NavSlidingHighlight>

    <div class="desktop-sidebar__footer">
      <template v-if="showFab">
        <p
          v-if="fab.disabled && fab.hint"
          class="desktop-sidebar__hint"
        >
          {{ fab.hint }}
        </p>
        <button
          type="button"
          class="desktop-sidebar__cta mb-2"
          :class="
            fab.disabled
              ? 'border border-secondary text-secondary'
              : 'bg-primary text-on-primary shadow-sm'
          "
          :title="fab.disabled ? fab.hint || 'Ajukan Judul Baru' : 'Ajukan Judul Baru'"
          :disabled="fab.disabled"
          @click="onFabClick"
        >
          <PlusCircle
            class="h-5 w-5 shrink-0"
            :stroke-width="2"
          />
          <span class="desktop-sidebar__item-label">Ajukan Judul Baru</span>
        </button>
      </template>
      <!-- Notifikasi/Profil already in main nav; only Keluar moves out of the header. -->
      <SidebarAccountNav :show-links="false" />
    </div>
  </aside>
</template>
