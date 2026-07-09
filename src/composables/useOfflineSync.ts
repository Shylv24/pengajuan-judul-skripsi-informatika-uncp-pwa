import { onMounted, onUnmounted } from 'vue'
import { useSyncStore } from '@/stores/sync'

// Progressive enhancement (PLANNING.md ADR-002):
//  - Register Background Sync when SyncManager is available (Chrome/Android).
//  - Always fall back to online / visibilitychange replay (required on iOS).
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

  async function registerBackgroundSync() {
    if (!('serviceWorker' in navigator) || !('SyncManager' in window)) return
    try {
      const reg = await navigator.serviceWorker.ready
      // @ts-expect-error - sync is not in the base ServiceWorkerRegistration type
      await reg.sync?.register('sync-proposals')
    } catch {
      // Ignore — the online/visibility fallback still covers this case.
    }
  }

  onMounted(async () => {
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    document.addEventListener('visibilitychange', handleVisibility)
    await sync.refreshPending()
    if (navigator.onLine) await sync.flush()
    await registerBackgroundSync()
  })

  onUnmounted(() => {
    window.removeEventListener('online', handleOnline)
    window.removeEventListener('offline', handleOffline)
    document.removeEventListener('visibilitychange', handleVisibility)
  })

  return { sync }
}
