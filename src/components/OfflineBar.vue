<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { WifiOff, RefreshCw, CloudUpload } from 'lucide-vue-next'
import { useSyncStore } from '@/stores/sync'

const sync = useSyncStore()
const route = useRoute()
const show = computed(() => route.name !== 'proposal-form' && (!sync.online || sync.pendingCount > 0))
const message = computed(() => {
  if (!sync.online) return 'Mode offline — draf tersimpan di perangkat'
  if (sync.syncing) return 'Menyinkronkan draf…'
  if (sync.pendingCount > 0) return `${sync.pendingCount} draf menunggu sinkronisasi`
  return ''
})
const tone = computed(() =>
  !sync.online
    ? 'bg-tertiary-fixed-dim text-on-tertiary-fixed'
    : 'bg-primary text-on-primary',
)
</script>

<template>
  <Transition
    enter-active-class="transition duration-300 ease-out"
    enter-from-class="translate-y-4 opacity-0"
    enter-to-class="translate-y-0 opacity-100"
    leave-active-class="transition duration-200 ease-in"
    leave-from-class="translate-y-0 opacity-100"
    leave-to-class="translate-y-4 opacity-0"
  >
    <div
      v-if="show"
      class="offline-status-pill fixed left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-label-sm font-medium shadow-lg transition-transform duration-200 motion-reduce:transition-none"
      :class="tone"
      style="bottom: calc(env(safe-area-inset-bottom) + 4.75rem)"
      role="status"
    >
      <WifiOff
        v-if="!sync.online"
        class="h-4 w-4"
        :stroke-width="2"
      />
      <RefreshCw
        v-else-if="sync.syncing"
        class="h-4 w-4 animate-spin"
        :stroke-width="2"
      />
      <CloudUpload
        v-else
        class="h-4 w-4"
        :stroke-width="2"
      />
      {{ message }}
    </div>
  </Transition>
</template>
