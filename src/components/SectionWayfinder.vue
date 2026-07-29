<script setup lang="ts">
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'

defineProps<{
  section: string
  title: string
  index: number
  total: number
  prevLabel?: string | null
  nextLabel?: string | null
}>()

const emit = defineEmits<{ prev: []; next: [] }>()
</script>

<template>
  <nav
    class="flex items-stretch gap-2 rounded-xl border border-secondary/25 bg-surface p-2 shadow-sm"
    :aria-label="`Navigasi ${section}`"
  >
    <button
      type="button"
      class="flex min-h-11 min-w-0 flex-1 items-center gap-1 rounded-lg px-2 py-2 text-left text-label-sm transition-colors enabled:hover:bg-surface-container-low disabled:opacity-35"
      :disabled="!prevLabel"
      @click="emit('prev')"
    >
      <ChevronLeft
        class="h-4 w-4 shrink-0"
        :stroke-width="2"
        aria-hidden="true"
      />
      <span class="min-w-0 truncate">
        <span class="block text-caption text-on-surface-variant">Sebelumnya</span>
        <span class="font-medium text-on-surface">{{ prevLabel ?? '—' }}</span>
      </span>
    </button>

    <div
      class="flex min-w-[5.5rem] flex-col items-center justify-center rounded-lg bg-surface-container-low px-2 py-1.5 text-center"
    >
      <span class="text-caption text-on-surface-variant">{{ section }}</span>
      <span class="text-label-sm font-semibold text-primary">{{ title }}</span>
      <span class="text-caption text-on-surface-variant">{{ index }} / {{ total }}</span>
    </div>

    <button
      type="button"
      class="flex min-h-11 min-w-0 flex-1 items-center justify-end gap-1 rounded-lg px-2 py-2 text-right text-label-sm transition-colors enabled:hover:bg-surface-container-low disabled:opacity-35"
      :disabled="!nextLabel"
      @click="emit('next')"
    >
      <span class="min-w-0 truncate">
        <span class="block text-caption text-on-surface-variant">Selanjutnya</span>
        <span class="font-medium text-on-surface">{{ nextLabel ?? '—' }}</span>
      </span>
      <ChevronRight
        class="h-4 w-4 shrink-0"
        :stroke-width="2"
        aria-hidden="true"
      />
    </button>
  </nav>
</template>
