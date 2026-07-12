/** Strip whitespace and accidental quotes from env-pasted VAPID keys. */
export function normalizeVapidPublicKey(raw: string): string {
  return raw.trim().replace(/^["']|["']$/g, '')
}

/** Short SHA-256 prefix to compare client (Vercel) vs server (Supabase) without exposing the full key. */
export async function vapidFingerprint(rawKey: string): Promise<string> {
  const key = normalizeVapidPublicKey(rawKey)
  const data = new TextEncoder().encode(key)
  const buf = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(buf).slice(0, 8))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

/** Byte length after base64url decode (expect 65 for a valid P-256 public key). */
export function vapidPublicKeyByteLength(rawKey: string): number {
  return urlBase64ToUint8Array(normalizeVapidPublicKey(rawKey)).length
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

/**
 * Decode and validate a VAPID **public** key before pushManager.subscribe.
 * Throws user-facing Bahasa Indonesia errors for common misconfiguration.
 */
export function decodeVapidPublicKey(rawKey: string): Uint8Array<ArrayBuffer> {
  const key = normalizeVapidPublicKey(rawKey)
  if (!key) {
    throw new Error('Kunci VAPID publik kosong. Set VITE_VAPID_PUBLIC_KEY di Vercel lalu Redeploy.')
  }
  if (!/^[A-Za-z0-9_-]+$/.test(key)) {
    throw new Error(
      'Kunci VAPID mengandung karakter tidak valid. Salin ulang tanpa spasi, baris baru, atau tanda kutip.',
    )
  }

  let bytes: Uint8Array<ArrayBuffer>
  try {
    bytes = urlBase64ToUint8Array(key)
  } catch {
    throw new Error('Kunci VAPID tidak bisa didecode. Pastikan ini public key (bukan private key).')
  }

  if (bytes.length !== 65) {
    throw new Error(
      `Kunci VAPID publik tidak valid (panjang ${bytes.length} byte, seharusnya 65). ` +
        'Kemungkinan terpotong saat paste di Vercel. Salin ulang public key lengkap dari `bun run setup:push`, lalu Redeploy.',
    )
  }
  if (bytes[0] !== 0x04) {
    throw new Error(
      'Format kunci VAPID salah. Pastikan VITE_VAPID_PUBLIC_KEY berisi public key, bukan private key.',
    )
  }
  return bytes
}

export interface PushSubscribeErrorOptions {
  /** True when app bundle fingerprint already matched Supabase before subscribe. */
  configAligned?: boolean
  browserHints?: string[]
}

export function formatPushSubscribeError(
  err: unknown,
  options: PushSubscribeErrorOptions = {},
): Error {
  const raw = err instanceof Error ? err.message : String(err)
  const lower = raw.toLowerCase()

  if (lower.includes('push service error')) {
    if (options.configAligned) {
      const hints = options.browserHints?.length
        ? options.browserHints.join(' ')
        : 'Coba Chrome (bukan Brave), matikan VPN/firewall yang memblokir Google/FCM.'
      return new Error(
        'Konfigurasi VAPID sudah cocok (app = Supabase), tetapi FCM menolak langganan push. ' +
          'Ini biasanya masalah browser atau jaringan, bukan kunci server. ' +
          hints +
          ' Setelah ubah env Vercel, wajib Redeploy lalu hapus data situs / hard refresh (Ctrl+Shift+R).',
      )
    }
    return new Error(
      'Layanan push (FCM) menolak kunci VAPID. Periksa: (1) `VITE_VAPID_PUBLIC_KEY` di Vercel = `VAPID_PUBLIC_KEY` di Supabase secrets — satu pasangan dari `bun run setup:push`; (2) tanpa tanda kutip/spasi; (3) Redeploy Vercel setelah ubah env. Brave: aktifkan "Use Google services for push messaging" di brave://settings/privacy.',
    )
  }
  if (lower.includes('applicationserverkey') && lower.includes('not valid')) {
    return new Error(
      'Kunci VAPID tidak valid untuk browser. Salin ulang public key lengkap ke Vercel (biasanya ~88 karakter), lalu Redeploy.',
    )
  }

  return err instanceof Error ? err : new Error(raw || 'Gagal berlangganan notifikasi push.')
}
