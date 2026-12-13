/**
 * Compare VAPID fingerprint embedded in the live Vercel build vs Supabase.
 * Run: bun run scripts/check-production-vapid.ts
 */
import { createClient } from '@supabase/supabase-js'
import { createHash } from 'node:crypto'
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

const PRODUCTION_URL = process.env.PRODUCTION_URL ?? 'https://pengajuskripsiuncp.vercel.app'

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

async function fetchWithRetry(url: string, attempts = 3): Promise<string> {
  let lastErr: unknown
  for (let i = 0; i < attempts; i += 1) {
    try {
      const res = await fetch(url)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return await res.text()
    } catch (err) {
      lastErr = err
      await new Promise((r) => setTimeout(r, 800 * (i + 1)))
    }
  }
  throw lastErr
}

async function listProductionBundles(): Promise<string[]> {
  const sw = await fetchWithRetry(`${PRODUCTION_URL}/sw.js`)
  const fromSw = [...sw.matchAll(/url:"(assets\/[^"]+\.js)"/g)].map((m) => m[1])
  if (fromSw.length) return [...new Set(fromSw)]

  const html = await fetchWithRetry(`${PRODUCTION_URL}/`)
  const fromHtml = html.match(/assets\/[^"']+\.js/g) ?? []
  return [...new Set(fromHtml)]
}

async function extractProductionVapidKey(): Promise<string | null> {
  const bundles = await listProductionBundles()
  console.log(`Scanning ${bundles.length} JS bundles…`)
  const candidates: string[] = []

  for (const path of bundles) {
    const js = await fetchWithRetry(`${PRODUCTION_URL}/${path}`)
    for (const m of js.matchAll(/B[A-Za-z0-9_-]{80,92}/g)) {
      candidates.push(m[0])
    }
  }

  const vapid = candidates.filter((k) => byteLength(k) === 65)
  const uniq = [...new Set(vapid)]
  if (uniq.length === 1) return uniq[0]
  if (uniq.length > 1) {
    console.warn('WARN: multiple VAPID-like keys in bundles, using first 65-byte match')
    return uniq[0]
  }
  return null
}

async function main() {
  const env = { ...loadEnvLocal(), ...process.env }
  console.log(`\n=== Production VAPID check (${PRODUCTION_URL}) ===\n`)

  const prodKey = await extractProductionVapidKey()
  if (!prodKey) {
    console.error('FAIL: tidak menemukan VAPID public key di bundle production.')
    console.error('Kemungkinan VITE_VAPID_PUBLIC_KEY kosong saat build Vercel → toggle tidak seharusnya muncul.')
    process.exit(1)
  }

  const prodFp = fingerprint(prodKey)
  console.log(`Production bundle: ${prodKey.length} chars, fingerprint ${prodFp}`)

  const localKey = normalize(env.VITE_VAPID_PUBLIC_KEY ?? '')
  if (localKey) {
    const localFp = fingerprint(localKey)
    console.log(`.env.local:        ${localKey.length} chars, fingerprint ${localFp}`)
    if (localFp !== prodFp) {
      console.error('\nFAIL: Production Vercel ≠ .env.local!')
      console.error('Anda sudah update .env.local tapi Vercel belum Redeploy dengan env baru.')
      console.error('→ Vercel Dashboard → Redeploy (Production) setelah update VITE_VAPID_PUBLIC_KEY.')
    }
  }

  const url = env.VITE_SUPABASE_URL
  const anonKey = env.VITE_SUPABASE_ANON_KEY
  const adminEmail = env.ADMIN_EMAIL || process.env.ADMIN_EMAIL
  const adminPassword = env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD
  if (url && anonKey && adminEmail && adminPassword) {
    const supabase = createClient(url, anonKey)
    const { error: signErr } = await supabase.auth.signInWithPassword({
      email: adminEmail,
      password: adminPassword,
    })
    if (signErr) {
      console.error('FAIL: login admin untuk push-diag gagal:', signErr.message)
      process.exit(1)
    }
    const { data, error } = await supabase.functions.invoke('push-diag')
    if (!error && data?.ok) {
      console.log(`Supabase secrets:  ${data.publicKeyChars} chars, fingerprint ${data.fingerprint}`)
      if (data.fingerprint !== prodFp) {
        console.error('\nFAIL: Production Vercel ≠ Supabase secrets!')
        console.error(`  Production: ${prodFp}`)
        console.error(`  Supabase:   ${data.fingerprint}`)
        process.exit(1)
      }
      console.log('\nOK: Production, Supabase, dan (jika ada) .env.local — fingerprint sama.')
      console.log('Jika browser masih error FCM: masalah jaringan/Google (VPN, firewall, Brave). Coba Chrome biasa.')
    }
  } else if (url && anonKey) {
    console.log('INFO: Lewati pemeriksaan push-diag server (memerlukan ADMIN_EMAIL & ADMIN_PASSWORD karena admin-only sejak 0036).')
  }
}

main()
