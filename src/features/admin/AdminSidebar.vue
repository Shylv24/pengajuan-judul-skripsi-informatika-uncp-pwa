<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import { LayoutGrid } from 'lucide-vue-next'
import NavSlidingHighlight from '@/components/NavSlidingHighlight.vue'
import SidebarAccountNav from '@/components/SidebarAccountNav.vue'
import { ADMIN_NAV_GROUPS, getAdminTabItem, type AdminTab } from './adminNav'
import { useAdminNavStore } from '@/stores/adminNav'

const route = useRoute()
const router = useRouter()
const adminNav = useAdminNavStore()
const { tab, pendingCount } = storeToRefs(adminNav)

/** Tab buttons must leave /notifikasi|/profil — setTab alone stays on the account route. */
function selectTab(id: AdminTab) {
  adminNav.setTab(id)
  if (route.name !== 'admin-dashboard') {
    void router.push({ name: 'admin-dashboard', query: { tab: id } })
  }
}
</script>

<template>
  <aside
    class="desktop-sidebar group/sidebar nav-chrome-stable"
    aria-label="Navigasi admin"
  >
    <RouterLink
      :to="{ name: 'admin-dashboard', query: { tab: 'overview' } }"
      class="desktop-sidebar__brand"
      title="Ringkasan"
      @click="adminNav.setTab('overview')"
    >
      <span class="desktop-sidebar__brand-icon">
        <LayoutGrid
          class="h-5 w-5"
          :stroke-width="1.75"
        />
      </span>
      <div class="desktop-sidebar__label-block">
        <p class="truncate whitespace-nowrap text-body-sm font-semibold text-primary">
          Panel Admin
        </p>
        <p class="truncate whitespace-nowrap text-caption text-on-surface-variant">
          Pengajuan judul skripsi
        </p>
      </div>
    </RouterLink>

    <NavSlidingHighlight
      :active-key="route.name === 'admin-dashboard' ? tab : ''"
      class="desktop-sidebar__nav"
    >
      <div
        v-for="group in ADMIN_NAV_GROUPS"
        :key="group.label"
        class="space-y-0.5 border-b border-outline-variant/55 pb-2 last:border-0"
      >
        <p class="desktop-sidebar__item-label px-3 py-1 text-caption font-semibold text-on-surface-variant">
          {{ group.label }}
        </p>
        <button
          v-for="item in group.ids.map(getAdminTabItem)"
          :key="item.id"
          type="button"
          :data-nav-key="item.id"
          :title="item.label"
          :aria-current="tab === item.id && route.name === 'admin-dashboard' ? 'page' : undefined"
          class="desktop-sidebar__item"
          :class="
            tab === item.id && route.name === 'admin-dashboard'
              ? 'font-semibold text-on-secondary-container'
              : 'text-on-surface-variant hover:text-on-surface'
          "
          @click="selectTab(item.id)"
        >
          <span class="relative shrink-0">
            <component
              :is="item.icon"
              class="h-5 w-5"
              :stroke-width="tab === item.id && route.name === 'admin-dashboard' ? 2.25 : 1.75"
            />
            <span
              v-if="item.id === 'verification' && pendingCount > 0"
              class="absolute -right-1.5 -top-1.5 z-20 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] font-bold text-on-error"
            >
              {{ pendingCount > 9 ? '9+' : pendingCount }}
            </span>
          </span>
          <span class="desktop-sidebar__item-label">{{ item.label }}</span>
        </button>
      </div>
    </NavSlidingHighlight>

    <div class="desktop-sidebar__footer">
      <SidebarAccountNav />
    </div>
  </aside>
</template>
