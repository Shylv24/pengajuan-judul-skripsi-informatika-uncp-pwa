/**
 * Generate VAPID keys and print setup steps for Web Push (Phase 5).
 * Run: bun run setup:push
 *
 * Does NOT auto-deploy secrets — copy the printed commands manually.
 */
import { execSync } from 'node:child_process'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'

interface VapidKeys {
  publicKey: string
  privateKey: string
}

function generateKeys(): VapidKeys {
  const raw = execSync('bunx web-push generate-vapid-keys', { encoding: 'utf8' })
  const publicMatch = raw.match(/Public Key:\s*(\S+)/)
  const privateMatch = raw.match(/Private Key:\s*(\S+)/)
  if (!publicMatch || !privateMatch) {
    console.error('Failed to parse VAPID output:\n', raw)
    process.exit(1)
  }
  return { publicKey: publicMatch[1], privateKey: privateMatch[1] }
}

function writeLocalPublicKey(publicKey: string) {
  const envPath = resolve(process.cwd(), '.env.local')
  if (!existsSync(envPath)) {
    console.log('\n[WARN] .env.local not found — add VITE_VAPID_PUBLIC_KEY manually.')
    return
  }
  const content = readFileSync(envPath, 'utf8')
  if (/^VITE_VAPID_PUBLIC_KEY=/m.test(content)) {
    console.log('\n[INFO] VITE_VAPID_PUBLIC_KEY already set in .env.local — skipped write.')
    return
  }
  appendFileSync(envPath, `\n# Web Push (generated ${new Date().toISOString().slice(0, 10)})\nVITE_VAPID_PUBLIC_KEY=${publicKey}\n`)
  console.log('\n[OK] Appended VITE_VAPID_PUBLIC_KEY to .env.local')
}

function main() {
  const writeLocal = process.argv.includes('--write-local')
  console.log('\n=== Web Push VAPID Setup ===\n')

  const keys = generateKeys()

  console.log('Public key (client — Vercel + .env.local):')
  console.log(keys.publicKey)
  console.log(`Fingerprint (untuk cek Vercel = Supabase): ${createHash('sha256').update(keys.publicKey).digest('hex').slice(0, 16)}`)
  console.log('\nPrivate key (server only — Supabase secret, NEVER commit):')
  console.log(keys.privateKey)

  if (writeLocal) writeLocalPublicKey(keys.publicKey)

  console.log(`
--- Next steps ---

1. Local dev (.env.local):
   VITE_VAPID_PUBLIC_KEY=${keys.publicKey}

2. Vercel → Settings → Environment Variables (Production + Preview):
   VITE_VAPID_PUBLIC_KEY = (public key above)
   Then Redeploy.

3. Supabase Edge Function secrets (replace YOUR_PROJECT_REF):
   bunx supabase login
   bunx supabase link --project-ref YOUR_PROJECT_REF
   bunx supabase secrets set VAPID_PUBLIC_KEY=${keys.publicKey} VAPID_PRIVATE_KEY=${keys.privateKey} VAPID_SUBJECT=mailto:admin@uncp.ac.id
   bunx supabase functions deploy push-notify push-diag

4. Test: bun run preview → Profil → aktifkan Notifikasi Push → submit proposal → cek notifikasi Kaprodi.
`)
}

main()
