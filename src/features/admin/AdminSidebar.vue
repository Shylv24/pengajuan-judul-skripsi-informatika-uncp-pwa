<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { LayoutGrid } from 'lucide-vue-next'
import NavSlidingHighlight from '@/components/NavSlidingHighlight.vue'
import { ADMIN_NAV_ITEMS } from './adminNav'
import { useAdminNavStore } from '@/stores/adminNav'

const adminNav = useAdminNavStore()
const { tab, pendingCount } = storeToRefs(adminNav)
</script>

<template>
  <aside
    class="desktop-sidebar group/sidebar nav-chrome-stable"
    aria-label="Navigasi admin"
  >
    <div class="desktop-sidebar__brand">
      <span class="desktop-sidebar__brand-icon">
        <LayoutGrid class="h-5 w-5" :stroke-width="1.75" />
      </span>
      <div class="desktop-sidebar__label-block">
        <p class="truncate whitespace-nowrap text-body-sm font-semibold text-primary">
          Panel Admin
        </p>
        <p class="truncate whitespace-nowrap text-caption text-on-surface-variant">
          Pengajuan judul skripsi
        </p>
      </div>
    </div>

    <NavSlidingHighlight
      :active-key="tab"
      class="desktop-sidebar__nav"
    >
      <button
        v-for="item in ADMIN_NAV_ITEMS"
        :key="item.id"
        type="button"
        :data-nav-key="item.id"
        :title="item.label"
        class="desktop-sidebar__item"
        :class="
          tab === item.id
            ? 'font-semibold text-on-secondary-container'
            : 'text-on-surface-variant hover:text-on-surface'
        "
        @click="adminNav.setTab(item.id)"
      >
        <span class="relative shrink-0">
          <component
            :is="item.icon"
            class="h-5 w-5"
            :stroke-width="tab === item.id ? 2.25 : 1.75"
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
    </NavSlidingHighlight>

    <div class="desktop-sidebar__footer desktop-sidebar__footer--empty" />
  </aside>
</template>
