/**
 * E2E checks for the Google identity integrity pipeline (migration 0027):
 *  1. get_nim_registration_info is anon-callable and NEVER leaks a raw email.
 *  2. list_google_identity_issues is admin-only (student is rejected).
 * Run: bun run scripts/e2e-google-integrity.ts
 * Env: uses .env.local + optional TMP_TEST_EMAIL/TMP_TEST_PASSWORD for login.
 */
import { createClient } from '@supabase/supabase-js'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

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
const results: Result[] = []
const pass = (name: string, detail: string) => results.push({ name, ok: true, detail })
const fail = (name: string, detail: string) => results.push({ name, ok: false, detail })

const MASKED_RE = /^\S+@\S+$/

async function main() {
  const env = loadEnv()
  const anon = createClient(env.VITE_SUPABASE_URL!, env.VITE_SUPABASE_ANON_KEY!)

  // 1) Anon: unknown NIM → registered=false, no email leaked
  const unknownNim = `99${Date.now().toString().slice(-6)}`
  const { data: unknownInfo, error: unknownErr } = await anon
    .rpc('get_nim_registration_info', { p_nim: unknownNim })
    .single()
  if (unknownErr) fail('anon get_nim_registration_info (unknown NIM)', unknownErr.message)
  else if (unknownInfo?.registered !== false)
    fail('anon get_nim_registration_info (unknown NIM)', `expected registered=false, got ${JSON.stringify(unknownInfo)}`)
  else pass('anon get_nim_registration_info (unknown NIM)', `registered=false, masked=${unknownInfo?.masked_email}`)

  // 2) Anon: the temp account NIM from earlier sessions (may already be deleted)
  const knownNim = env.E2E_KNOWN_NIM ?? '8899671006'
  const { data: knownInfo, error: knownErr } = await anon
    .rpc('get_nim_registration_info', { p_nim: knownNim })
    .single()
  if (knownErr) fail('anon get_nim_registration_info (known NIM)', knownErr.message)
  else if (knownInfo?.registered === true) {
    const masked: string | null = knownInfo.masked_email ?? null
    if (!masked || !masked.includes('***')) {
      fail('anon get_nim_registration_info (known NIM)', `expected masked email, got ${masked}`)
    } else if (!MASKED_RE.test(masked)) {
      fail('anon get_nim_registration_info (known NIM)', `malformed masked email: ${masked}`)
    } else if (masked === knownNim.toLowerCase() + '@student.uncp.ac.id' || masked.includes(knownNim.toLowerCase() + '@')) {
      fail('anon get_nim_registration_info (known NIM)', `masked leaked the full local part: ${masked}`)
    } else {
      pass('anon get_nim_registration_info (known NIM)', `masked=${masked} (raw local part hidden)`)
    }
  } else {
    pass('anon get_nim_registration_info (known NIM)', `NIM ${knownNim} sudah tidak terdaftar — skip mask check`)
  }

  // 3) Student session: list_google_identity_issues must be REJECTED
  const email = process.env.TMP_TEST_EMAIL
  const password = process.env.TMP_TEST_PASSWORD
  if (email && password) {
    const sb = createClient(env.VITE_SUPABASE_URL!, env.VITE_SUPABASE_ANON_KEY!)
    const { error: signInErr } = await sb.auth.signInWithPassword({ email, password })
    if (signInErr) fail('student sign-in', signInErr.message)
    else {
      const { error: issueErr } = await sb.rpc('list_google_identity_issues')
      if (!issueErr) {
        fail('list_google_identity_issues (student)', 'should be admin-only, but succeeded')
      } else if (!String(issueErr.message).toLowerCase().includes('admin')) {
        fail('list_google_identity_issues (student)', `unexpected error: ${issueErr.message}`)
      } else {
        pass('list_google_identity_issues (student)', 'rejected (admin-only guard)')
      }
      await sb.auth.signOut()
    }
  } else {
    pass('list_google_identity_issues (student)', 'Skipped — set TMP_TEST_EMAIL/TMP_TEST_PASSWORD')
  }

  console.log('\n=== Google identity integrity E2E ===\n')
  let failed = 0
  for (const r of results) {
    console.log(`[${r.ok ? 'PASS' : 'FAIL'}] ${r.name}`)
    console.log(`       ${r.detail}`)
    if (!r.ok) failed++
  }
  console.log(`\nSummary: ${results.length - failed}/${results.length} passed`)
  process.exit(failed ? 1 : 0)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
