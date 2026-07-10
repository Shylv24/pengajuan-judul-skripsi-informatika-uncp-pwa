import { removePushSubscription, savePushSubscription } from '@/lib/supabase/pushSubscriptions'

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY?.trim() ?? ''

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

/** Convert a base64url VAPID key to the Uint8Array the Push API expects. */
export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const buffer = new ArrayBuffer(raw.length)
  const output = new Uint8Array(buffer)
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i)
  return output
}

async function getRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!isPushSupported()) return null
  const existing = await navigator.serviceWorker.getRegistration()
  if (existing) return existing
  return navigator.serviceWorker.ready
}

/** Whether this device currently holds an active push subscription. */
export async function isPushEnabled(): Promise<boolean> {
  const reg = await getRegistration()
  if (!reg) return false
  return Boolean(await reg.pushManager.getSubscription())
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

  const reg = await getRegistration()
  if (!reg) throw new Error('Service worker belum siap. Coba lagi setelah aplikasi dimuat penuh.')

  let sub = await reg.pushManager.getSubscription()
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    })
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
