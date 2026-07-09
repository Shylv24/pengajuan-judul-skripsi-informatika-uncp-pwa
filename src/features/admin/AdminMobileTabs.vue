<script setup lang="ts">
import NavSlidingHighlight from '@/components/NavSlidingHighlight.vue'
import { ADMIN_NAV_ITEMS, type AdminTab } from './adminNav'

const tab = defineModel<AdminTab>('tab', { required: true })

defineProps<{
  pendingCount: number
}>()
</script>

<template>
  <NavSlidingHighlight
    :active-key="tab"
    variant="secondary"
    rounded="lg"
    class="grid grid-cols-3 gap-1.5 rounded-xl border border-outline-variant bg-surface-container-low p-1.5 lg:hidden"
    aria-label="Tab pengaturan admin"
  >
    <button
      v-for="item in ADMIN_NAV_ITEMS"
      :key="item.id"
      type="button"
      :data-nav-key="item.id"
      class="relative z-10 flex flex-col items-center gap-1 rounded-lg px-1 py-2 text-center transition-colors duration-150 active:scale-95"
      :class="
        tab === item.id
          ? 'font-bold text-on-secondary'
          : 'text-on-surface-variant hover:text-on-surface'
      "
      @click="tab = item.id"
    >
      <span class="relative">
        <component :is="item.icon" class="h-4 w-4" :stroke-width="2" />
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
</template>
