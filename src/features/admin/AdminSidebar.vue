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
    class="nav-chrome-stable sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-secondary/25 bg-surface lg:flex"
    aria-label="Navigasi admin"
  >
    <div class="flex items-center gap-3 border-b border-secondary/20 px-5 py-5">
      <span
        class="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-container text-on-primary"
      >
        <LayoutGrid class="h-5 w-5" :stroke-width="1.75" />
      </span>
      <div class="min-w-0">
        <p class="truncate text-body-sm font-semibold text-primary">Panel Admin</p>
        <p class="truncate text-caption text-on-surface-variant">Pengajuan judul skripsi</p>
      </div>
    </div>

    <NavSlidingHighlight :active-key="tab" class="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-3">
      <button
        v-for="item in ADMIN_NAV_ITEMS"
        :key="item.id"
        type="button"
        :data-nav-key="item.id"
        class="relative z-10 flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-body-sm transition-colors duration-150"
        :class="
          tab === item.id
            ? 'font-semibold text-on-secondary-container'
            : 'text-on-surface-variant hover:text-on-surface'
        "
        @click="adminNav.setTab(item.id)"
      >
        <component
          :is="item.icon"
          class="h-5 w-5 shrink-0"
          :stroke-width="tab === item.id ? 2.25 : 1.75"
        />
        {{ item.label }}
        <span
          v-if="item.id === 'verification' && pendingCount > 0"
          class="relative z-20 ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-error px-1 text-[10px] font-bold text-on-error"
        >
          {{ pendingCount > 9 ? '9+' : pendingCount }}
        </span>
      </button>
    </NavSlidingHighlight>
  </aside>
</template>
