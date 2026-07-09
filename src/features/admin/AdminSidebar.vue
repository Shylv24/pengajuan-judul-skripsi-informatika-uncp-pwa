<script setup lang="ts">
import NavSlidingHighlight from '@/components/NavSlidingHighlight.vue'
import { ADMIN_NAV_ITEMS, type AdminTab } from './adminNav'

const tab = defineModel<AdminTab>('tab', { required: true })

defineProps<{
  pendingCount: number
}>()

function select(id: AdminTab) {
  tab.value = id
}
</script>

<template>
  <aside
    class="sticky top-0 hidden h-auto max-h-[calc(100dvh-5rem)] w-56 shrink-0 flex-col self-start overflow-y-auto border-r border-secondary/25 bg-surface lg:flex"
    aria-label="Navigasi admin"
  >
    <div class="border-b border-secondary/20 px-5 py-5">
      <p class="text-body-sm font-semibold text-primary">Panel Admin</p>
      <p class="text-caption text-on-surface-variant">Pengajuan judul skripsi</p>
    </div>

    <NavSlidingHighlight :active-key="tab" class="flex flex-1 flex-col gap-1 p-3">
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
        @click="select(item.id)"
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
