<script setup lang="ts">
import { MonitorSmartphone, Moon, Sun, type LucideIcon } from 'lucide-vue-next'
import NavSlidingHighlight from '@/components/NavSlidingHighlight.vue'
import { useThemeStore, type ThemePreference } from '@/stores/theme'

defineOptions({ name: 'ThemeModeSelect' })

const theme = useThemeStore()

const options: Array<{ key: ThemePreference; label: string; icon: LucideIcon }> = [
  { key: 'light', label: 'Terang', icon: Sun },
  { key: 'dark', label: 'Gelap', icon: Moon },
  { key: 'system', label: 'Sistem', icon: MonitorSmartphone },
]
</script>

<template>
  <NavSlidingHighlight
    :active-key="theme.preference"
    variant="primary"
    rounded="lg"
    class="rounded-xl border border-outline-variant bg-surface-container-low p-1"
  >
    <div class="relative z-10 flex gap-1">
      <button
        v-for="opt in options"
        :key="opt.key"
        type="button"
        :data-nav-key="opt.key"
        :aria-pressed="theme.preference === opt.key"
        class="flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-label-sm transition-colors duration-150"
        :class="
          theme.preference === opt.key
            ? 'font-semibold text-on-primary'
            : 'text-on-surface-variant hover:text-on-surface'
        "
        @click="theme.setPreference(opt.key)"
      >
        <component
          :is="opt.icon"
          class="h-4 w-4 shrink-0"
          :stroke-width="2"
        />
        <span class="truncate">{{ opt.label }}</span>
      </button>
    </div>
  </NavSlidingHighlight>
</template>
