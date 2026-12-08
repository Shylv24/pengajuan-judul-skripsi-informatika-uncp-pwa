<script setup lang="ts">
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { nextTick } from 'vue'
import AppButton from '@/components/AppButton.vue'
import { ADMIN_QUEUE_PAGE_SIZE } from './adminQueue'

const props = defineProps<{
  page: number
  total: number
  focusTarget: HTMLElement | null
}>()

const emit = defineEmits<{ 'update:page': [page: number] }>()

async function goTo(page: number) {
  emit('update:page', page)
  await nextTick()
  props.focusTarget?.focus({ preventScroll: true })
  props.focusTarget?.scrollIntoView?.({ block: 'start' })
}
</script>

<template>
  <nav
    aria-label="Halaman antrean"
    class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-outline-variant/60 px-4 py-3"
  >
    <p
      class="text-body-sm tabular-nums text-on-surface-variant"
      aria-live="polite"
    >
      {{ (page - 1) * ADMIN_QUEUE_PAGE_SIZE + 1 }}–{{ Math.min(total, page * ADMIN_QUEUE_PAGE_SIZE) }} dari {{ total }}
    </p>
    <div
      v-if="total > ADMIN_QUEUE_PAGE_SIZE"
      class="flex items-center gap-2"
    >
      <AppButton
        variant="tonal"
        size="sm"
        aria-label="Halaman sebelumnya"
        :disabled="page === 1"
        @click="goTo(page - 1)"
      >
        <ChevronLeft
          class="h-4 w-4"
          aria-hidden="true"
        />
        <span class="hidden sm:inline">Sebelumnya</span>
      </AppButton>
      <AppButton
        variant="tonal"
        size="sm"
        aria-label="Halaman berikutnya"
        :disabled="page * ADMIN_QUEUE_PAGE_SIZE >= total"
        @click="goTo(page + 1)"
      >
        <span class="hidden sm:inline">Berikutnya</span>
        <ChevronRight
          class="h-4 w-4"
          aria-hidden="true"
        />
      </AppButton>
    </div>
  </nav>
</template>
