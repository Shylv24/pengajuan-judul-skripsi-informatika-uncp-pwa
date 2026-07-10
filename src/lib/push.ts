import { removePushSubscription, savePushSubscription } from '@/lib/supabase/pushSubscriptions'
import { ensureServiceWorkerRegistration } from '@/lib/swRegister'
import {
  decodeVapidPublicKey,
  formatPushSubscribeError,
  normalizeVapidPublicKey,
} from '@/lib/vapid'

const VAPID_PUBLIC_KEY = normalizeVapidPublicKey(import.meta.env.VITE_VAPID_PUBLIC_KEY ?? '')

/** True when a VAPID public key was provided at build time (server push possible). */
export const isPushConfigured = Boolean(VAPID_PUBLIC_KEY)

/** Browser supports the APIs required for Web Push. */
export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

export type PushPermission = NotificationPermission | 'unsupported'

export function pushPermission(): PushPermission {
  if (!isPushSupported()) return 'unsupported'
  return Notification.permission
}

// Re-export for tests and callers that imported from push.ts before vapid.ts existed.
export { normalizeVapidPublicKey, urlBase64ToUint8Array } from '@/lib/vapid'

async function getRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!isPushSupported()) return null
  try {
    return await ensureServiceWorkerRegistration()
  } catch {
    return null
  }
}

/** Whether this device currently holds an active push subscription. */
export async function isPushEnabled(): Promise<boolean> {
  const reg = await getRegistration()
  if (!reg) return false
  return Boolean(await reg.pushManager.getSubscription())
}

async function subscribeWithVapid(
  reg: ServiceWorkerRegistration,
  keyBytes: Uint8Array<ArrayBuffer>,
): Promise<PushSubscription> {
  try {
    return await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes,
    })
  } catch (err) {
    const lower = (err instanceof Error ? err.message : String(err)).toLowerCase()
    if (lower.includes('push service error')) {
      const stale = await reg.pushManager.getSubscription()
      if (stale) await stale.unsubscribe()
      try {
        return await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyBytes,
        })
      } catch (retryErr) {
        throw formatPushSubscribeError(retryErr)
      }
    }
    throw formatPushSubscribeError(err)
  }
}

/**
 * Request permission, create a push subscription, and persist it. Throws a
 * user-facing (Bahasa Indonesia) error on any blocking condition.
 */
export async function enablePush(userId: string): Promise<void> {
  if (!isPushConfigured) throw new Error('Notifikasi belum dikonfigurasi oleh admin.')
  if (!isPushSupported()) throw new Error('Perangkat ini tidak mendukung notifikasi push.')

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error('Izin notifikasi ditolak.')

  const keyBytes = decodeVapidPublicKey(VAPID_PUBLIC_KEY)
  const reg = await ensureServiceWorkerRegistration()

  let sub = await reg.pushManager.getSubscription()
  if (!sub) {
    sub = await subscribeWithVapid(reg, keyBytes)
  }

  const json = sub.toJSON()
  await savePushSubscription({
    userId,
    endpoint: sub.endpoint,
    p256dh: json.keys?.p256dh ?? '',
    authKey: json.keys?.auth ?? '',
  })
}

/** Remove the local subscription and its server record. Best-effort. */
export async function disablePush(): Promise<void> {
  const reg = await getRegistration()
  if (!reg) return
  const sub = await reg.pushManager.getSubscription()
  if (!sub) return
  await removePushSubscription(sub.endpoint).catch(() => {
    // Server row may already be gone; unsubscribing locally is what matters.
  })
  await sub.unsubscribe()
}
