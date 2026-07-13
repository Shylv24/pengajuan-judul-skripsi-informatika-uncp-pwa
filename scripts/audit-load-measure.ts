/**
 * Measure proposal/profile list payload size & latency (audit pre-fix).
 * Run: bun run scripts/audit-load-measure.ts
 *
 * Auth (first match):
 * - SUPABASE_SERVICE_ROLE_KEY
 * - STAFF_EMAIL + STAFF_PASSWORD (or SMOKE_TEST_EMAIL/PASSWORD)
 * - else anonymous (RLS may block; errors are logged)
 *
 * Never prints secret values.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const SESSION_ID = 'f79156'
const RUN_ID = 'pre-fix'
const LOG_PATH = resolve(process.cwd(), 'debug-f79156.log')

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

function appendLog(entry: Record<string, unknown>) {
  appendFileSync(LOG_PATH, JSON.stringify({ sessionId: SESSION_ID, runId: RUN_ID, timestamp: Date.now(), ...entry }) + '\n', 'utf8')
}

function heavyTextChars(rows: Array<Record<string, unknown>>): number {
  return rows.reduce((n, r) => {
    const ps = typeof r.problem_statement === 'string' ? r.problem_statement.length : 0
    const sol = typeof r.proposed_solution === 'string' ? r.proposed_solution.length : 0
    return n + ps + sol
  }, 0)
}

let currentAuthMode = 'anonymous'

async function measure(
  hypothesisId: string,
  location: string,
  message: string,
  run: () => Promise<{ data: unknown; error: { message: string } | null }>,
) {
  const t0 = performance.now()
  const { data, error } = await run()
  const ms = Math.round(performance.now() - t0)
  const rows = Array.isArray(data) ? (data as Array<Record<string, unknown>>) : []
  const approxChars = JSON.stringify(rows).length
  const heavy = heavyTextChars(rows)
  appendLog({
    hypothesisId,
    location,
    message,
    data: {
      authMode: currentAuthMode,
      ok: !error,
      error: error?.message ?? null,
      rowCount: rows.length,
      ms,
      approxChars,
      heavyTextChars: heavy,
    },
  })
  console.log(
    `[${hypothesisId}] ${location}: ok=${!error} rows=${rows.length} ms=${ms} approxChars=${approxChars} heavyTextChars=${heavy}` +
      (error ? ` error=${error.message}` : ''),
  )
}

async function resolveClient(url: string, anonKey: string, env: Record<string, string>): Promise<SupabaseClient> {
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
  if (serviceKey) {
    currentAuthMode = 'service_role'
    console.log('Auth: service_role')
    return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  }

  const email =
    env.STAFF_EMAIL ||
    process.env.STAFF_EMAIL ||
    env.SMOKE_TEST_EMAIL ||
    process.env.SMOKE_TEST_EMAIL ||
    env.ADMIN_EMAIL ||
    process.env.ADMIN_EMAIL
  const password =
    env.STAFF_PASSWORD ||
    process.env.STAFF_PASSWORD ||
    env.SMOKE_TEST_PASSWORD ||
    process.env.SMOKE_TEST_PASSWORD ||
    env.ADMIN_PASSWORD ||
    process.env.ADMIN_PASSWORD

  const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })

  if (email && password) {
    currentAuthMode = 'password_sign_in'
    console.log('Auth: password_sign_in (email present, value redacted)')
    const { error } = await client.auth.signInWithPassword({ email, password })
    if (error) {
      console.log(`Auth blocker: signIn failed (${error.message}) — continuing as anonymous`)
      appendLog({
        hypothesisId: 'AUTH',
        location: 'audit-load-measure.ts',
        message: 'signIn failed',
        data: { authMode: 'password_sign_in', ok: false, error: error.message },
      })
      currentAuthMode = 'anonymous_after_signin_fail'
    }
    return client
  }

  currentAuthMode = 'anonymous'
  console.log('Auth: anonymous (no SUPABASE_SERVICE_ROLE_KEY / STAFF_* / SMOKE_TEST_* / ADMIN_* credentials)')
  appendLog({
    hypothesisId: 'AUTH',
    location: 'audit-load-measure.ts',
    message: 'no credentials; using anonymous',
    data: { authMode: 'anonymous', ok: true, note: 'RLS may block admin list queries' },
  })
  return client
}

async function main() {
  const env = {
    ...loadEnvLocal(),
    ...Object.fromEntries(
      Object.entries(process.env).filter(([, v]) => typeof v === 'string') as [string, string][],
    ),
  }
  const url = env.VITE_SUPABASE_URL
  const anonKey = env.VITE_SUPABASE_ANON_KEY
  if (!url || !anonKey) {
    console.error('FAIL: missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env.local')
    appendLog({
      hypothesisId: 'AUTH',
      location: 'audit-load-measure.ts',
      message: 'missing supabase env',
      data: { ok: false, error: 'missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY' },
    })
    process.exit(1)
  }

  const supabase = await resolveClient(url, anonKey, env)

  await measure('A', 'audit:listAllProposals', 'select * proposals order by created_at', async () =>
    supabase.from('proposals').select('*').order('created_at', { ascending: false }),
  )

  await measure('C', 'audit:listStudents', 'select * profiles where role=student', async () =>
    supabase.from('profiles').select('*').eq('role', 'student').order('full_name'),
  )

  await measure('B', 'audit:listReviewQueue', 'select * proposals status in submitted,under_review', async () =>
    supabase
      .from('proposals')
      .select('*')
      .in('status', ['submitted', 'under_review'])
      .order('submitted_at', { ascending: true }),
  )

  console.log(`Wrote NDJSON to ${LOG_PATH}`)
}

main().catch((e) => {
  console.error('FATAL', e instanceof Error ? e.message : e)
  appendLog({
    hypothesisId: 'AUTH',
    location: 'audit-load-measure.ts',
    message: 'fatal',
    data: { ok: false, error: e instanceof Error ? e.message : String(e) },
  })
  process.exit(1)
})