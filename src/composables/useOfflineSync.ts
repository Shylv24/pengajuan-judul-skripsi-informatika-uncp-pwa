import { onMounted, onUnmounted } from 'vue'
import { useSyncStore } from '@/stores/sync'

// Offline replay (ARCHITECTURE.md §6 ADR-02): online + visibilitychange flush only.
// Background Sync is intentionally not registered — no SW handler exists; iOS requires this path.
export function useOfflineSync() {
  const sync = useSyncStore()

  function handleOnline() {
    sync.setOnline(true)
  }
  function handleOffline() {
    sync.setOnline(false)
  }
  function handleVisibility() {
    if (document.visibilityState === 'visible' && navigator.onLine) {
      void sync.flush()
    }
  }

  onMounted(async () => {
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    document.addEventListener('visibilitychange', handleVisibility)
    await sync.refreshPending()
    if (navigator.onLine) await sync.flush()
  })

  onUnmounted(() => {
    window.removeEventListener('online', handleOnline)
    window.removeEventListener('offline', handleOffline)
    document.removeEventListener('visibilitychange', handleVisibility)
  })

  return { sync }
}
