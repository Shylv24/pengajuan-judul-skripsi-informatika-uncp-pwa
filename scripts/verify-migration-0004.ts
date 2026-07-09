/**
 * Verify 0004_nim_verification migration is applied on remote Supabase.
 */
import { createClient } from '@supabase/supabase-js'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const PASSWORD = 'AgentLiveTest123!'

function loadEnv(): Record<string, string> {
  const path = resolve(process.cwd(), '.env.local')
  if (!existsSync(path)) return {}
  const out: Record<string, string> = {}
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const i = t.indexOf('=')
    if (i === -1) continue
    out[t.slice(0, i).trim()] = t.slice(i + 1).trim()
  }
  return out
}

async function main() {
  const env = loadEnv()
  const url = env.VITE_SUPABASE_URL
  const key = env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) {
    console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env.local')
    process.exit(1)
  }

  const sb = createClient(url, key)

  // 1) RPC from migration
  const { data: nimOk, error: nimErr } = await sb.rpc('check_nim_available', {
    p_nim: '9999888877',
  })
  if (nimErr) {
    console.error('[FAIL] check_nim_available:', nimErr.message)
    console.error('→ Migration 0004 belum dijalankan di Supabase SQL Editor.')
    process.exit(1)
  }
  console.log('[OK] check_nim_available RPC exists, sample:', nimOk)

  // 2) Table readable by admin
  const { error: authErr } = await sb.auth.signInWithPassword({
    email: 'agent.admin@student.uncp.ac.id',
    password: PASSWORD,
  })
  if (authErr) {
    console.error('[FAIL] Admin sign-in:', authErr.message)
    process.exit(1)
  }

  const { count, error: tblErr } = await sb
    .from('eligibility_verification_requests')
    .select('*', { count: 'exact', head: true })
  if (tblErr) {
    console.error('[FAIL] eligibility_verification_requests:', tblErr.message)
    process.exit(1)
  }
  console.log('[OK] eligibility_verification_requests table, pending count:', count ?? 0)

  // 3) cohort_year column on profiles
  const { data: prof, error: profErr } = await sb
    .from('profiles')
    .select('cohort_year, eligibility_verified_at')
    .eq('role', 'student')
    .limit(1)
    .maybeSingle()
  if (profErr) {
    console.error('[FAIL] profiles cohort_year column:', profErr.message)
    process.exit(1)
  }
  console.log('[OK] profiles.cohort_year column exists, sample:', prof)

  console.log('\nMigration 0004 verified on remote Supabase.')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
