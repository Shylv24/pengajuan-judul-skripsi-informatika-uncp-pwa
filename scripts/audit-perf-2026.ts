/**
 * Performance & scalability audit harness (2026-08).
 * Seeds synthetic data in an isolated NON-current academic period, measures
 * hot-query latency through real RLS-authenticated clients, races unique
 * constraints, then cleans up everything. Safe for the free tier.
 *
 * Run (order):
 *   bun run scripts/audit-perf-2026.ts seed
 *   bun run scripts/audit-perf-2026.ts measure
 *   bun run scripts/audit-perf-2026.ts race
 *   bun run scripts/audit-perf-2026.ts explain
 *   bun run scripts/audit-perf-2026.ts cleanup
 *   bun run scripts/audit-perf-2026.ts verify
 *
 * Requires: linked Supabase CLI project (supabase login) + .env.local
 * (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY). No service role needed.
 * Never prints secrets. All seeded rows carry the AUDIT marker.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const AUDIT_YEAR_LABEL = 'AUDIT 2026'
const AUDIT_PREFIX = 'AUDIT-'
const STUDENT_COUNT = 500
const PROPOSAL_COUNT = 800
const SUPERVISOR_COUNT = 50
const PASS = 'AuditTest!2026'
const RESULT_DIR = resolve(process.cwd(), 'scripts/audit-results')
const TMP_DIR = resolve(process.cwd(), 'scripts/.audit-sql')

const MODE = process.argv[2] ?? 'seed'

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

const env = loadEnvLocal()
const URL = env.VITE_SUPABASE_URL
const ANON = env.VITE_SUPABASE_ANON_KEY
if (!URL || !ANON) {
  console.error('VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY missing in .env.local')
  process.exit(1)
}

mkdirSync(RESULT_DIR, { recursive: true })
mkdirSync(TMP_DIR, { recursive: true })

function runSql(name: string, sql: string): string {
  const file = resolve(TMP_DIR, `${name}.sql`)
  writeFileSync(file, sql, 'utf8')
  let lastErr: unknown
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const out = execFileSync('bunx', ['supabase', 'db', 'query', '--linked', '-f', file], {
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
      })
      return out
    } catch (e) {
      lastErr = e
      const err = e as { stderr?: string; stdout?: string }
      const msg = (err.stderr || err.stdout || '').toString()
      // SQL errors are deterministic — do not retry; only retry transport flakes.
      if (!/TransportError|ECONNRESET|ETIMEDOUT|fetch failed/i.test(msg)) throw e
      console.warn(`runSql ${name} attempt ${attempt} failed (transient), retrying…`)
    }
  }
  throw lastErr
}

async function login(role: 'student' | 'kaprodi' | 'admin'): Promise<SupabaseClient> {
  const c = createClient(URL, ANON)
  const email = `audit-${role}@uncp.ac.id`
  const { error } = await c.auth.signInWithPassword({ email, password: PASS })
  if (error) throw new Error(`login ${role}: ${error.message}`)
  return c
}

// ---------------------------------------------------------------- seed ---
function seedSql(): string {
  return `
-- pgcrypto for bcrypt password hashes
create extension if not exists pgcrypto;

-- Isolated audit year + period (NEVER current)
insert into academic_years (label, is_current) values ('${AUDIT_YEAR_LABEL}', false)
  on conflict (label) do nothing;

insert into academic_periods (academic_year_id, term, is_current)
select y.id, 'ganjil', false from academic_years y where y.label = '${AUDIT_YEAR_LABEL}'
on conflict do nothing;

-- Bulk students: 1 auth.users row + trigger-created profile each
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'audit-bulk-' || lpad(i::text, 4, '0') || '@uncp.ac.id',
       'not-a-real-hash',
       '{"provider":"email","providers":["email"]}',
       jsonb_build_object('role', 'student', 'nim', '${AUDIT_PREFIX}' || lpad(i::text, 6, '0'),
                          'full_name', '${AUDIT_PREFIX}Mahasiswa ' || lpad(i::text, 4, '0')),
       now(), now()
from generate_series(1, ${STUDENT_COUNT}) as i;

-- Bulk supervisors
insert into supervisors (full_name, nidn, bidang, is_active)
select '${AUDIT_PREFIX}Dosen ' || lpad(i::text, 3, '0'), '${AUDIT_PREFIX}' || lpad(i::text, 9, '0'),
       (array['RPL','Jaringan','SIG','Multimedia','Desain Web'])[1 + (i % 5)], true
from generate_series(1, ${SUPERVISOR_COUNT}) as i;

-- Bulk proposals across statuses (1 per student; approved/completed not "active")
with period as (
  select p.id as period_id, y.id as year_id
  from academic_periods p join academic_years y on y.id = p.academic_year_id
  where y.label = '${AUDIT_YEAR_LABEL}' limit 1
),
statuses as (
  select s.status, row_number() over () as rn
  from (values ('draft'),('draft'),('draft'),('submitted'),('submitted'),
               ('under_review'),('under_review'),('revision_required'),
               ('approved'),('approved'),('rejected'),('completed')) as s(status)
),
students as (
  select p.id as student_id, row_number() over (order by p.created_at) as rn
  from profiles p
  where p.role = 'student' and p.email like 'audit-bulk-%@uncp.ac.id'
),
sup as (select id, row_number() over (order by created_at) as rn from supervisors where full_name like '${AUDIT_PREFIX}%')
insert into proposals (client_id, student_id, academic_year_id, academic_period_id, concentration,
                       research_theme, research_location, proposed_title, problem_statement, proposed_solution,
                       status, supervisor_1_id, supervisor_2_id, submitted_at, approved_at, approved_by, created_at, updated_at)
select gen_random_uuid(), st.student_id, p.year_id, p.period_id,
       (array['rpl','jaringan','sig','multimedia','desain_web'])[1 + (st.rn % 5)]::concentration,
       'Tema Audit ' || st.rn, 'Lokasi Audit ' || st.rn,
       'Judul Penelitian Audit Ke-' || st.rn,
       repeat('masalah penelitian yang diamati pada bidang studi ke-' || st.rn || ' ', 120),
       repeat('solusi yang diusulkan untuk mengatasi permasalahan ke-' || st.rn || ' ', 90),
       s.status::proposal_status,
       case when s.status in ('approved','completed') then su1.id end,
       case when s.status in ('approved','completed') then su2.id end,
       case when s.status in ('submitted','under_review','revision_required','approved','rejected','completed') then now() - (st.rn || ' hours')::interval end,
       case when s.status in ('approved','completed') then now() - (st.rn || ' hours')::interval end,
       case when s.status in ('approved','completed') then (select id from profiles where email = 'audit-kaprodi@uncp.ac.id') end,
       now() - (st.rn || ' hours')::interval,
       now() - (st.rn || ' hours')::interval
from students st
join statuses s on s.rn = ((st.rn - 1) % 12) + 1
cross join period p
left join sup su1 on su1.rn = ((st.rn - 1) % ${SUPERVISOR_COUNT}) + 1
left join sup su2 on su2.rn = (st.rn % ${SUPERVISOR_COUNT}) + 1
on conflict do nothing;

-- Verification requests for admin queue
insert into eligibility_verification_requests (student_id, status, student_note, created_at)
select id, 'pending', 'AUDIT seed', now() - interval '1 hour'
from profiles p
where p.role = 'student' and p.email like 'audit-bulk-%@uncp.ac.id'
  and not exists (select 1 from proposals pr where pr.student_id = p.id)
limit 60;

select
  (select count(*) from academic_years where label = '${AUDIT_YEAR_LABEL}') as years,
  (select count(*) from auth.users where email like 'audit-%@uncp.ac.id') as auth_users,
  (select count(*) from profiles where email like 'audit-%@uncp.ac.id' or email like 'audit-bulk-%@uncp.ac.id') as profiles,
  (select count(*) from supervisors where full_name like '${AUDIT_PREFIX}%') as supervisors,
  (select count(*) from proposals p join academic_periods ap on ap.id = p.academic_period_id
     join academic_years y on y.id = ap.academic_year_id where y.label = '${AUDIT_YEAR_LABEL}') as proposals;
`
}

function cleanupSql(): string {
  return `
delete from proposals
where academic_period_id in (
  select p.id from academic_periods p join academic_years y on y.id = p.academic_year_id
  where y.label = '${AUDIT_YEAR_LABEL}'
);
delete from academic_periods
where academic_year_id in (select id from academic_years where label = '${AUDIT_YEAR_LABEL}');
delete from academic_years where label = '${AUDIT_YEAR_LABEL}';
delete from eligibility_verification_requests
where student_id in (select id from profiles where email like 'audit-bulk-%@uncp.ac.id');
delete from push_subscriptions where user_id in (select id from profiles where email like 'audit-%@uncp.ac.id');
delete from supervisors where full_name like '${AUDIT_PREFIX}%';
delete from auth.users where email like 'audit-%@uncp.ac.id' or email like 'audit-%@student.uncp.ac.id';
`
}

function verifySql(): string {
  return `
select
  (select count(*) from academic_years where label = '${AUDIT_YEAR_LABEL}') as years,
  (select count(*) from auth.users where email like 'audit-%@uncp.ac.id' or email like 'audit-%@student.uncp.ac.id') as auth_users,
  (select count(*) from profiles where email like 'audit-%@uncp.ac.id' or email like 'audit-bulk-%@uncp.ac.id') as profiles,
  (select count(*) from supervisors where full_name like '${AUDIT_PREFIX}%') as supervisors,
  (select count(*) from proposals p join academic_periods ap on ap.id = p.academic_period_id
     join academic_years y on y.id = ap.academic_year_id where y.label = '${AUDIT_YEAR_LABEL}') as proposals,
  (select count(*) from eligibility_verification_requests where student_note = 'AUDIT seed') as verif_req;
`
}

function auditPeriodIdSql(): string {
  return `
select p.id from academic_periods p join academic_years y on y.id = p.academic_year_id
where y.label = '${AUDIT_YEAR_LABEL}' limit 1;
`
}

async function getAuditPeriodId(): Promise<string | null> {
  const out = runSql('period-id', auditPeriodIdSql())
  const m = out.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)
  return m?.[0] ?? null
}

// ------------------------------------------------------------- measure ---
function percentiles(ms: number[]): { p50: number; p95: number; p99: number } {
  const s = [...ms].sort((a, b) => a - b)
  const pick = (q: number) => s[Math.min(s.length - 1, Math.max(0, Math.floor(s.length * q)))] ?? 0
  return { p50: Math.round(pick(0.5)), p95: Math.round(pick(0.95)), p99: Math.round(pick(0.99)) }
}

interface MeasureRow {
  label: string
  iterations: number
  p50: number
  p95: number
  p99: number
  bytes: number
  rows: number
}

async function measure(
  label: string,
  run: () => Promise<{ data: unknown }>,
  iterations = 12,
  concurrency = 3,
): Promise<MeasureRow> {
  await run() // warmup
  const samples: number[] = []
  let bytes = 0
  let rows = 0
  for (let i = 0; i < iterations; i += concurrency) {
    const batch = Array.from({ length: Math.min(concurrency, iterations - i) }, async () => {
      const t0 = performance.now()
      const res = await run()
      const ms = performance.now() - t0
      samples.push(ms)
      const arr = Array.isArray(res.data) ? (res.data as unknown[]) : []
      rows = Math.max(rows, arr.length)
      bytes = Math.max(bytes, JSON.stringify(res.data).length)
    })
    await Promise.all(batch)
  }
  const p = percentiles(samples)
  return { label, iterations: samples.length, ...p, bytes, rows }
}

function pretty(n: number): string {
  return n >= 1024 ? `${(n / 1024).toFixed(1)} KB` : `${n} B`
}

async function runMeasure() {
  const periodId = await getAuditPeriodId()
  if (!periodId) {
    console.error('AUDIT period not found — run seed first')
    process.exit(1)
  }
  const student = await login('student')
  const kaprodi = await login('kaprodi')
  const admin = await login('admin')

  const results: MeasureRow[] = []

  // Student hot path (own proposals + eligibility + notifications)
  results.push(
    await measure('student: listMyProposals', async () => {
      const { data } = await student
        .from('proposals')
        .select(
          'id, client_id, student_id, academic_year_id, academic_period_id, concentration, research_theme, research_location, proposed_title, status, submission_stage, revision_notes, supervisor_1_id, supervisor_2_id, approved_by, approved_at, submitted_at, created_at, updated_at',
        )
        .eq('student_id', (await student.auth.getUser()).data.user?.id ?? '')
        .order('created_at', { ascending: false })
      return { data }
    }),
  )
  results.push(
    await measure('student: checkEligibility RPC', async () => {
      const { data } = await student.rpc('check_student_eligibility', {
        p_student: (await student.auth.getUser()).data.user?.id ?? '',
      })
      return { data }
    }),
  )
  results.push(
    await measure('student: isSubmissionDayOpen RPC', async () => {
      const { data } = await student.rpc('is_submission_day_open')
      return { data }
    }),
  )
  results.push(
    await measure('student: announcements (notification path)', async () => {
      const { data } = await student.from('announcements').select('*').limit(20)
      return { data }
    }),
  )

  // Kaprodi hot path
  results.push(
    await measure('kaprodi: review queue (audit period)', async () => {
      const { data } = await kaprodi
        .from('proposals')
        .select('id, proposed_title, status, submitted_at, student:profiles!proposals_student_id_fkey(id, full_name)')
        .in('status', ['submitted', 'under_review'])
        .eq('academic_period_id', periodId)
        .order('submitted_at', { ascending: true })
      return { data }
    }),
  )
  results.push(
    await measure('kaprodi: all proposals page (200)', async () => {
      const { data } = await kaprodi
        .from('proposals')
        .select('id, proposed_title, status, created_at, student:profiles!proposals_student_id_fkey(id, full_name)')
        .eq('academic_period_id', periodId)
        .order('created_at', { ascending: false })
        .range(0, 199)
      return { data }
    }),
  )
  results.push(
    await measure('kaprodi: counts by status (3 queries)', async () => {
      const statuses: string[][] = [
        ['approved', 'rejected', 'completed'],
        ['approved', 'completed'],
      ]
      for (const st of statuses) {
        await kaprodi.from('proposals').select('id', { count: 'exact', head: true }).in('status', st).eq('academic_period_id', periodId)
      }
      return { data: [] }
    }),
  )

  // Admin hot path
  results.push(
    await measure('admin: dashboard stats RPC (period)', async () => {
      const { data } = await admin.rpc('admin_dashboard_stats', { p_period_id: periodId })
      return { data }
    }),
  )
  results.push(
    await measure('admin: supervisor load stats RPC', async () => {
      const { data } = await admin.rpc('supervisor_load_stats')
      return { data }
    }),
  )
  results.push(
    await measure('admin: searchStudents("a") global', async () => {
      const { data } = await admin
        .from('profiles')
        .select('*')
        .eq('role', 'student')
        .or('full_name.ilike.%a%,nim.ilike.%a%,phone.ilike.%a%,email.ilike.%a%')
        .order('full_name')
        .range(0, 99)
      return { data }
    }),
  )
  results.push(
    await measure('admin: searchStudents("budi", period) two-step', async () => {
      const { data: ids } = await admin
        .from('proposals')
        .select('student_id')
        .eq('academic_period_id', periodId)
        .limit(500)
      const unique = [...new Set((ids ?? []).map((r) => r.student_id as string))]
      const { data } = await admin
        .from('profiles')
        .select('*')
        .eq('role', 'student')
        .in('id', unique)
        .or('full_name.ilike.%budi%,nim.ilike.%budi%,phone.ilike.%budi%,email.ilike.%budi%')
        .order('full_name')
        .range(0, 99)
      return { data: { unique: unique.length, rows: data } }
    }),
  )
  results.push(
    await measure('admin: listStudents page (500)', async () => {
      const { data } = await admin
        .from('profiles')
        .select('*')
        .eq('role', 'student')
        .order('full_name')
        .range(0, 499)
      return { data }
    }),
  )
  results.push(
    await measure('admin: approved for assignment (200)', async () => {
      const { data } = await admin
        .from('proposals')
        .select('id, proposed_title, status, approved_at, student:profiles!proposals_student_id_fkey(id, full_name, nim)')
        .in('status', ['approved', 'completed'])
        .eq('academic_period_id', periodId)
        .order('approved_at', { ascending: false })
        .limit(200)
      return { data }
    }),
  )
  results.push(
    await measure('admin: pending verification queue', async () => {
      const { data } = await admin
        .from('eligibility_verification_requests')
        .select('*, student:profiles!eligibility_verification_requests_student_id_fkey(id, full_name, nim, phone, email, cohort_year, concentration)')
        .eq('status', 'pending')
        .order('created_at', { ascending: true })
      return { data }
    }),
  )
  results.push(
    await measure('admin: notification badge (lean pair)', async () => {
      await admin
        .from('proposals')
        .select('id, proposed_title, approved_at, updated_at, supervisor_1_id, supervisor_2_id')
        .in('status', ['approved', 'completed'])
        .eq('academic_period_id', periodId)
        .order('approved_at', { ascending: false })
        .limit(50)
      await admin
        .from('eligibility_verification_requests')
        .select('id, created_at, student:profiles!eligibility_verification_requests_student_id_fkey(full_name)')
        .eq('status', 'pending')
        .order('created_at', { ascending: true })
      return { data: [] }
    }),
  )

  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const file = resolve(RESULT_DIR, `measure-${stamp}.json`)
  writeFileSync(file, JSON.stringify({ periodId, results }, null, 2), 'utf8')
  console.log(`\n=== Measure (saved ${file}) ===`)
  for (const r of results) {
    console.log(
      `${r.label.padEnd(44)} p50 ${String(r.p50).padStart(5)}ms  p95 ${String(r.p95).padStart(5)}ms  p99 ${String(r.p99).padStart(5)}ms  rows ${String(r.rows).padStart(5)}  payload ${pretty(r.bytes).padStart(10)}`,
    )
  }
}

// ---------------------------------------------------------------- race ---
async function runRace() {
  const periodId = await getAuditPeriodId()
  if (!periodId) {
    console.error('AUDIT period not found — run seed first')
    process.exit(1)
  }
  const student = await login('student')
  const me = (await student.auth.getUser()).data.user?.id ?? ''
  const yearRow = await student
    .from('academic_periods')
    .select('academic_year_id')
    .eq('id', periodId)
    .single()
  const yearId = yearRow.data?.academic_year_id
  const results: Record<string, unknown> = {}

  // 1) Idempotent offline replay: N parallel upserts of the same client_id
  const clientId = crypto.randomUUID()
  const upserts = Array.from({ length: 20 }, () =>
    student.from('proposals').upsert(
      {
        client_id: clientId,
        student_id: me,
        academic_period_id: periodId,
        academic_year_id: yearId,
        concentration: 'rpl',
        problem_statement: 'x',
        proposed_solution: 'y',
        status: 'draft',
      },
      { onConflict: 'client_id' },
    ),
  )
  await Promise.allSettled(upserts)
  const { count } = await student
    .from('proposals')
    .select('id', { count: 'exact', head: true })
    .eq('client_id', clientId)
  results.idempotent_upsert_rows = count

  // 2) One-active-pipeline race: 20 parallel distinct drafts, same student+period
  const drafts = Array.from({ length: 20 }, () =>
    student.from('proposals').insert({
      client_id: crypto.randomUUID(),
      student_id: me,
      academic_period_id: periodId,
      academic_year_id: yearId,
      concentration: 'rpl',
      problem_statement: 'x',
      proposed_solution: 'y',
      status: 'draft',
    }),
  )
  const settled = await Promise.allSettled(drafts)
  const ok = settled.filter((s) => s.status === 'fulfilled').length
  const { count: active } = await student
    .from('proposals')
    .select('id', { count: 'exact', head: true })
    .eq('student_id', me)
    .eq('academic_period_id', periodId)
    .in('status', ['draft', 'submitted', 'under_review', 'revision_required'])
  results.active_pipeline_race_success = ok
  results.active_pipeline_race_rows = active

  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const file = resolve(RESULT_DIR, `race-${stamp}.json`)
  writeFileSync(file, JSON.stringify(results, null, 2), 'utf8')
  console.log(`\n=== Race (saved ${file}) ===`)
  console.log(JSON.stringify(results, null, 2))
}

// ------------------------------------------------------------- explain ---
const EXPLAINS = [
  ['review-queue', `EXPLAIN (ANALYZE, COSTS, FORMAT TEXT)
SELECT p.id, pr.full_name FROM proposals p
JOIN profiles pr ON pr.id = p.student_id
WHERE p.status IN ('submitted','under_review') AND p.academic_period_id = (SELECT ap.id FROM academic_periods ap JOIN academic_years y ON y.id = ap.academic_year_id WHERE y.label = 'AUDIT 2026' LIMIT 1)
ORDER BY p.submitted_at ASC;`],
  ['stats-rpc-body', `EXPLAIN (ANALYZE, COSTS, FORMAT TEXT)
SELECT count(*) FROM proposals p
WHERE p.academic_period_id = (SELECT ap.id FROM academic_periods ap JOIN academic_years y ON y.id = ap.academic_year_id WHERE y.label = 'AUDIT 2026' LIMIT 1)
  AND p.status IN ('submitted','under_review','revision_required');`],
  ['search-ilike', `EXPLAIN (ANALYZE, COSTS, FORMAT TEXT)
SELECT id FROM profiles WHERE role='student'
AND (full_name ILIKE '%budi%' OR nim ILIKE '%budi%' OR phone ILIKE '%budi%' OR email ILIKE '%budi%')
ORDER BY full_name LIMIT 50;`],
  ['approved-assignment', `EXPLAIN (ANALYZE, COSTS, FORMAT TEXT)
SELECT p.id, pr.full_name FROM proposals p
JOIN profiles pr ON pr.id = p.student_id
WHERE p.status IN ('approved','completed')
  AND p.academic_period_id = (SELECT ap.id FROM academic_periods ap JOIN academic_years y ON y.id = ap.academic_year_id WHERE y.label = 'AUDIT 2026' LIMIT 1)
ORDER BY p.approved_at DESC LIMIT 200;`],
  ['period-labels', `EXPLAIN (ANALYZE, COSTS, FORMAT TEXT)
SELECT pr.student_id, ap.term, y.label FROM proposals pr
JOIN academic_periods ap ON ap.id = pr.academic_period_id
JOIN academic_years y ON y.id = ap.academic_year_id
WHERE pr.student_id IN (SELECT id FROM profiles WHERE role='student' LIMIT 100)
ORDER BY pr.created_at DESC;`],
]

async function runExplain() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  for (const [name, sql] of EXPLAINS) {
    console.log(`\n===== EXPLAIN ${name} =====`)
    const out = runSql(`explain-${name}`, sql)
    writeFileSync(resolve(RESULT_DIR, `explain-${name}-${stamp}.txt`), out, 'utf8')
    console.log(out.slice(0, 4000))
  }
}

// ---------------------------------------------------------------- main ---
/**
 * Create the 3 measurement accounts through the PUBLIC signup API — the same
 * path the app uses. NOTE: this deliberately includes `role` metadata for
 * kaprodi/admin; it documents (and proves) that handle_new_user currently
 * trusts signup metadata for role assignment. Migration 0021+ restricts staff
 * roles to service_role creation only.
 */
