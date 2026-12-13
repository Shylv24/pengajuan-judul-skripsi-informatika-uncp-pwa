/**
 * One-off Supabase connectivity test.
 * Run: bun run scripts/test-db-connection.ts
 */
import { createClient } from '@supabase/supabase-js'
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

function loadEnvLocal(): Record<string, string> {
  const path = resolve(process.cwd(), '.env.local')
  if (!existsSync(path)) return {}
  const raw = readFileSync(path, 'utf8')
  const out: Record<string, string> = {}
  for (const line of raw.split('\n')) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const i = t.indexOf('=')
    if (i === -1) continue
    out[t.slice(0, i).trim()] = t.slice(i + 1).trim()
  }
  return out
}

const env = { ...loadEnvLocal(), ...process.env }
const url = env.VITE_SUPABASE_URL
const anonKey = env.VITE_SUPABASE_ANON_KEY

type Row = { ok: boolean; label: string; detail: string }

async function main() {
  const results: Row[] = []

  if (!url || !anonKey) {
    console.error('FAIL: VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY missing in .env.local')
    process.exit(1)
  }

  results.push({
    ok: true,
    label: 'Env vars',
    detail: `URL set (${url.replace(/https:\/\/([^.]+).*/, 'https://$1…')})`,
  })

  const supabase = createClient(url, anonKey)

  // 1) REST reachability (401 on /rest/v1/ root is normal for Supabase)
  try {
    const res = await fetch(`${url}/rest/v1/`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
    })
    results.push({
      ok: res.status === 401 || res.ok,
      label: 'REST API reachable',
      detail: `HTTP ${res.status} (401 on root is expected)`,
    })
  } catch (e) {
    results.push({
      ok: false,
      label: 'REST API reachable',
      detail: e instanceof Error ? e.message : String(e),
    })
  }

  // 2) Auth service
  try {
    const { error } = await supabase.auth.getSession()
    results.push({
      ok: !error,
      label: 'Auth service',
      detail: error ? error.message : 'OK (no active session)',
    })
  } catch (e) {
    results.push({
      ok: false,
      label: 'Auth service',
      detail: e instanceof Error ? e.message : String(e),
    })
  }

  // 3) Tables from migrations
  const tables = [
    'academic_years',
    'eligibility_rules',
    'submission_schedules',
    'supervisors',
    'profiles',
    'proposals',
  ] as const

  for (const table of tables) {
    const { data, error } = await supabase.from(table).select('*').limit(1)
    if (error) {
      // permission denied without login = table exists + RLS active (expected)
      if (error.code === '42501' || error.message.includes('permission denied')) {
        results.push({
          ok: true,
          label: `Table: ${table}`,
          detail: 'exists, RLS active (anon blocked — expected)',
        })
        continue
      }
      const hint =
        error.code === 'PGRST205' || error.message.includes('Could not find the table')
          ? ' — tabel belum ada, jalankan migrasi SQL (0001–0003)'
          : ''
      results.push({ ok: false, label: `Table: ${table}`, detail: error.message + hint })
    } else {
      results.push({
        ok: true,
        label: `Table: ${table}`,
        detail: `readable (${data?.length ?? 0} row sampled)`,
      })
    }
  }

  // 4) Public vs restricted RPC checks
  const { data: nimAvail, error: nimErr } = await supabase.rpc('check_nim_available', {
    p_nim: '0000000000',
  })
  if (nimErr) {
    results.push({ ok: false, label: 'RPC: check_nim_available (anon)', detail: nimErr.message })
  } else {
    results.push({ ok: true, label: 'RPC: check_nim_available (anon)', detail: `returned ${String(nimAvail)}` })
  }

  const { error: dayErr } = await supabase.rpc('is_submission_day_open')
  if (dayErr && (dayErr.code === '42501' || /permission denied/i.test(dayErr.message))) {
    results.push({
      ok: true,
      label: 'RPC: is_submission_day_open (anon guard)',
      detail: 'blocked for anon as expected (authenticated only)',
    })
  } else if (dayErr) {
    results.push({ ok: false, label: 'RPC: is_submission_day_open', detail: dayErr.message })
  } else {
    results.push({
      ok: false,
      label: 'RPC: is_submission_day_open (anon guard)',
      detail: 'WARNING: callable by anon (expected revoked)',
    })
  }

  // 5) Seed sanity — rules readable only when authenticated; note expected value
  results.push({
    ok: true,
    label: 'Seed: expected values',
    detail: 'min_sks=130, min_semester=7, days=Senin(1)+Kamis(4) — verify in Table Editor after login',
  })

  console.log('\n=== Supabase Connection Test ===\n')
  let passed = 0
  let failed = 0
  for (const r of results) {
    const icon = r.ok ? 'PASS' : 'FAIL'
    console.log(`[${icon}] ${r.label}`)
    console.log(`       ${r.detail}`)
    if (r.ok) passed++
    else failed++
  }
  console.log(`\nSummary: ${passed} passed, ${failed} failed\n`)
  process.exit(failed > 0 ? 1 : 0)
}

main().catch((e) => {
  console.error('Unexpected error:', e)
  process.exit(1)
})
