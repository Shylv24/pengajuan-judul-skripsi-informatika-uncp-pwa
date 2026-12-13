/**
 * Verify local VAPID key and (optionally) compare with Supabase push-diag.
 * Run: bun run verify:push
 */
import { createClient } from '@supabase/supabase-js'
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'

function loadEnvLocal(): Record<string, string> {
  const path = resolve(process.cwd(), '.env.local')
  if (!existsSync(path)) return {}
  const out: Record<string, string> = {}
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const i = t.indexOf('=')
    if (i === -1) continue
    out[t.slice(0, i).trim()] = t.slice(i + 1).trim()
  }
  return out
}

function normalize(key: string): string {
  return key.trim().replace(/^["']|["']$/g, '')
}

function fingerprint(key: string): string {
  return createHash('sha256').update(normalize(key)).digest('hex').slice(0, 16)
}

function byteLength(key: string): number | null {
  try {
    const normalized = normalize(key)
    const padding = '='.repeat((4 - (normalized.length % 4)) % 4)
    const base64 = (normalized + padding).replace(/-/g, '+').replace(/_/g, '/')
    return Buffer.from(base64, 'base64').length
  } catch {
    return null
  }
}

async function main() {
  const env = { ...loadEnvLocal(), ...process.env }
  const url = env.VITE_SUPABASE_URL
  const anonKey = env.VITE_SUPABASE_ANON_KEY
  const publicKey = normalize(env.VITE_VAPID_PUBLIC_KEY ?? '')

  console.log('\n=== Verify Web Push Setup ===\n')

  if (!publicKey) {
    console.error('FAIL: VITE_VAPID_PUBLIC_KEY tidak ada di .env.local')
    process.exit(1)
  }

  const bytes = byteLength(publicKey)
  const fp = fingerprint(publicKey)
  console.log(`Local public key: ${publicKey.length} chars, ${bytes ?? '?'} bytes, fingerprint ${fp}`)

  if (bytes !== 65) {
    console.error('FAIL: public key harus decode ke 65 byte. Salin ulang dari `bun run setup:push`.')
    process.exit(1)
  }

  if (!url || !anonKey) {
    console.warn('SKIP: Supabase env tidak ada — tidak bisa bandingkan dengan server.')
    process.exit(0)
  }

  const supabase = createClient(url, anonKey)
  const adminEmail = env.ADMIN_EMAIL || process.env.ADMIN_EMAIL
  const adminPassword = env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD
  if (adminEmail && adminPassword) {
    const { error: signErr } = await supabase.auth.signInWithPassword({
      email: adminEmail,
      password: adminPassword,
    })
    if (signErr) {
      console.error('FAIL: gagal login admin untuk push-diag:', signErr.message)
      process.exit(1)
    }
  }

  const { data, error } = await supabase.functions.invoke('push-diag')
  if (error) {
    if (!adminEmail || !adminPassword) {
      console.warn('SKIP: push-diag memerlukan JWT Admin (atur ADMIN_EMAIL & ADMIN_PASSWORD untuk verifikasi server).')
      process.exit(0)
    }
    console.error('FAIL: push-diag error:', error.message)
    console.error('Deploy: bunx supabase functions deploy push-diag')
    process.exit(1)
  }

  const server = data as {
    ok: boolean
    reason?: string
    fingerprint?: string
    publicKeyChars?: number
    publicKeyBytes?: number
  }

  if (!server?.ok) {
    console.error('FAIL: Supabase secrets VAPID belum lengkap:', server?.reason ?? 'unknown')
    console.error('Jalankan: bunx supabase secrets set VAPID_PUBLIC_KEY=… VAPID_PRIVATE_KEY=… VAPID_SUBJECT=mailto:admin@uncp.ac.id')
    process.exit(1)
  }

  console.log(`Server public key: ${server.publicKeyChars} chars, ${server.publicKeyBytes} bytes, fingerprint ${server.fingerprint}`)

  if (server.fingerprint === fp) {
    console.log('\nOK: .env.local dan Supabase memakai public key yang SAMA.')
    console.log('Catatan: ini TIDAK memeriksa bundle production Vercel — jalankan `bun run verify:production`.')
    console.log('Jika push masih gagal di browser: coba Chrome (bukan Brave), pastikan akses ke Google/FCM tidak diblokir VPN/firewall.')
  } else {
    console.error('\nFAIL: Fingerprint TIDAK cocok!')
    console.error(`  Local:  ${fp}`)
    console.error(`  Server: ${server.fingerprint}`)
    console.error('Generate SATU pasangan dengan `bun run setup:push`, set di Vercel DAN Supabase, lalu Redeploy Vercel.')
    process.exit(1)
  }
}

main()