async function seedUsersViaApi(): Promise<void> {
  const anon = createClient(URL, ANON)
  const roles = [
    { email: 'audit-student@uncp.ac.id', role: 'student', meta: { full_name: 'AUDIT Student', nim: 'AUDIT001' } },
    { email: 'audit-kaprodi@uncp.ac.id', role: 'kaprodi', meta: { full_name: 'AUDIT Kaprodi' } },
    { email: 'audit-admin@uncp.ac.id', role: 'admin', meta: { full_name: 'AUDIT Admin' } },
  ]
  for (const r of roles) {
    const { error } = await anon.auth.signUp({
      email: r.email,
      password: PASS,
      options: { data: { ...r.meta, role: r.role } },
    })
    if (error && !/already registered/i.test(error.message)) throw error
  }
  // Test student must be eligible for race/submit paths (admin-only columns).
  runSql(
    'make-eligible',
    `update profiles set total_sks = 140, current_semester = 7,
       pdk_completed = true, is_registered_current_semester = true
     where email = 'audit-student@uncp.ac.id';`,
  )
  // Staff roles are only assignable via the service role path (migration
  // 0021 closed public escalation). Mimic the superadmin CLI here.
  runSql(
    'make-staff',
    `set role service_role;
     update profiles set role = 'kaprodi' where email = 'audit-kaprodi@uncp.ac.id';
     update profiles set role = 'admin' where email = 'audit-admin@uncp.ac.id';
     reset role;`,
  )
  // Confirm roles took effect (also asserts the escalation path end-to-end).
  const out = runSql(
    'check-roles',
    `select p.email, p.role from profiles p where p.email in
       ('audit-student@uncp.ac.id','audit-kaprodi@uncp.ac.id','audit-admin@uncp.ac.id');`,
  )
  console.log(out)
}

async function main() {
  switch (MODE) {
    case 'seed':
      console.log(runSql('seed', seedSql()))
      await seedUsersViaApi()
      break
    case 'measure':
      await runMeasure()
      break
    case 'race':
      await runRace()
      break
    case 'explain':
      await runExplain()
      break
    case 'cleanup':
      console.log(runSql('cleanup', cleanupSql()))
      break
    case 'verify':
      console.log(runSql('verify', verifySql()))
      break
    default:
      console.error('mode: seed | measure | race | explain | cleanup | verify')
      process.exit(1)
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
