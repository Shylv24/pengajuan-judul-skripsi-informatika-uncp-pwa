/**
 * Diagnose Agent Student proposal save failures.
 * Run: bun run scripts/diagnose-agent-student.ts
 */
import { createClient } from '@supabase/supabase-js'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const STUDENT_EMAIL = 'agent.student@student.uncp.ac.id'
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
  const sb = createClient(env.VITE_SUPABASE_URL!, env.VITE_SUPABASE_ANON_KEY!)

  const { data: auth, error: authErr } = await sb.auth.signInWithPassword({
    email: STUDENT_EMAIL,
    password: PASSWORD,
  })
  if (authErr) {
    console.error('Auth failed:', authErr.message)
    process.exit(1)
  }
  const uid = auth.user!.id
  console.log('Student id:', uid)

  const { data: proposals, error: listErr } = await sb
    .from('proposals')
    .select('id, client_id, status, academic_year_id, concentration, proposed_title')
    .eq('student_id', uid)
  if (listErr) {
    console.error('List failed:', listErr.message, listErr.code, listErr.details)
    process.exit(1)
  }
  console.log('Proposals:', JSON.stringify(proposals, null, 2))

  const { data: year, error: yearErr } = await sb
    .from('academic_years')
    .select('id, label')
    .eq('is_current', true)
    .maybeSingle()
  if (yearErr) console.error('Year error:', yearErr.message)
  else console.log('Current year:', year)

  const clientId = uid // same as broken route param
  const payload = {
    client_id: clientId,
    student_id: uid,
    academic_year_id: year?.id,
    concentration: 'rpl' as const,
    research_theme: 'E-Government / Pendidikan Tinggi',
    research_location: 'Universitas Cokroaminoto Palopo',
    proposed_title: 'Sistem Pengajuan Skripsi Berbasis PWA untuk Universitas Cokroaminoto Palopo',
    problem_statement: 'word '.repeat(300).trim(),
    proposed_solution: 'word '.repeat(200).trim(),
    status: 'draft' as const,
  }

  if (!payload.academic_year_id) {
    console.error('No current academic year — saveDraft skips server upsert')
    process.exit(1)
  }

  const { data: upserted, error: upsertErr } = await sb
    .from('proposals')
    .upsert(payload, { onConflict: 'client_id' })
    .select('*')
    .single()

  if (upsertErr) {
    console.error('Upsert failed:')
    console.error('  message:', upsertErr.message)
    console.error('  code:', upsertErr.code)
    console.error('  details:', upsertErr.details)
    console.error('  hint:', upsertErr.hint)
    process.exit(1)
  }

  console.log('Upsert OK:', upserted?.id, upserted?.status)
}

main()
