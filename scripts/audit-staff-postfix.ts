/**
 * Post-fix staff (admin/kaprodi) load audit: lean vs * payloads, RPC stats, students, review queue.
 * Run: bun run scripts/audit-staff-postfix.ts
 *
 * Never prints secret values (test password is hardcoded like other agent scripts).
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const SESSION_ID = 'f79156'
const RUN_ID = 'post-fix'
const PASSWORD = 'AgentLiveTest123!'

const PROPOSAL_LIST_COLUMNS =
  'id, client_id, student_id, academic_year_id, academic_period_id, concentration, research_theme, research_location, proposed_title, status, submission_stage, revision_notes, supervisor_1_id, supervisor_2_id, approved_by, approved_at, submitted_at, created_at, updated_at'

const STAFF_ACCOUNTS = [
  { email: 'agent.admin@student.uncp.ac.id', expectedRole: 'admin' as const },
  { email: 'agent.kaprodi@student.uncp.ac.id', expectedRole: 'kaprodi' as const },
]

const LOG_PATHS = [
  resolve(process.cwd(), 'debug-f79156.log'),
  resolve(process.cwd(), '.cursor', 'debug-f79156.log'),
]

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
  const line =
    JSON.stringify({
      sessionId: SESSION_ID,
      runId: RUN_ID,
      timestamp: Date.now(),
      ...entry,
    }) + '\n'
  for (const p of LOG_PATHS) {
    const dir = dirname(p)
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
    appendFileSync(p, line, 'utf8')
  }
}

function heavyTextChars(rows: Array<Record<string, unknown>>): number {
  return rows.reduce((n, r) => {
    const ps = typeof r.problem_statement === 'string' ? r.problem_statement.length : 0
    const sol = typeof r.proposed_solution === 'string' ? r.proposed_solution.length : 0
    const extra = r.extra_answers != null ? JSON.stringify(r.extra_answers).length : 0
    return n + ps + sol + extra
  }, 0)
}

function approxCharsOf(data: unknown): number {
  return JSON.stringify(data ?? null).length
}

async function measureRows(
  hypothesisId: string,
  location: string,
  message: string,
  meta: Record<string, unknown>,
  run: () => Promise<{ data: unknown; error: { message: string } | null }>,
) {
  const t0 = performance.now()
  const { data, error } = await run()
  const ms = Math.round(performance.now() - t0)
  const rows = Array.isArray(data) ? (data as Array<Record<string, unknown>>) : []
  const approxChars = approxCharsOf(rows)
  const heavy = heavyTextChars(rows)
  const payload = {
    ok: !error,
    error: error?.message ?? null,
    rowCount: rows.length,
    ms,
    approxChars,
    heavyTextChars: heavy,
    ...meta,
  }
  appendLog({
    hypothesisId,
    location,
    message,
    data: payload,
  })
  console.log(
    '[' +
      hypothesisId +
      '] ' +
      location +
      ': ok=' +
      String(!error) +
      ' rows=' +
      String(rows.length) +
      ' ms=' +
      String(ms) +
      ' approxChars=' +
      String(approxChars) +
      ' heavyTextChars=' +
      String(heavy) +
      (error ? ' error=' + error.message : '') +
      (meta.select ? ' select=' + String(meta.select) : '') +
      (meta.role ? ' role=' + String(meta.role) : ''),
  )
  return payload
}

async function auditAsStaff(
  url: string,
  anonKey: string,
  account: (typeof STAFF_ACCOUNTS)[number],
) {
  const roleLabel = account.expectedRole
  console.log('\n=== ' + roleLabel + ' (' + account.email + ') ===')

  const supabase: SupabaseClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email: account.email,
    password: PASSWORD,
  })

  if (authError || !authData.user) {
    console.log('Login FAILED: ' + (authError?.message ?? 'no user'))
    appendLog({
      hypothesisId: 'STAFF',
      location: 'audit-staff-postfix.ts:signIn',
      message: 'staff login failed',
      data: {
        email: account.email,
        expectedRole: roleLabel,
        ok: false,
        error: authError?.message ?? 'no user',
      },
    })
    return
  }

  const uid = authData.user.id
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, role, full_name, email')
    .eq('id', uid)
    .maybeSingle()

  const actualRole = (profile as { role?: string } | null)?.role ?? null
  appendLog({
    hypothesisId: 'STAFF',
    location: 'audit-staff-postfix.ts:profile',
    message: 'staff profile after login',
    data: {
      email: account.email,
      expectedRole: roleLabel,
      role: actualRole,
      ok: !profileError && !!profile,
      error: profileError?.message ?? null,
      userId: uid,
    },
  })
  console.log('profile.role=' + (actualRole ?? 'null') + ' expected=' + roleLabel)

  await measureRows(
    'A',
    'audit-staff-postfix.ts:listProposalsLean',
    'lean proposal list range 0-199',
    { role: roleLabel, select: 'lean', range: '0-199' },
    async () =>
      supabase
        .from('proposals')
        .select(PROPOSAL_LIST_COLUMNS)
        .order('created_at', { ascending: false })
        .range(0, 199),
  )

  await measureRows(
    'A',
    'audit-staff-postfix.ts:listProposalsStar',
    'select(*) proposal list range 0-199',
    { role: roleLabel, select: 'star', range: '0-199' },
    async () =>
      supabase
        .from('proposals')
        .select('*')
        .order('created_at', { ascending: false })
        .range(0, 199),
  )

  if (roleLabel === 'admin') {
    const t0 = performance.now()
    const { data, error } = await supabase.rpc('admin_dashboard_stats')
    const ms = Math.round(performance.now() - t0)
    const stats =
      data && typeof data === 'object' && !Array.isArray(data)
        ? (data as Record<string, unknown>)
        : null
    const viaRpc = !error && !!stats
    appendLog({
      hypothesisId: 'B',
      location: 'audit-staff-postfix.ts:admin_dashboard_stats',
      message: 'admin_dashboard_stats RPC',
      data: {
        role: roleLabel,
        viaRpc,
        ok: viaRpc,
        error: error?.message ?? null,
        ms,
        totalProposals: stats ? Number(stats.totalProposals ?? 0) : null,
        totalStudents: stats ? Number(stats.totalStudents ?? 0) : null,
        approxChars: approxCharsOf(data),
      },
    })
    console.log(
      '[B] admin_dashboard_stats: viaRpc=' +
        String(viaRpc) +
        ' ms=' +
        String(ms) +
        (viaRpc
          ? ' totalProposals=' +
            String(stats?.totalProposals) +
            ' totalStudents=' +
            String(stats?.totalStudents)
          : ' error=' + (error?.message ?? 'no data')),
    )
  }

  await measureRows(
    'C',
    'audit-staff-postfix.ts:listStudents',
    'profiles role=student limit/range 500',
    { role: roleLabel, range: '0-499', limit: 500 },
    async () =>
      supabase
        .from('profiles')
        .select('*')
        .eq('role', 'student')
        .order('full_name')
        .range(0, 499),
  )

  await measureRows(
    'B',
    'audit-staff-postfix.ts:reviewQueue',
    'review queue lean submitted,under_review',
    { role: roleLabel, select: 'lean', statuses: ['submitted', 'under_review'] },
    async () =>
      supabase
        .from('proposals')
        .select(PROPOSAL_LIST_COLUMNS)
        .in('status', ['submitted', 'under_review'])
        .order('submitted_at', { ascending: true }),
  )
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
      hypothesisId: 'STAFF',
      location: 'audit-staff-postfix.ts',
      message: 'missing supabase env',
      data: { ok: false, error: 'missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY' },
    })
    process.exit(1)
  }

  console.log('Logs -> ' + LOG_PATHS.join(' | '))
  console.log('runId=' + RUN_ID + ' sessionId=' + SESSION_ID)

  for (const account of STAFF_ACCOUNTS) {
    await auditAsStaff(url, anonKey, account)
  }

  console.log('\nDone. Wrote NDJSON to:\n- ' + LOG_PATHS[0] + '\n- ' + LOG_PATHS[1])
}

main().catch((e) => {
  console.error('FATAL', e instanceof Error ? e.message : e)
  appendLog({
    hypothesisId: 'STAFF',
    location: 'audit-staff-postfix.ts',
    message: 'fatal',
    data: { ok: false, error: e instanceof Error ? e.message : String(e) },
  })
  process.exit(1)
})
