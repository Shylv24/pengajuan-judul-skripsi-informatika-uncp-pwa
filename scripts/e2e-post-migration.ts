/**
 * Post-migration E2E API checks (no browser credentials needed).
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

type Result = { name: string; ok: boolean; detail: string }

async function main() {
  const env = loadEnv()
  const sb = createClient(env.VITE_SUPABASE_URL!, env.VITE_SUPABASE_ANON_KEY!)
  const results: Result[] = []

  const { error: nimErr } = await sb.rpc('check_nim_available', { p_nim: '1111111111' })
  results.push({
    name: 'Migration: check_nim_available RPC',
    ok: !nimErr,
    detail: nimErr?.message ?? 'OK',
  })

  const { error: reqRpcErr } = await sb.rpc('request_eligibility_verification', { p_note: null })
  results.push({
    name: 'Migration: request_eligibility_verification RPC (unauthenticated)',
    ok: Boolean(reqRpcErr),
    detail: reqRpcErr?.message ?? 'Should fail without session',
  })

  const accounts = [
    { label: 'student (email)', id: 'agent.student@student.uncp.ac.id' },
    { label: 'admin (email)', id: 'agent.admin@student.uncp.ac.id' },
  ]

  for (const acc of accounts) {
    const { error } = await sb.auth.signInWithPassword({ email: acc.id, password: PASSWORD })
    results.push({
      name: `Auth login: ${acc.label}`,
      ok: !error,
      detail: error?.message ?? 'Session OK',
    })
    if (!error) await sb.auth.signOut()
  }

  const testNim = `88${Date.now().toString().slice(-8)}`
  const { error: suErr } = await sb.auth.signUp({
    email: `${testNim}@student.uncp.ac.id`,
    password: PASSWORD,
    options: {
      data: { full_name: 'E2E Test', nim: testNim, phone: '081111111111' },
    },
  })
  results.push({
    name: 'Auth signup: NIM synthetic email',
    ok: !suErr,
    detail: suErr?.message ?? `Created ${testNim}`,
  })

  console.log('\n=== Post-migration test report ===\n')
  for (const r of results) {
    console.log(`${r.ok ? 'PASS' : 'FAIL'} | ${r.name}`)
    console.log(`       ${r.detail}\n`)
  }

  const failed = results.filter((r) => !r.ok)
  if (failed.length) {
    console.log(`Summary: ${results.length - failed.length}/${results.length} passed`)
    process.exit(1)
  }
  console.log(`Summary: ${results.length}/${results.length} passed`)
}

main()
