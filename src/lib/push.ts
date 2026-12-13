import { detectPushEnvironment } from '@/lib/pushEnv'
import { removePushSubscription, savePushSubscription } from '@/lib/supabase/pushSubscriptions'
import { fetchPushServerConfig } from '@/lib/supabase/pushDiag'
import { ensureServiceWorkerRegistration } from '@/lib/swRegister'
import {
  decodeVapidPublicKey,
  formatPushSubscribeError,
  normalizeVapidPublicKey,
  vapidFingerprint,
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

/** Compare Vercel-bundled public key with Supabase secrets before subscribing (non-blocking). */
export async function assertPushConfigAligned(clientPublicKey: string): Promise<void> {
  const clientFp = await vapidFingerprint(clientPublicKey)
  let server: Awaited<ReturnType<typeof fetchPushServerConfig>>
  try {
    server = await fetchPushServerConfig()
  } catch (err) {
    console.warn('Push diag Edge Function unreachable, skipping server key alignment check:', err)
    return
  }

  if (!server.ok) {
    console.warn(`Server push config warning (${server.reason ?? 'unknown'}). Proceeding with client VAPID key.`)
    return
  }

  if (server.fingerprint && server.fingerprint !== clientFp) {
    console.warn(
      `VAPID key mismatch between client (${clientFp}) and Supabase server (${server.fingerprint}). ` +
        `Generate keypair with 'bun run setup:push', update Vercel and Supabase secrets if push notifications fail to deliver.`,
    )
  }
}

async function getRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!isPushSupported()) return null
  try {
    return await ensureServiceWorkerRegistration()
  } catch {
    return null
  }
}

/** Fingerprint of the VAPID public key baked into this build (for diagnostics). */
export async function getBundledVapidFingerprint(): Promise<string | null> {
  if (!VAPID_PUBLIC_KEY) return null
  return vapidFingerprint(VAPID_PUBLIC_KEY)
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
  configAligned: boolean,
): Promise<PushSubscription> {
  const env = configAligned ? await detectPushEnvironment() : null

  const formatErr = (e: unknown) =>
    formatPushSubscribeError(e, {
      configAligned,
      browserHints: env?.hints,
    })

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
        throw formatErr(retryErr)
      }
    }
    throw formatErr(err)
  }
}

/**
 * Request permission, create a push subscription, and persist it. Throws a
 * user-facing (Bahasa Indonesia) error on any blocking condition.
 */
export async function enablePush(
  userId: string,
  opts?: { checkServerConfig?: boolean },
): Promise<void> {
  if (!isPushConfigured) throw new Error('Notifikasi belum dikonfigurasi oleh admin.')
  if (!isPushSupported()) throw new Error('Perangkat ini tidak mendukung notifikasi push.')

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error('Izin notifikasi ditolak.')

  const keyBytes = decodeVapidPublicKey(VAPID_PUBLIC_KEY)
  if (opts?.checkServerConfig) {
    await assertPushConfigAligned(VAPID_PUBLIC_KEY)
  }
  const reg = await ensureServiceWorkerRegistration()

  let sub = await reg.pushManager.getSubscription()
  if (!sub) {
    sub = await subscribeWithVapid(reg, keyBytes, true)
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

const AUTO_PUSH_SESSION_KEY = 'uncp-push-auto-prompt'

/**
 * After login: request notification permission once (per browser session / user)
 * and subscribe when granted. Denied → no throw; user can enable later from Profil.
 * VAPID alignment check still runs inside enablePush (not shown in UI).
 */
export async function ensurePushAfterLogin(userId: string): Promise<'enabled' | 'skipped' | 'denied' | 'failed'> {
  if (!userId || !isPushConfigured || !isPushSupported()) return 'skipped'

  try {
    const reg = await getRegistration()
    const existing = reg ? await reg.pushManager.getSubscription() : null
    if (existing) {
      // Re-bind active browser endpoint to the signed-in user on shared devices.
      const json = existing.toJSON()
      await savePushSubscription({
        userId,
        endpoint: existing.endpoint,
        p256dh: json.keys?.p256dh ?? '',
        authKey: json.keys?.auth ?? '',
      })
      return 'enabled'
    }
  } catch {
    // Continue — may still be able to subscribe.
  }

  if ((Notification.permission as NotificationPermission) === 'denied') return 'denied'

  const sessionKey = `${AUTO_PUSH_SESSION_KEY}:${userId}`
  try {
    if (sessionStorage.getItem(sessionKey) === '1' && Notification.permission === 'default') {
      return 'skipped'
    }
    sessionStorage.setItem(sessionKey, '1')
  } catch {
    // Private mode — still attempt once.
  }

  try {
    await enablePush(userId)
    return 'enabled'
  } catch {
    return (Notification.permission as NotificationPermission) === 'denied' ? 'denied' : 'failed'
  }
}
