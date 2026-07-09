/**
 * App smoke test — dev server + Supabase integration.
 * Run: bun run scripts/smoke-test.ts
 * Requires: dev server on :5173 (started separately or auto-started)
 */
import { spawn, type Subprocess } from 'bun'
import { createClient } from '@supabase/supabase-js'
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

const DEV_URL = 'http://127.0.0.1:5173'
const TEST_EMAIL =
  process.env.SMOKE_TEST_EMAIL ?? `smoketest${Date.now()}@student.uncp.ac.id`
const TEST_PASSWORD = process.env.SMOKE_TEST_PASSWORD ?? 'SmokeTest123!'
const SKIP_SIGNUP = Boolean(process.env.SMOKE_TEST_EMAIL)
const TEST_NAME = 'Smoke Test User'

function loadEnvLocal(): Record<string, string> {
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

type Row = { ok: boolean; label: string; detail: string }
const results: Row[] = []
let devProc: Subprocess | null = null

function pass(label: string, detail: string) {
  results.push({ ok: true, label, detail })
}
function fail(label: string, detail: string) {
  results.push({ ok: false, label, detail })
}

async function waitForServer(url: string, ms = 30000): Promise<boolean> {
  const start = Date.now()
  while (Date.now() - start < ms) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(3000) })
      if (res.ok || res.status === 200) return true
    } catch {
      /* retry */
    }
    await Bun.sleep(500)
  }
  return false
}

async function startDevServer(): Promise<void> {
  devProc = spawn({
    cmd: ['bun', 'run', 'dev', '--', '--host', '127.0.0.1', '--port', '5173'],
    cwd: process.cwd(),
    stdout: 'pipe',
    stderr: 'pipe',
    env: { ...process.env, FORCE_COLOR: '0' },
  })
}

