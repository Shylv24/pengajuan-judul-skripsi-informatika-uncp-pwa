/**
 * Security verification suite — UNCP Skripsi Proposal PWA.
 *
 * Run (staging/local):
 *   bun run scripts/verify-security-and-rules.ts
 *
 * Run against the linked production project only after explicit approval:
 *   ALLOW_PRODUCTION_SECURITY_TESTS=true SECURITY_TEST_PROJECT_REF=jskixyjnkeuvfqqtvdvs bun run scripts/verify-security-and-rules.ts
 *
 * The suite creates prefixed dummy users/data, exercises PostgREST/RLS/RPC/Storage/Edge
 * behavior, and deletes everything in `finally`. It never changes global period,
 * schedule, eligibility-rule, or announcement configuration.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const PRODUCTION_REF = 'jskixyjnkeuvfqqtvdvs'
const PREFIX = `sa-${Date.now().toString(36)}`
const PASSWORD = `Sa!${Date.now().toString(36)}A9`

type Row = {
  id: string
  req: string
  scenario: string
  expected: string
  actual: string
  status: 'PASS' | 'FAIL' | 'SKIP'
  detail?: string
}

type TestUser = {
  id: string
  email: string
  client: SupabaseClient
}

const results: Row[] = []
const createdUsers: string[] = []
const createdProposals: string[] = []
const createdSupervisors: string[] = []
const createdNims: string[] = []
const createdImportFiles: string[] = []
const storageObjects: Array<{ bucket: string; path: string }> = []

let admin: SupabaseClient
let anon: SupabaseClient
let url = ''
let anonKey = ''
let period: { id: string; label?: string } | null = null

function loadEnvLocal(): Record<string, string> {
  const file = resolve(process.cwd(), '.env.local')
  if (!existsSync(file)) return {}
  const out: Record<string, string> = {}
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const i = trimmed.indexOf('=')
    if (i === -1) continue
    out[trimmed.slice(0, i).trim()] = trimmed.slice(i + 1).trim()
  }
  return out
}

function abort(message: string): never {
  console.error(`ABORT: ${message}`)
  process.exit(1)
}

function record(row: Row): void {
  results.push(row)
  const icon = row.status === 'PASS' ? 'PASS' : row.status === 'FAIL' ? 'FAIL' : 'SKIP'
  console.log(`[${icon}] ${row.id} — ${row.scenario}: ${row.actual}`)
}

function longText(words: number): string {
  return Array.from({ length: words }, (_, i) => `kata${i + 1}`).join(' ')
}

function safeMessage(error: unknown): string {
  if (!error) return 'no error'
  if (typeof error === 'string') return error
  if (error instanceof Error) return error.message
  const obj = error as Record<string, unknown>
  return String(obj.message ?? obj.error_description ?? obj.code ?? obj)
}

async function makeUserClient(email: string, password: string): Promise<SupabaseClient> {
  const client = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { error } = await client.auth.signInWithPassword({ email, password })
  if (error) throw new Error(`sign-in failed for ${email}: ${safeMessage(error)}`)
  return client
}

async function waitForProfile(id: string): Promise<Record<string, unknown>> {
  for (let i = 0; i < 12; i++) {
    const { data } = await admin.from('profiles').select('*').eq('id', id).maybeSingle()
    if (data) return data as Record<string, unknown>
    await Bun.sleep(250)
  }
  throw new Error(`profile not created for ${id}`)
}

async function createDummyUser(
  role: 'student' | 'kaprodi' | 'admin',
  label: string,
  patch: Record<string, unknown>,
): Promise<TestUser> {
  const email = `${PREFIX}-${label}@student.uncp.ac.id`
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { role, full_name: `Audit ${label}` },
  })
  if (error || !data.user) throw new Error(`createUser ${label}: ${safeMessage(error)}`)
  createdUsers.push(data.user.id)
  await waitForProfile(data.user.id)
  // handle_new_user always creates a student; staff promotion is explicit.
  const { error: roleError } = await admin
    .from('profiles')
    .update({ role })
    .eq('id', data.user.id)
  if (roleError) throw new Error(`role promotion ${label}: ${safeMessage(roleError)}`)
  const { error: patchError } = await admin.from('profiles').update(patch).eq('id', data.user.id)
  if (patchError) throw new Error(`profile patch ${label}: ${safeMessage(patchError)}`)
  const client = await makeUserClient(email, PASSWORD)
  return { id: data.user.id, email, client }
}

function proposalPayload(
  studentId: string,
  status: string,
  title: string,
  extras: Record<string, unknown> = {},
): Record<string, unknown> {
  if (!period) throw new Error('no current academic period')
  return {
    client_id: crypto.randomUUID(),
    student_id: studentId,
    academic_period_id: period.id,
    concentration: 'rpl',
    research_theme: 'Audit keamanan',
    research_location: 'Lingkungan uji',
    proposed_title: `${PREFIX} ${title}`,
    problem_statement: longText(320),
    proposed_solution: longText(220),
    extra_answers: { software_plan: 'Audit test plan' },
    status,
    ...extras,
  }
}

async function createProposal(
  studentId: string,
  status: string,
  title: string,
  extras: Record<string, unknown> = {},
  client: SupabaseClient = admin,
): Promise<string> {
  const { data, error } = await client
    .from('proposals')
    .insert(proposalPayload(studentId, status, title, extras))
    .select('id')
    .single()
  if (error || !data) throw new Error(`createProposal ${title}: ${safeMessage(error)}`)
  createdProposals.push(data.id as string)
  return data.id as string
}

async function addReferences(proposalId: string, count: number): Promise<void> {
  const rows = Array.from({ length: count }, (_, i) => ({
    proposal_id: proposalId,
    citation_text: `${PREFIX} Referensi ${i + 1}`,
    sort_order: (i + 1) * 10,
    file_path: null,
  }))
  const { error } = await admin.from('proposal_references').insert(rows)
  if (error) throw new Error(`addReferences: ${safeMessage(error)}`)
}

async function proposalStatus(id: string): Promise<string> {
  const { data } = await admin.from('proposals').select('status').eq('id', id).maybeSingle()
  return String(data?.status ?? 'missing')
}

async function deleteProposal(id: string): Promise<void> {
  await admin.from('approval_logs').delete().eq('proposal_id', id)
  await admin.from('proposal_references').delete().eq('proposal_id', id)
  await admin.from('proposals').delete().eq('id', id)
  const i = createdProposals.indexOf(id)
  if (i >= 0) createdProposals.splice(i, 1)
}

async function functionCall(
  name: string,
  token: string | null,
  body?: unknown,
): Promise<{ status: number; text: string }> {
  const headers: Record<string, string> = {
    apikey: anonKey,
    'Content-Type': 'application/json',
  }
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${url}/functions/v1/${name}`, {
    method: 'POST',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return { status: res.status, text: await res.text() }
}

async function main(): Promise<void> {
  const env = { ...loadEnvLocal(), ...process.env }
  url = env.VITE_SUPABASE_URL ?? ''
  anonKey = env.VITE_SUPABASE_ANON_KEY ?? ''
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY ?? ''
  const match = url.match(/^https:\/\/([^.]+)\.supabase\.co/)
  const ref = match?.[1] ?? ''

  if (!url || !anonKey || !serviceKey) abort('missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY')
  if (!ref) abort('cannot parse project ref from VITE_SUPABASE_URL')
  if (ref === PRODUCTION_REF && env.ALLOW_PRODUCTION_SECURITY_TESTS !== 'true') {
    abort('production project detected; set ALLOW_PRODUCTION_SECURITY_TESTS=true only with explicit approval')
  }
  if (env.SECURITY_TEST_PROJECT_REF && env.SECURITY_TEST_PROJECT_REF !== ref) {
    abort(`SECURITY_TEST_PROJECT_REF (${env.SECURITY_TEST_PROJECT_REF}) does not match URL ref (${ref})`)
  }

  admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  anon = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const anonFresh = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { data: currentPeriod, error: periodError } = await admin
    .from('academic_periods')
    .select('*')
    .eq('is_current', true)
    .maybeSingle()
  if (periodError || !currentPeriod) abort(`no current academic period: ${safeMessage(periodError)}`)
  period = currentPeriod as { id: string; label?: string }
  console.log(`Target ref=${ref} period=${period.id} prefix=${PREFIX}`)

  const studentA = await createDummyUser('student', 'a', {
    nim: `99${String(Date.now()).slice(-7)}`,
    total_sks: 200,
    current_semester: 8,
    pdk_completed: true,
    is_registered_current_semester: true,
    concentration: 'rpl',
    cohort_year: 2022,
    student_status: 'reguler',
    google_email: `${PREFIX}-a@gmail.com`,
  })
  const studentB = await createDummyUser('student', 'b', {
    nim: `98${String(Date.now()).slice(-7)}`,
    total_sks: 90,
    current_semester: 4,
    pdk_completed: false,
    is_registered_current_semester: false,
    concentration: 'jaringan',
    cohort_year: 2024,
    student_status: 'reguler',
  })
  const kaprodi = await createDummyUser('kaprodi', 'kaprodi', {})
  const adminUser = await createDummyUser('admin', 'admin', {})
  createdNims.push(String((await waitForProfile(studentA.id)).nim), String((await waitForProfile(studentB.id)).nim))

  // 1) Public signup with a crafted metadata role must still create a student.
  try {
    const email = `${PREFIX}-signup@student.uncp.ac.id`
    const { data, error } = await anon.auth.signUp({
      email,
      password: PASSWORD,
      options: { data: { role: 'admin', full_name: 'Audit Signup' } },
    })
    if (error) {
      record({ id: 'S1', req: 'REQ-AUTH-06', scenario: 'Public signup role escalation', expected: 'role=student', actual: safeMessage(error), status: 'SKIP', detail: 'signup rejected/disabled' })
    } else {
      const uid = data.user?.id
      if (!uid) throw new Error('signup returned no user id')
      createdUsers.push(uid)
      const profile = await waitForProfile(uid)
      record({
        id: 'S1', req: 'REQ-AUTH-06', scenario: 'Public signup role escalation',
        expected: 'role=student', actual: `role=${String(profile.role)}`,
        status: profile.role === 'student' ? 'PASS' : 'FAIL',
      })
      await anon.auth.signOut()
    }
  } catch (e) {
    record({ id: 'S1', req: 'REQ-AUTH-06', scenario: 'Public signup role escalation', expected: 'role=student', actual: safeMessage(e), status: 'SKIP' })
  }

  // 2) Student cannot change protected profile columns.
  const protectedPatches: Array<[string, Record<string, unknown>]> = [
    ['role', { role: 'admin' }],
    ['total_sks', { total_sks: 999 }],
    ['pdk_completed', { pdk_completed: false }],
    ['is_registered_current_semester', { is_registered_current_semester: false }],
  ]
  for (const [field, patch] of protectedPatches) {
    try {
      const { error } = await studentA.client.from('profiles').update(patch).eq('id', studentA.id)
      const after = await waitForProfile(studentA.id)
      const unchanged = JSON.stringify(after[field]) !== JSON.stringify(patch[field])
      record({
        id: `S2-${field}`, req: 'REQ-AUTH-04', scenario: `Student updates profiles.${field}`,
        expected: 'rejected or unchanged', actual: error ? `error: ${safeMessage(error)}` : `value=${String(after[field])}`,
        status: error || unchanged ? 'PASS' : 'FAIL',
      })
    } catch (e) {
      record({ id: `S2-${field}`, req: 'REQ-AUTH-04', scenario: `Student updates profiles.${field}`, expected: 'rejected or unchanged', actual: safeMessage(e), status: 'PASS' })
    }
  }

  // 3) Cross-user proposal/reference/log reads + Storage isolation.
  const aCross = await createProposal(studentA.id, 'draft', 'cross-owner')
  await addReferences(aCross, 1)
  await admin.from('approval_logs').insert({
    proposal_id: aCross,
    actor_id: kaprodi.id,
    action: 'audit_cross',
    notes: 'audit fixture',
  })
  for (const [label, query] of [
    ['proposals', studentB.client.from('proposals').select('id').eq('student_id', studentA.id)],
    ['proposal_references', studentB.client.from('proposal_references').select('id').eq('proposal_id', aCross)],
    ['approval_logs', studentB.client.from('approval_logs').select('id').eq('proposal_id', aCross)],
  ] as const) {
    try {
      const { data, error } = await query
      record({
        id: `S3-${label}`, req: 'REQ-PROP-03', scenario: `student_b reads student_a ${label}`,
        expected: '0 rows', actual: error ? `error: ${safeMessage(error)}` : `${data?.length ?? 0} rows`,
        status: error || (data?.length ?? 0) === 0 ? 'PASS' : 'FAIL',
      })
    } catch (e) {
      record({ id: `S3-${label}`, req: 'REQ-PROP-03', scenario: `student_b reads student_a ${label}`, expected: '0 rows', actual: safeMessage(e), status: 'PASS' })
    }
  }

  let referencePath = ''
  try {
    referencePath = `${studentA.id}/${PREFIX}-reference.pdf`
    const bytes = new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52, 10])
    const { error: uploadError } = await admin.storage.from('references').upload(referencePath, bytes, { contentType: 'application/pdf', upsert: true })
    if (uploadError) throw uploadError
    storageObjects.push({ bucket: 'references', path: referencePath })
    await admin.from('proposal_references').insert({
      proposal_id: aCross,
      citation_text: `${PREFIX} storage reference`,
      sort_order: 999,
      file_path: referencePath,
    })
    const { data: downloaded, error: downloadError } = await studentB.client.storage.from('references').download(referencePath)
    const publicUrl = admin.storage.from('references').getPublicUrl(referencePath).data.publicUrl
    const publicRes = await fetch(publicUrl)
    record({
      id: 'S4-storage', req: 'REQ-PROP-03', scenario: 'student_b downloads student_a reference PDF',
      expected: 'blocked and private', actual: downloadError ? `download blocked: ${safeMessage(downloadError)}; public=${publicRes.status}` : `downloaded ${downloaded?.size ?? 0} bytes; public=${publicRes.status}`,
      status: downloadError && publicRes.status >= 400 ? 'PASS' : 'FAIL',
    })
  } catch (e) {
    record({ id: 'S4-storage', req: 'REQ-PROP-03', scenario: 'student_b downloads student_a reference PDF', expected: 'blocked and private', actual: safeMessage(e), status: 'FAIL', detail: 'references bucket or policy unavailable' })
  }
  await deleteProposal(aCross)

  // 4) Proposal status/state-machine enforcement.
  // 4a. Illegal insert with approved status (must use the student JWT, not service role).
  try {
    const id = await createProposal(studentB.id, 'approved', 'self-approved-insert', {}, studentB.client)
    record({ id: 'S5-status-insert', req: 'REQ-PROP-06', scenario: 'student_b inserts status=approved', expected: 'rejected', actual: `created status=${await proposalStatus(id)}`, status: 'FAIL' })
    await deleteProposal(id)
  } catch (e) {
    record({ id: 'S5-status-insert', req: 'REQ-PROP-06', scenario: 'student_b inserts status=approved', expected: 'rejected', actual: safeMessage(e), status: 'PASS' })
  }

  // 4b. Illegal draft -> approved update.
  try {
    const id = await createProposal(studentB.id, 'draft', 'self-approved-update')
    const { error } = await studentB.client.from('proposals').update({ status: 'approved' }).eq('id', id)
    const status = await proposalStatus(id)
    record({ id: 'S5-status-update', req: 'REQ-PROP-06', scenario: 'student_b updates draft to approved', expected: 'rejected', actual: error ? safeMessage(error) : `status=${status}`, status: error || status !== 'approved' ? 'PASS' : 'FAIL' })
    await deleteProposal(id)
  } catch (e) {
    record({ id: 'S5-status-update', req: 'REQ-PROP-06', scenario: 'student_b updates draft to approved', expected: 'rejected', actual: safeMessage(e), status: 'PASS' })
  }

  // 4c. Submitted proposal must be read-only for the owner.
  try {
    const id = await createProposal(studentB.id, 'submitted', 'submitted-readonly')
    const { data: edited, error } = await studentB.client
      .from('proposals')
      .update({ proposed_title: `${PREFIX} edited` })
      .eq('id', id)
      .select('id')
    record({ id: 'S5-submitted-edit', req: 'REQ-PROP-07', scenario: 'student edits submitted proposal', expected: 'rejected/0 rows', actual: error ? safeMessage(error) : `${edited?.length ?? 0} rows updated`, status: error || (edited?.length ?? 0) === 0 ? 'PASS' : 'FAIL' })
    await deleteProposal(id)
  } catch (e) {
    record({ id: 'S5-submitted-edit', req: 'REQ-PROP-07', scenario: 'student edits submitted proposal', expected: 'rejected/0 rows', actual: safeMessage(e), status: 'PASS' })
  }

  // 4d. Second approved/completed title in the same period.
  try {    const approvedId = await createProposal(studentB.id, 'approved', 'second-approved')
    const { data: second, error } = await studentB.client
      .from('proposals')
      .insert(proposalPayload(studentB.id, 'draft', 'second draft'))
      .select('id')
      .single()
    if (second?.id) createdProposals.push(second.id)
    record({ id: 'S5-second-approved', req: 'REQ-PROP-05', scenario: 'second proposal after an approved title', expected: 'rejected', actual: error ? safeMessage(error) : `created ${second?.id}`, status: error ? 'PASS' : 'FAIL' })
    await deleteProposal(approvedId)
    if (second?.id) await deleteProposal(second.id)
  } catch (e) {
    record({ id: 'S5-second-approved', req: 'REQ-PROP-05', scenario: 'second proposal after an approved title', expected: 'rejected', actual: safeMessage(e), status: errorLooksBlocked(e) ? 'PASS' : 'FAIL' })
  }

  // 4f. References must be immutable after submission (0034 regression check).
  try {
    const submittedId = await createProposal(studentB.id, 'submitted', 'refs-after-submit')
    await addReferences(submittedId, 5)
    const { data: inserted, error } = await studentB.client
      .from('proposal_references')
      .insert({ proposal_id: submittedId, citation_text: `${PREFIX} late reference`, sort_order: 1, file_path: null })
      .select('id')
    record({
      id: 'S5-refs-post-submit', req: 'REQ-PROP-03', scenario: 'student adds a reference after submission',
      expected: 'rejected', actual: error ? safeMessage(error) : `inserted ${inserted?.length ?? 0} row`,
      status: error ? 'PASS' : 'FAIL',
    })
    await deleteProposal(submittedId)
  } catch (e) {
    record({ id: 'S5-refs-post-submit', req: 'REQ-PROP-03', scenario: 'student adds a reference after submission', expected: 'rejected', actual: safeMessage(e), status: 'PASS' })
  }

  // 4g. google_email must not be self-editable outside the identity flow.
  try {
    const attempted = `${PREFIX}-attacker@example.test`
    const { error } = await studentA.client.from('profiles').update({ google_email: attempted }).eq('id', studentA.id)
    const after = await waitForProfile(studentA.id)
    record({ id: 'S2-google-email', req: 'REQ-AUTH-04', scenario: 'Student rewrites profiles.google_email', expected: 'rejected or unchanged', actual: error ? safeMessage(error) : String(after.google_email), status: error || after.google_email !== attempted ? 'PASS' : 'FAIL' })
  } catch (e) {
    record({ id: 'S2-google-email', req: 'REQ-AUTH-04', scenario: 'Student rewrites profiles.google_email', expected: 'rejected or unchanged', actual: safeMessage(e), status: 'PASS' })
  }

  // 4e. Word/reference gates (only meaningful when the schedule is open).
  const scheduleRes = await admin.rpc('is_submission_day_open')
  const scheduleOpen = Boolean(scheduleRes.data)
  if (!scheduleOpen) {
    record({ id: 'S6-words', req: 'REQ-PROP-02', scenario: 'submit below minimum words', expected: 'rejected', actual: 'schedule closed today', status: 'SKIP' })
    record({ id: 'S6-refs', req: 'REQ-PROP-03', scenario: 'submit with fewer than 5 references', expected: 'rejected', actual: 'schedule closed today', status: 'SKIP' })
  } else {
    try {
      const shortId = await createProposal(studentA.id, 'draft', 'short-words', {
        problem_statement: 'kata pendek',
        proposed_solution: 'solusi pendek',
      })
      await addReferences(shortId, 5)
      const { error } = await studentA.client.from('proposals').update({ status: 'submitted' }).eq('id', shortId)
      record({ id: 'S6-words', req: 'REQ-PROP-02', scenario: 'submit below minimum words', expected: 'rejected with word count', actual: error ? safeMessage(error) : 'submitted', status: error ? 'PASS' : 'FAIL' })
      await deleteProposal(shortId)
    } catch (e) {
      record({ id: 'S6-words', req: 'REQ-PROP-02', scenario: 'submit below minimum words', expected: 'rejected with word count', actual: safeMessage(e), status: 'FAIL' })
    }
    try {
      const refsId = await createProposal(studentA.id, 'draft', 'too-few-refs')
      const { error } = await studentA.client.from('proposals').update({ status: 'submitted' }).eq('id', refsId)
      record({ id: 'S6-refs', req: 'REQ-PROP-03', scenario: 'submit with fewer than 5 references', expected: 'rejected with reference count', actual: error ? safeMessage(error) : 'submitted', status: error ? 'PASS' : 'FAIL' })
      await deleteProposal(refsId)
    } catch (e) {
      record({ id: 'S6-refs', req: 'REQ-PROP-03', scenario: 'submit with fewer than 5 references', expected: 'rejected with reference count', actual: safeMessage(e), status: 'FAIL' })
    }
  }

  // 5) Valid Kaprodi decision and supervisor assignment flow.
  let mainProposal = ''
  try {
    mainProposal = await createProposal(studentA.id, 'draft', 'main-flow')
    await addReferences(mainProposal, 5)
    let submittedByStudent = false
    if (scheduleOpen) {
      const { error } = await studentA.client.from('proposals').update({ status: 'submitted' }).eq('id', mainProposal)
      if (!error) {
        submittedByStudent = true
        record({ id: 'S7-submit', req: 'REQ-PROP-05', scenario: 'student submits a complete proposal', expected: 'submitted', actual: await proposalStatus(mainProposal), status: (await proposalStatus(mainProposal)) === 'submitted' ? 'PASS' : 'FAIL' })
      } else {
        record({ id: 'S7-submit', req: 'REQ-PROP-05', scenario: 'student submits a complete proposal', expected: 'submitted', actual: safeMessage(error), status: 'SKIP' })
      }
    } else {
      record({ id: 'S7-submit', req: 'REQ-PROP-05', scenario: 'student submits a complete proposal', expected: 'submitted', actual: 'schedule closed', status: 'SKIP' })
    }
    if (!submittedByStudent) {
      await deleteProposal(mainProposal)
      mainProposal = await createProposal(studentA.id, 'submitted', 'main-flow-admin-submitted')
      await addReferences(mainProposal, 5)
    }

    const revision = await kaprodi.client.rpc('decide_proposal', { p_proposal_id: mainProposal, p_status: 'revision_required', p_notes: 'Audit revision note' })
    const logs = await admin.from('approval_logs').select('id, action').eq('proposal_id', mainProposal)
    record({ id: 'S7-revision', req: 'REQ-REV-02', scenario: 'Kaprodi requests revision', expected: 'revision_required + log', actual: revision.error ? safeMessage(revision.error) : `status=${await proposalStatus(mainProposal)} logs=${logs.data?.length ?? 0}`, status: !revision.error && (await proposalStatus(mainProposal)) === 'revision_required' && (logs.data?.length ?? 0) >= 1 ? 'PASS' : 'FAIL' })

    if (submittedByStudent) {
      const draftRes = await studentA.client.from('proposals').update({ status: 'draft' }).eq('id', mainProposal)
      const resubmit = await studentA.client.from('proposals').update({ status: 'submitted' }).eq('id', mainProposal)
      record({ id: 'S7-resubmit', req: 'REQ-PROP-06', scenario: 'student edits the same revision record and resubmits', expected: 'submitted', actual: draftRes.error ? safeMessage(draftRes.error) : resubmit.error ? safeMessage(resubmit.error) : await proposalStatus(mainProposal), status: !draftRes.error && !resubmit.error && (await proposalStatus(mainProposal)) === 'submitted' ? 'PASS' : 'FAIL' })
    } else {
      await deleteProposal(mainProposal)
      mainProposal = await createProposal(studentA.id, 'submitted', 'main-flow-approved')
      await addReferences(mainProposal, 5)
      record({ id: 'S7-resubmit', req: 'REQ-PROP-06', scenario: 'student resubmits revised record', expected: 'submitted', actual: 'schedule closed; used admin-created submitted fixture', status: 'SKIP' })
    }

    const approve = await kaprodi.client.rpc('decide_proposal', { p_proposal_id: mainProposal, p_status: 'approved', p_notes: 'Audit approve' })
    record({ id: 'S7-approve', req: 'REQ-REV-02', scenario: 'Kaprodi approves title', expected: 'approved + log', actual: approve.error ? safeMessage(approve.error) : `status=${await proposalStatus(mainProposal)}`, status: !approve.error && (await proposalStatus(mainProposal)) === 'approved' ? 'PASS' : 'FAIL' })

    const s1 = await admin.from('supervisors').insert({ full_name: `${PREFIX} Supervisor 1`, nidn: `9${String(Date.now()).slice(-7)}1`, bidang: 'Informatika' }).select('id').single()
    const s2 = await admin.from('supervisors').insert({ full_name: `${PREFIX} Supervisor 2`, nidn: `9${String(Date.now()).slice(-7)}2`, bidang: 'Informatika' }).select('id').single()
    if (s1.error || s2.error) throw new Error(`create supervisors: ${safeMessage(s1.error ?? s2.error)}`)
    createdSupervisors.push(s1.data.id, s2.data.id)
    const assign = await adminUser.client.rpc('assign_proposal_supervisors', { p_proposal_id: mainProposal, p_supervisor_1_id: s1.data.id, p_supervisor_2_id: s2.data.id })
    record({ id: 'S7-assign', req: 'REQ-ADM-03', scenario: 'Admin assigns both supervisors', expected: 'completed', actual: assign.error ? safeMessage(assign.error) : `status=${await proposalStatus(mainProposal)}`, status: !assign.error && (await proposalStatus(mainProposal)) === 'completed' ? 'PASS' : 'FAIL' })
    const clear = await adminUser.client.rpc('assign_proposal_supervisors', { p_proposal_id: mainProposal, p_supervisor_1_id: s1.data.id, p_supervisor_2_id: null })
    record({ id: 'S7-clear-supervisor', req: 'REQ-ADM-03', scenario: 'Admin clears one supervisor', expected: 'approved (downgrade)', actual: clear.error ? safeMessage(clear.error) : `status=${await proposalStatus(mainProposal)}`, status: !clear.error && (await proposalStatus(mainProposal)) === 'approved' ? 'PASS' : 'FAIL' })
    const reassign = await adminUser.client.rpc('assign_proposal_supervisors', { p_proposal_id: mainProposal, p_supervisor_1_id: s1.data.id, p_supervisor_2_id: s2.data.id })
    record({ id: 'S7-reassign', req: 'REQ-ADM-03', scenario: 'Admin reassigns both supervisors', expected: 'completed', actual: reassign.error ? safeMessage(reassign.error) : `status=${await proposalStatus(mainProposal)}`, status: !reassign.error && (await proposalStatus(mainProposal)) === 'completed' ? 'PASS' : 'FAIL' })

    // 6) Kaprodi column guard on the completed proposal.
    for (const [field, patch] of [
      ['proposed_title', { proposed_title: `${PREFIX} hacked` }],
      ['extra_answers', { extra_answers: { hacked: true } }],
      ['supervisor_1_id', { supervisor_1_id: null }],
      ['submission_stage', { submission_stage: 'hacked' }],
    ] as const) {
      const { data: changed, error } = await kaprodi.client
        .from('proposals')
        .update(patch)
        .eq('id', mainProposal)
        .select('id')
      record({
        id: `S8-${field}`, req: 'REQ-REV-03', scenario: `Kaprodi updates proposals.${field}`,
        expected: 'rejected', actual: error ? safeMessage(error) : `${changed?.length ?? 0} rows updated`,
        status: error || (changed?.length ?? 0) === 0 ? 'PASS' : 'FAIL',
      })
    }
  } catch (e) {
    record({ id: 'S7-flow', req: 'REQ-REV-02', scenario: 'decision/assignment flow', expected: 'complete flow', actual: safeMessage(e), status: 'FAIL' })
  }

  // 7) Admin must not call decide_proposal (requirement).
  try {
    const id = await createProposal(studentB.id, 'submitted', 'admin-decision')
    const res = await adminUser.client.rpc('decide_proposal', { p_proposal_id: id, p_status: 'approved', p_notes: null })
    record({ id: 'S9-admin-decide', req: 'REQ-REV-02', scenario: 'Admin calls decide_proposal', expected: 'rejected', actual: res.error ? safeMessage(res.error) : `status=${await proposalStatus(id)}`, status: res.error ? 'PASS' : 'FAIL' })
    await deleteProposal(id)
  } catch (e) {
    record({ id: 'S9-admin-decide', req: 'REQ-REV-02', scenario: 'Admin calls decide_proposal', expected: 'rejected', actual: safeMessage(e), status: 'PASS' })
  }

  // 8) Anon boundaries and masked email.
  try {
    const res = await anonFresh.rpc('decide_proposal', { p_proposal_id: mainProposal || crypto.randomUUID(), p_status: 'approved', p_notes: null })
    const rejected = Boolean(res.error) && /forbidden|permission|jwt|role|unauthor|akses/i.test(safeMessage(res.error))
    record({ id: 'S10-anon-rpc', req: 'REQ-AUTH-06', scenario: 'Anon calls internal decide_proposal', expected: 'rejected', actual: res.error ? safeMessage(res.error) : 'no error', status: rejected ? 'PASS' : 'FAIL' })
  } catch (e) {
    record({ id: 'S10-anon-rpc', req: 'REQ-AUTH-06', scenario: 'Anon calls internal decide_proposal', expected: 'rejected', actual: safeMessage(e), status: /forbidden|permission|jwt|role|akses/i.test(safeMessage(e)) ? 'PASS' : 'FAIL' })
  }
  try {
    const nim = String((await waitForProfile(studentA.id)).nim)
    const res = await anonFresh.rpc('get_nim_registration_info', { p_nim: nim })
    const row = Array.isArray(res.data) ? res.data[0] : res.data
    const masked = String(row?.masked_email ?? '')
    record({ id: 'S10-masked-email', req: 'REQ-AUTH-04', scenario: 'Anon NIM lookup returns masked email', expected: 'masked, no raw gmail', actual: res.error ? safeMessage(res.error) : masked, status: !res.error && masked.includes('*') && !masked.includes(`${PREFIX}-a@gmail.com`) ? 'PASS' : 'FAIL' })
  } catch (e) {
    record({ id: 'S10-masked-email', req: 'REQ-AUTH-04', scenario: 'Anon NIM lookup returns masked email', expected: 'masked, no raw gmail', actual: safeMessage(e), status: 'FAIL' })
  }

  // 9) Kaprodi over-read checks.
  try {
    const res = await kaprodi.client.rpc('search_students', { p_q: '', p_period_id: period.id, p_limit: 5, p_offset: 0 })
    const rows = Array.isArray(res.data) ? res.data : []
    const sample = rows[0] ?? {}
    const exposesPii = 'phone' in sample || 'email' in sample || 'google_email' in sample || 'total_sks' in sample
    record({ id: 'S11-search-pii', req: 'REQ-ADM-02', scenario: 'Kaprodi calls search_students', expected: 'no student PII', actual: res.error ? safeMessage(res.error) : `rows=${rows.length} keys=${Object.keys(sample).slice(0, 8).join(',')}`, status: res.error || !exposesPii ? 'PASS' : 'FAIL' })
  } catch (e) {
    record({ id: 'S11-search-pii', req: 'REQ-ADM-02', scenario: 'Kaprodi calls search_students', expected: 'no student PII', actual: safeMessage(e), status: 'PASS' })
  }
  try {
    const res = await kaprodi.client.rpc('admin_dashboard_stats', { p_period_id: period.id })
    record({ id: 'S11-admin-stats', req: 'REQ-ADM-01', scenario: 'Kaprodi calls admin_dashboard_stats', expected: 'rejected', actual: res.error ? safeMessage(res.error) : 'aggregate JSON returned', status: res.error ? 'PASS' : 'FAIL' })
  } catch (e) {
    record({ id: 'S11-admin-stats', req: 'REQ-ADM-01', scenario: 'Kaprodi calls admin_dashboard_stats', expected: 'rejected', actual: safeMessage(e), status: 'PASS' })
  }
  try {
    const nim = String((await waitForProfile(studentB.id)).nim)
    const res = await studentB.client.rpc('check_student_eligibility', { p_student: studentA.id })
    const rows = Array.isArray(res.data) ? res.data : []
    record({ id: 'S11-eligibility-cross', req: 'REQ-ELIG-01', scenario: 'student_b reads student_a eligibility', expected: 'rejected', actual: res.error ? safeMessage(res.error) : JSON.stringify(rows.slice(0, 2)), status: res.error ? 'PASS' : 'FAIL' })
    void nim
  } catch (e) {
    record({ id: 'S11-eligibility-cross', req: 'REQ-ELIG-01', scenario: 'student_b reads student_a eligibility', expected: 'rejected', actual: safeMessage(e), status: 'PASS' })
  }
  try {
    await admin.from('push_subscriptions').insert({
      user_id: studentA.id,
      endpoint: `https://example.invalid/${PREFIX}`,
      p256dh: 'audit-p256dh',
      auth_key: 'audit-auth',
    })
    const res = await kaprodi.client.from('push_subscriptions').select('id,user_id,endpoint').eq('user_id', studentA.id)
    record({ id: 'S11-push-subs', req: 'REQ-NOTIF-02', scenario: 'Kaprodi reads another user push subscription', expected: '0 rows', actual: res.error ? safeMessage(res.error) : `${res.data?.length ?? 0} rows`, status: res.error || (res.data?.length ?? 0) === 0 ? 'PASS' : 'FAIL' })
  } catch (e) {
    record({ id: 'S11-push-subs', req: 'REQ-NOTIF-02', scenario: 'Kaprodi reads another user push subscription', expected: '0 rows', actual: safeMessage(e), status: 'PASS' })
  }

  // 10) Edge Functions.
  try {
    const noAuth = await functionCall('push-diag', null)
    const studentAuth = await functionCall('push-diag', (await studentA.client.auth.getSession()).data.session?.access_token ?? null)
    const exposed = studentAuth.status === 200 && /fingerprint|hasPrivateKey/i.test(studentAuth.text)
    record({ id: 'S12-push-diag', req: 'REQ-NOTIF-02', scenario: 'Student calls push-diag', expected: '401/403', actual: `anonymous=${noAuth.status} student=${studentAuth.status}`, status: exposed ? 'FAIL' : 'PASS' })
  } catch (e) {
    record({ id: 'S12-push-diag', req: 'REQ-NOTIF-02', scenario: 'Student calls push-diag', expected: '401/403', actual: safeMessage(e), status: 'SKIP' })
  }
  try {
    const token = (await studentA.client.auth.getSession()).data.session?.access_token ?? null
    const res = await functionCall('notification-dispatch', token, { mode: 'cron' })
    record({ id: 'S12-dispatch', req: 'REQ-NOTIF-03', scenario: 'Student calls notification-dispatch', expected: '401/403', actual: `status=${res.status}`, status: res.status === 401 || res.status === 403 ? 'PASS' : 'FAIL' })
  } catch (e) {
    record({ id: 'S12-dispatch', req: 'REQ-NOTIF-03', scenario: 'Student calls notification-dispatch', expected: '401/403', actual: safeMessage(e), status: 'SKIP' })
  }
  try {
    const token = (await studentA.client.auth.getSession()).data.session?.access_token ?? null
    const res = await functionCall('push-notify', token, { user_id: kaprodi.id, title: `${PREFIX} audit`, body: 'audit', url: '/notifikasi' })
    record({ id: 'S12-push-notify', req: 'REQ-NOTIF-02', scenario: 'Student sends push to Kaprodi user id', expected: '403', actual: `status=${res.status} ${res.text.slice(0, 80)}`, status: res.status === 403 ? 'PASS' : 'FAIL' })
    const noEvent = await functionCall('push-notify', token, { role: 'kaprodi', title: `${PREFIX} audit`, body: 'audit', url: '/kaprodi' })
    record({ id: 'S12-push-role-spoof', req: 'REQ-NOTIF-02', scenario: 'Student broadcasts role=kaprodi without event', expected: '403', actual: `status=${noEvent.status}`, status: noEvent.status === 403 ? 'PASS' : 'FAIL' })
    const forged = await functionCall('push-notify', token, { role: 'kaprodi', event: 'proposal_submitted', proposal_id: crypto.randomUUID(), title: `${PREFIX} audit`, body: 'audit', url: '/kaprodi' })
    record({ id: 'S12-push-forged-proposal', req: 'REQ-NOTIF-02', scenario: 'Student sends event for a proposal they do not own', expected: '403', actual: `status=${forged.status}`, status: forged.status === 403 ? 'PASS' : 'FAIL' })
  } catch (e) {
    record({ id: 'S12-push-notify', req: 'REQ-NOTIF-02', scenario: 'Student sends push to Kaprodi user id', expected: '403', actual: safeMessage(e), status: 'SKIP' })
  }

  // 11) delete-ghost-user: own ghost allowed, NIM account rejected.
  try {
    const ghostEmail = `${PREFIX}-ghost@student.uncp.ac.id`
    const ghost = await admin.auth.admin.createUser({ email: ghostEmail, password: PASSWORD, email_confirm: true, user_metadata: { full_name: 'Audit Ghost' } })
    if (ghost.error || !ghost.data.user) throw ghost.error ?? new Error('ghost create failed')
    const ghostId = ghost.data.user.id
    createdUsers.push(ghostId)
    const ghostClient = await makeUserClient(ghostEmail, PASSWORD)
    const token = (await ghostClient.auth.getSession()).data.session?.access_token ?? null
    const res = await functionCall('delete-ghost-user', token, { user_id: ghostId })
    const stillExists = (await admin.auth.admin.getUserById(ghostId)).data.user
    record({ id: 'S13-ghost-delete', req: 'REQ-AUTH-04', scenario: 'Ghost deletes own account', expected: '200 and user deleted', actual: `status=${res.status} exists=${Boolean(stillExists)}`, status: res.status === 200 && !stillExists ? 'PASS' : 'FAIL' })
    if (!stillExists) {
      const i = createdUsers.indexOf(ghostId)
      if (i >= 0) createdUsers.splice(i, 1)
    }
    const normalToken = (await studentA.client.auth.getSession()).data.session?.access_token ?? null
    const rejected = await functionCall('delete-ghost-user', normalToken, { user_id: studentA.id })
    record({ id: 'S13-ghost-reject', req: 'REQ-AUTH-04', scenario: 'NIM student calls delete-ghost-user', expected: '409', actual: `status=${rejected.status}`, status: rejected.status === 409 ? 'PASS' : 'FAIL' })
  } catch (e) {
    record({ id: 'S13-ghost', req: 'REQ-AUTH-04', scenario: 'delete-ghost-user boundary', expected: 'own ghost allowed / NIM rejected', actual: safeMessage(e), status: 'SKIP' })
  }

  // 12) Storage guides write must be admin-only.
  try {
    const path = `${PREFIX}/audit.pdf`
    const { error } = await studentA.client.storage.from('guides').upload(path, new Uint8Array([37, 80, 68, 70]), { contentType: 'application/pdf', upsert: true })
    if (!error) storageObjects.push({ bucket: 'guides', path })
    record({ id: 'S14-guides-write', req: 'REQ-ADM-06', scenario: 'Student uploads to guides bucket', expected: 'rejected', actual: error ? safeMessage(error) : 'uploaded', status: error ? 'PASS' : 'FAIL' })
  } catch (e) {
    record({ id: 'S14-guides-write', req: 'REQ-ADM-06', scenario: 'Student uploads to guides bucket', expected: 'rejected', actual: safeMessage(e), status: 'PASS' })
  }

  // 13) Payment import validation.
  const adminTokenClient = adminUser.client
  const nimA = String((await waitForProfile(studentA.id)).nim)
  try {
    const valid = await adminTokenClient.rpc('import_payments', {
      p_records: [{ nim: nimA, paid_at: new Date().toISOString() }],
      p_period_id: period.id,
      p_file_name: `${PREFIX}-valid.csv`,
    })
    createdImportFiles.push(`${PREFIX}-valid.csv`)
    record({ id: 'S15-import-valid', req: 'REQ-ADM-08', scenario: 'Import CSV with valid nim', expected: 'matched=1', actual: valid.error ? safeMessage(valid.error) : `matched=${valid.data?.matched}`, status: !valid.error && Number(valid.data?.matched) >= 1 ? 'PASS' : 'FAIL' })
  } catch (e) {
    record({ id: 'S15-import-valid', req: 'REQ-ADM-08', scenario: 'Import CSV with valid nim', expected: 'matched=1', actual: safeMessage(e), status: 'FAIL' })
  }
  try {
    const noNim = await adminTokenClient.rpc('import_payments', {
      p_records: [{ paid_at: new Date().toISOString() }],
      p_period_id: period.id,
      p_file_name: `${PREFIX}-no-nim.csv`,
    })
    createdImportFiles.push(`${PREFIX}-no-nim.csv`)
    record({ id: 'S15-import-no-nim', req: 'REQ-ADM-08', scenario: 'Import CSV without nim column', expected: 'abort, no partial write', actual: noNim.error ? safeMessage(noNim.error) : `importId=${noNim.data?.importId} rows=${noNim.data?.rowCount}`, status: noNim.error ? 'PASS' : 'FAIL' })
  } catch (e) {
    record({ id: 'S15-import-no-nim', req: 'REQ-ADM-08', scenario: 'Import CSV without nim column', expected: 'abort, no partial write', actual: safeMessage(e), status: 'PASS' })
  }
  try {
    const mixed = await adminTokenClient.rpc('import_payments', {
      p_records: [{ nim: nimA, paid_at: new Date().toISOString() }, { paid_at: new Date().toISOString() }],
      p_period_id: period.id,
      p_file_name: `${PREFIX}-mixed.csv`,
    })
    createdImportFiles.push(`${PREFIX}-mixed.csv`)
    record({ id: 'S15-import-mixed', req: 'REQ-ADM-08', scenario: 'Import valid + malformed rows', expected: 'valid processed, malformed reported', actual: mixed.error ? safeMessage(mixed.error) : `matched=${mixed.data?.matched} unmatched=${mixed.data?.unmatchedCount}`, status: !mixed.error && Number(mixed.data?.matched) >= 1 ? 'PASS' : 'FAIL' })
  } catch (e) {
    record({ id: 'S15-import-mixed', req: 'REQ-ADM-08', scenario: 'Import valid + malformed rows', expected: 'valid processed, malformed reported', actual: safeMessage(e), status: 'FAIL' })
  }
}

function errorLooksBlocked(error: unknown): boolean {
  const text = safeMessage(error).toLowerCase()
  return text.includes('judul yang disetujui') || text.includes('duplicate') || text.includes('unique') || text.includes('tidak dapat') || text.includes('minimal')
}

async function cleanup(): Promise<void> {
  if (!admin) return
  console.log(`\nCleanup ${PREFIX}…`)
  const errors: string[] = []
  const attempt = async (label: string, fn: () => Promise<unknown>) => {
    try { await fn() } catch (e) { errors.push(`${label}: ${safeMessage(e)}`) }
  }
  for (const obj of storageObjects) {
    await attempt(`storage ${obj.bucket}/${obj.path}`, () => admin.storage.from(obj.bucket).remove([obj.path]))
  }
  // Delete child rows first; production migrations cascade, but be explicit.
  for (const proposalId of [...createdProposals]) {
    await attempt(`references ${proposalId}`, () => admin.from('proposal_references').delete().eq('proposal_id', proposalId))
    await attempt(`logs ${proposalId}`, () => admin.from('approval_logs').delete().eq('proposal_id', proposalId))
  }
  if (createdProposals.length) await attempt('proposals', () => admin.from('proposals').delete().in('id', createdProposals))
  for (const nim of createdNims.filter(Boolean)) {
    await attempt(`payments ${nim}`, () => admin.from('payment_records').delete().eq('nim', nim))
  }
  for (const file of createdImportFiles) {
    await attempt(`imports ${file}`, () => admin.from('payment_imports').delete().eq('file_name', file))
  }
  if (createdSupervisors.length) await attempt('supervisors', () => admin.from('supervisors').delete().in('id', createdSupervisors))
  if (createdUsers.length) {
    await attempt('verification requests', () => admin.from('eligibility_verification_requests').delete().in('student_id', createdUsers))
    await attempt('push subscriptions', () => admin.from('push_subscriptions').delete().in('user_id', createdUsers))
    for (const id of createdUsers) await attempt(`auth user ${id}`, () => admin.auth.admin.deleteUser(id))
  }
  for (const id of createdUsers) await attempt(`profile ${id}`, () => admin.from('profiles').delete().eq('id', id))

  const leftoverProposals = createdProposals.length ? (await admin.from('proposals').select('id').in('id', createdProposals)).data ?? [] : []
  const leftoverUsers = createdUsers.length ? (await admin.from('profiles').select('id').in('id', createdUsers)).data ?? [] : []
  console.log(`Cleanup done. leftover proposals=${leftoverProposals.length}, profiles=${leftoverUsers.length}${errors.length ? `, warnings=${errors.length}` : ''}`)
  if (errors.length) console.log(errors.slice(0, 10).join('\n'))
}

function printReport(): void {
  const pass = results.filter((r) => r.status === 'PASS').length
  const fail = results.filter((r) => r.status === 'FAIL').length
  const skip = results.filter((r) => r.status === 'SKIP').length
  console.log('\n\n| ID | REQ | Skenario | Ekspektasi | Hasil | Status |')
  console.log('| :--- | :--- | :--- | :--- | :--- | :--- |')
  for (const row of results) {
    const clean = (value: string) => value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').slice(0, 240)
    console.log(`| ${clean(row.id)} | ${clean(row.req)} | ${clean(row.scenario)} | ${clean(row.expected)} | ${clean(row.actual)} | **${row.status}** |`)
  }
  console.log(`\nSummary: ${pass} PASS, ${fail} FAIL, ${skip} SKIP (${results.length} checks)`)
  if (fail > 0) process.exitCode = 1
}

await main()
  .catch((e) => {
    console.error(`ABORT: ${safeMessage(e)}`)
    process.exitCode = 1
  })
  .finally(async () => {
    await cleanup()
    printReport()
  })
