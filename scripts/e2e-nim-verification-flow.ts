/**
 * Full NIM + manual verification flow test (post-migration).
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

function pass(msg: string) {
  console.log(`[PASS] ${msg}`)
}
function fail(msg: string): never {
  console.error(`[FAIL] ${msg}`)
  process.exit(1)
}

async function main() {
  const env = loadEnv()
  const sb = createClient(env.VITE_SUPABASE_URL!, env.VITE_SUPABASE_ANON_KEY!)

  const nim = `99${Date.now().toString().slice(-8)}`
  const email = `${nim.toLowerCase()}@student.uncp.ac.id`
  console.log('Test NIM:', nim)

  // 1) Signup
  const { data: su, error: suErr } = await sb.auth.signUp({
    email,
    password: PASSWORD,
    options: {
      data: {
        full_name: 'Uji Verifikasi Web',
        nim,
        phone: '081234567899',
      },
    },
  })
  if (suErr) fail(`signup: ${suErr.message}`)
  const studentId = su.user?.id
  if (!studentId) fail('signup: no user id')
  pass('Mahasiswa daftar dengan NIM')

  // 2) Sign in as student
  await sb.auth.signOut()
  const { error: siErr } = await sb.auth.signInWithPassword({ email, password: PASSWORD })
  if (siErr) fail(`student signin: ${siErr.message}`)
  pass('Mahasiswa login dengan NIM (synthetic email)')

  const { data: profBefore } = await sb
    .from('profiles')
    .select('nim, phone, total_sks, current_semester, pdk_completed, is_registered_current_semester')
    .eq('id', studentId)
    .single()
  if (!profBefore?.nim) fail('profile missing nim after signup')
  if (profBefore.total_sks !== 0) fail('expected zero SKS before admin verify')
  pass(`Profil awal: NIM=${profBefore.nim}, SKS=${profBefore.total_sks}`)

  // 3) Eligibility should fail
  const { data: eligBefore } = await sb.rpc('check_student_eligibility', { p_student: studentId }).single()
  if (eligBefore?.ok) fail('eligibility should be false before admin')
  pass(`Kelayakan awal ditolak: ${eligBefore?.reason ?? 'ok=false'}`)

  // 4) Request verification
  const { data: reqId, error: reqErr } = await sb
    .rpc('request_eligibility_verification', { p_note: 'Uji otomatis migrasi' })
    .single()
  if (reqErr) fail(`verification request: ${reqErr.message}`)
  pass(`Permintaan verifikasi dibuat: ${reqId}`)

  const { data: pending } = await sb
    .from('eligibility_verification_requests')
    .select('status')
    .eq('id', reqId)
    .single()
  if (pending?.status !== 'pending') fail('request not pending')
  pass('Status permintaan: pending')

  // 5) Admin reviews
  await sb.auth.signOut()
  const { error: adminSi } = await sb.auth.signInWithPassword({
    email: 'agent.admin@student.uncp.ac.id',
    password: PASSWORD,
  })
  if (adminSi) fail(`admin signin: ${adminSi.message}`)
  pass('Admin login')

  const { count } = await sb
    .from('eligibility_verification_requests')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'pending')
  pass(`Antrian admin: ${count ?? 0} pending`)

  const now = new Date().toISOString()
  const { error: profUp } = await sb
    .from('profiles')
    .update({
      nim,
      phone: '081234567899',
      cohort_year: 2022,
      concentration: 'desain_web',
      total_sks: 135,
      current_semester: 8,
      pdk_completed: true,
      is_registered_current_semester: true,
      eligibility_verified_at: now,
    })
    .eq('id', studentId)
  if (profUp) fail(`admin profile update: ${profUp.message}`)
  pass('Admin mengisi data kelayakan + angkatan + konsentrasi')

  const { error: reqUp } = await sb
    .from('eligibility_verification_requests')
    .update({
      status: 'approved',
      admin_note: 'Disetujui uji otomatis',
      reviewed_at: now,
      updated_at: now,
    })
    .eq('id', reqId)
  if (reqUp) fail(`admin approve request: ${reqUp.message}`)
  pass('Admin menyetujui permintaan verifikasi')

  // 6) Student eligibility after approval
  await sb.auth.signOut()
  const { error: si2 } = await sb.auth.signInWithPassword({ email, password: PASSWORD })
  if (si2) fail(`student re-signin: ${si2.message}`)

  const { data: eligAfter } = await sb.rpc('check_student_eligibility', { p_student: studentId }).single()
  if (!eligAfter?.ok) fail(`eligibility after admin: ${eligAfter?.reason}`)
  pass('Kelayakan mahasiswa: LULUS setelah verifikasi admin')

  const { data: profAfter } = await sb
    .from('profiles')
    .select('cohort_year, concentration, eligibility_verified_at')
    .eq('id', studentId)
    .single()
  if (profAfter?.cohort_year !== 2022) fail('cohort_year not saved')
  if (profAfter?.concentration !== 'desain_web') fail('concentration not saved')
  if (!profAfter?.eligibility_verified_at) fail('eligibility_verified_at missing')
  pass(`Profil akhir: angkatan=${profAfter.cohort_year}, konsentrasi=${profAfter.concentration}`)

  console.log('\n=== Full flow PASSED ===')
  console.log(`Browser test credentials → NIM: ${nim} | Password: ${PASSWORD}`)
}

main()