async function main() {
  const env = { ...loadEnvLocal(), ...process.env }
  const url = env.VITE_SUPABASE_URL
  const anonKey = env.VITE_SUPABASE_ANON_KEY

  if (!url || !anonKey) {
    console.error('FAIL: missing .env.local')
    process.exit(1)
  }

  // --- Dev server ---
  const alreadyUp = await waitForServer(DEV_URL, 2000)
  if (!alreadyUp) {
    console.log('Starting dev server…')
    await startDevServer()
    const up = await waitForServer(DEV_URL, 45000)
    if (!up) {
      fail('Dev server', 'Tidak merespons di :5173 dalam 45s')
    } else {
      pass('Dev server', 'Running at ' + DEV_URL)
    }
  } else {
    pass('Dev server', 'Already running at ' + DEV_URL)
  }

  // --- HTTP routes ---
  const routes = ['/', '/login', '/register', '/mahasiswa', '/kaprodi', '/admin']
  for (const route of routes) {
    try {
      const res = await fetch(DEV_URL + route, { redirect: 'manual' })
      const ok = res.status === 200 || res.status === 302 || res.status === 307
      if (ok) pass(`HTTP ${route}`, `status ${res.status}`)
      else fail(`HTTP ${route}`, `status ${res.status}`)
    } catch (e) {
      fail(`HTTP ${route}`, e instanceof Error ? e.message : String(e))
    }
  }

  // --- HTML contains app shell ---
  try {
    const html = await (await fetch(DEV_URL + '/login')).text()
    if (html.includes('id="app"') && html.includes('Pengajuan')) {
      pass('Login page HTML', 'App shell + title present')
    } else {
      fail('Login page HTML', 'Missing expected content')
    }
  } catch (e) {
    fail('Login page HTML', e instanceof Error ? e.message : String(e))
  }

  const supabase = createClient(url, anonKey)

  // --- Auth: sign up (skip if using existing test account) ---
  let userId: string | null = null
  let signUpData: Awaited<ReturnType<typeof supabase.auth.signUp>>['data'] | null = null
  let signUpErr: Error | null = null

  if (SKIP_SIGNUP) {
    pass('Auth signUp', 'Skipped — using SMOKE_TEST_EMAIL from env')
  } else {
  for (let i = 0; i < 3; i++) {
    try {
      const res = await supabase.auth.signUp({
        email: TEST_EMAIL,
        password: TEST_PASSWORD,
        options: { data: { full_name: TEST_NAME } },
      })
      if (!res.error) {
        signUpData = res.data
        signUpErr = null
        break
      }
      signUpErr = res.error
      if (!res.error.message.includes('fetch') && !res.error.message.includes('socket')) break
    } catch (e) {
      signUpErr = e instanceof Error ? e : new Error(String(e))
    }
    await Bun.sleep(1000 * (i + 1))
  }

  if (signUpErr) {
    fail('Auth signUp', signUpErr.message)
  } else if (!SKIP_SIGNUP) {
    userId = signUpData?.user?.id ?? null
    pass('Auth signUp', userId ? `user ${userId.slice(0, 8)}…` : 'pending confirmation')
  }
  }

  let signInData: Awaited<ReturnType<typeof supabase.auth.signInWithPassword>>['data'] | null = null
  let signInErr: Error | null = null
  for (let i = 0; i < 3; i++) {
    const res = await supabase.auth.signInWithPassword({
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    })
    if (!res.error) {
      signInData = res.data
      break
    }
    signInErr = res.error
    if (res.error.message.includes('Invalid login')) break
    await Bun.sleep(1000 * (i + 1))
  }

  if (signInErr) {
    fail('Auth signIn', signInErr.message + ' — matikan Confirm email di Auth settings untuk dev')
  } else {
    userId = signInData?.user?.id ?? userId
    pass('Auth signIn', 'Session OK')
  }

  if (signInData?.session) {
    await supabase.auth.setSession(signInData.session)

    // --- Profile auto-created ---
    const { data: profile, error: profErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId!)
      .single()

    if (profErr) fail('Profile trigger', profErr.message)
    else pass('Profile trigger', `role=${profile.role}, name=${profile.full_name || '(empty)'}`)

    // --- Read seed data (authenticated) ---
    const { data: rules, error: rulesErr } = await supabase.from('eligibility_rules').select('*')
    if (rulesErr) fail('Seed eligibility_rules', rulesErr.message)
    else {
      const minSks = rules?.find((r) => r.rule_key === 'min_sks')?.rule_value
      pass('Seed eligibility_rules', `${rules?.length ?? 0} rules, min_sks=${minSks}`)
    }

    const { data: years, error: yearsErr } = await supabase
      .from('academic_years')
      .select('*')
      .eq('is_current', true)
    if (yearsErr) fail('Seed academic_years', yearsErr.message)
    else pass('Seed academic_years', years?.[0]?.label ?? 'none')

    const { data: sched, error: schedErr } = await supabase.from('submission_schedules').select('*')
    if (schedErr) fail('Seed submission_schedules', schedErr.message)
    else pass('Seed submission_schedules', `${sched?.length ?? 0} hari aktif`)

    // --- RPC with auth ---
    const { data: elig, error: eligErr } = await supabase
      .rpc('check_student_eligibility', { p_student: userId })
      .single()
    if (eligErr) fail('RPC check_student_eligibility', eligErr.message)
    else pass('RPC check_student_eligibility', `ok=${elig.ok}, reason=${elig.reason}`)

    const { data: dayOpen, error: dayErr } = await supabase.rpc('is_submission_day_open')
    if (dayErr) fail('RPC is_submission_day_open', dayErr.message)
    else pass('RPC is_submission_day_open', String(dayOpen))

    // --- Create draft proposal ---
    const clientId = crypto.randomUUID()
    const yearId = years?.[0]?.id
    if (!yearId) {
      fail('Proposal insert', 'No current academic year')
    } else {
      const { data: prop, error: propErr } = await supabase
        .from('proposals')
        .insert({
          client_id: clientId,
          student_id: userId,
          academic_year_id: yearId,
          concentration: 'desain_web',
          proposed_title: 'Smoke Test Judul',
          research_theme: 'Tema uji',
          research_location: 'Palopo',
          problem_statement: 'x '.repeat(300),
          proposed_solution: 'y '.repeat(200),
          status: 'draft',
        })
        .select('*')
        .single()

      if (propErr) fail('Proposal insert (draft)', propErr.message)
      else {
        pass('Proposal insert (draft)', `id=${prop.id?.slice(0, 8)}…`)

        // Cleanup test proposal
        await supabase.from('proposals').delete().eq('id', prop.id)
        pass('Proposal cleanup', 'Test draft deleted')
      }
    }

    // --- Sign out ---
    await supabase.auth.signOut()
    pass('Auth signOut', 'OK')
  }

  // --- Summary ---
  console.log('\n=== App Smoke Test ===\n')
  let passed = 0
  let failed = 0
  for (const r of results) {
    console.log(`[${r.ok ? 'PASS' : 'FAIL'}] ${r.label}`)
    console.log(`       ${r.detail}`)
    if (r.ok) passed++
    else failed++
  }
  console.log(`\nSummary: ${passed} passed, ${failed} failed\n`)

  if (devProc) {
    devProc.kill()
  }

  process.exit(failed > 0 ? 1 : 0)
}

main().catch((e) => {
  console.error(e)
  if (devProc) devProc.kill()
  process.exit(1)
})
