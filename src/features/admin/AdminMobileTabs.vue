<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import NavSlidingHighlight from '@/components/NavSlidingHighlight.vue'
import { ADMIN_NAV_ITEMS } from './adminNav'
import { useAdminNavStore } from '@/stores/adminNav'

defineProps<{
  pendingCount: number
}>()

const adminNav = useAdminNavStore()
const { tab } = storeToRefs(adminNav)

const activeIndex = computed(() => ADMIN_NAV_ITEMS.findIndex((item) => item.id === tab.value) + 1)
</script>

<template>
  <div class="space-y-2 lg:hidden">
    <div class="flex items-center justify-between px-0.5">
      <p class="text-label-sm font-medium text-on-surface-variant">
        Menu pengaturan
      </p>
      <p class="text-caption text-on-surface-variant">
        {{ activeIndex }} dari {{ ADMIN_NAV_ITEMS.length }}
      </p>
    </div>

    <NavSlidingHighlight
      :active-key="tab"
      variant="secondary"
      rounded="lg"
      class="scrollbar-hide flex gap-1.5 overflow-x-auto rounded-xl border border-outline-variant bg-surface-container-low p-1.5 snap-x snap-mandatory"
      aria-label="Tab pengaturan admin"
    >
      <button
        v-for="item in ADMIN_NAV_ITEMS"
        :key="item.id"
        type="button"
        :data-nav-key="item.id"
        class="relative z-10 flex min-w-[5.5rem] shrink-0 snap-start flex-col items-center gap-1 rounded-lg px-2 py-2 text-center transition-colors duration-150 active:scale-95"
        :class="
          tab === item.id
            ? 'font-bold text-on-secondary'
            : 'text-on-surface-variant hover:text-on-surface'
        "
        @click="adminNav.setTab(item.id)"
      >
        <span class="relative">
          <component
            :is="item.icon"
            class="h-4 w-4"
            :stroke-width="2"
          />
          <span
            v-if="item.id === 'verification' && pendingCount > 0"
            class="absolute -right-2 -top-1.5 z-20 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] font-bold text-on-error"
          >
            {{ pendingCount > 9 ? '9+' : pendingCount }}
          </span>
        </span>
        <span class="text-[11px] leading-tight">{{ item.label }}</span>
      </button>
    </NavSlidingHighlight>
  </div>
</template>
