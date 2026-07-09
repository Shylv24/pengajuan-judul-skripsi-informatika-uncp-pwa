/**
 * Quick NIM signup + verification RPC smoke test (post-migration).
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

const NIM = `77${Date.now().toString().slice(-8)}`
const EMAIL = `${NIM}@student.uncp.ac.id`
const PASSWORD = 'AgentLiveTest123!'

async function main() {
  const env = loadEnv()
  const sb = createClient(env.VITE_SUPABASE_URL!, env.VITE_SUPABASE_ANON_KEY!)

  console.log('Test NIM:', NIM)

  const { data: avail } = await sb.rpc('check_nim_available', { p_nim: NIM })
  console.log('NIM available:', avail)

  const { data: signUp, error: suErr } = await sb.auth.signUp({
    email: EMAIL,
    password: PASSWORD,
    options: {
      data: {
        full_name: 'Uji Migrasi Web',
        nim: NIM,
        phone: '081234567890',
      },
    },
  })
  if (suErr) {
    console.error('signUp FAIL:', suErr.message)
    process.exit(1)
  }
  console.log('signUp OK user:', signUp.user?.id)

  const { data: signIn, error: siErr } = await sb.auth.signInWithPassword({
    email: EMAIL,
    password: PASSWORD,
  })
  if (siErr) {
    console.error('signIn FAIL:', siErr.message)
    process.exit(1)
  }
  console.log('signIn OK')

  const { data: prof } = await sb
    .from('profiles')
    .select('nim, phone, full_name, total_sks, cohort_year')
    .eq('id', signIn.user!.id)
    .single()
  console.log('profile:', prof)

  const { data: reqId, error: reqErr } = await sb
    .rpc('request_eligibility_verification', { p_note: null })
    .single()
  if (reqErr) {
    console.error('verification request FAIL:', reqErr.message)
    process.exit(1)
  }
  console.log('verification request OK id:', reqId)

  // Try legacy admin email login
  await sb.auth.signOut()
  const { error: adminErr } = await sb.auth.signInWithPassword({
    email: 'agent.admin@student.uncp.ac.id',
    password: PASSWORD,
  })
  console.log('admin email login:', adminErr?.message ?? 'OK')

  console.log('\nCredentials for browser test:')
  console.log('NIM:', NIM)
  console.log('Password:', PASSWORD)
}

main()
