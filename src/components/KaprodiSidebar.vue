<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { ClipboardCheck, GraduationCap } from 'lucide-vue-next'
import NavSlidingHighlight from '@/components/NavSlidingHighlight.vue'
import SidebarAccountNav from '@/components/SidebarAccountNav.vue'

const route = useRoute()

const activeKey = computed(() => {
  const name = route.name as string
  if (name === 'kaprodi-dashboard' || name === 'kaprodi-review') return 'kaprodi-dashboard'
  return ''
})
</script>

<template>
  <aside
    class="desktop-sidebar group/sidebar nav-chrome-stable"
    aria-label="Navigasi Kaprodi"
  >
    <RouterLink
      :to="{ name: 'kaprodi-dashboard' }"
      class="desktop-sidebar__brand"
      title="Antrian"
    >
      <span class="desktop-sidebar__brand-icon">
        <GraduationCap
          class="h-5 w-5"
          :stroke-width="1.75"
        />
      </span>
      <div class="desktop-sidebar__label-block">
        <p class="truncate whitespace-nowrap text-body-sm font-semibold text-primary">
          Panel Kaprodi
        </p>
        <p class="truncate whitespace-nowrap text-caption text-on-surface-variant">
          Peninjauan judul skripsi
        </p>
      </div>
    </RouterLink>

    <NavSlidingHighlight
      :active-key="activeKey"
      variant="secondary"
      class="desktop-sidebar__nav"
    >
      <RouterLink
        data-nav-key="kaprodi-dashboard"
        :to="{ name: 'kaprodi-dashboard' }"
        title="Antrian"
        class="desktop-sidebar__item"
        :class="
          activeKey === 'kaprodi-dashboard'
            ? 'font-semibold text-on-secondary'
            : 'text-on-surface-variant hover:text-on-surface'
        "
      >
        <ClipboardCheck
          class="h-5 w-5 shrink-0"
          :stroke-width="activeKey === 'kaprodi-dashboard' ? 2.25 : 1.75"
        />
        <span class="desktop-sidebar__item-label">Antrian</span>
      </RouterLink>
    </NavSlidingHighlight>

    <div class="desktop-sidebar__footer">
      <SidebarAccountNav />
    </div>
  </aside>
</template>
