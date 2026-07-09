/**
 * Provision browser live-test accounts (signup only).
 * Role promotion requires admin SQL — run printed statements in Supabase SQL editor.
 */
import { createClient } from '@supabase/supabase-js'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const PASSWORD = 'AgentLiveTest123!'
const ACCOUNTS = [
  { email: 'agent.student@student.uncp.ac.id', name: 'Agent Student', role: 'student' },
  { email: 'agent.kaprodi@student.uncp.ac.id', name: 'Agent Kaprodi', role: 'kaprodi' },
  { email: 'agent.admin@student.uncp.ac.id', name: 'Agent Admin', role: 'admin' },
] as const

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
  const url = env.VITE_SUPABASE_URL
  const key = env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) {
    console.error('Missing .env.local')
    process.exit(1)
  }

  const sb = createClient(url, key)
  const ids: Record<string, string> = {}

  for (const acc of ACCOUNTS) {
    const { data, error } = await sb.auth.signUp({
      email: acc.email,
      password: PASSWORD,
      options: { data: { full_name: acc.name } },
    })
    if (error?.message?.includes('already registered')) {
      const { data: signIn, error: siErr } = await sb.auth.signInWithPassword({
        email: acc.email,
        password: PASSWORD,
      })
      if (siErr) {
        console.log(`[EXIST] ${acc.email} — signIn failed: ${siErr.message}`)
        continue
      }
      ids[acc.email] = signIn.user!.id
      console.log(`[EXIST] ${acc.email} id=${signIn.user!.id}`)
    } else if (error) {
      console.log(`[FAIL] ${acc.email}: ${error.message}`)
    } else {
      ids[acc.email] = data.user!.id
      console.log(`[OK] ${acc.email} id=${data.user!.id}`)
    }
    await sb.auth.signOut()
  }

  console.log('\n-- Run in Supabase SQL editor to enable staff roles --')
  for (const acc of ACCOUNTS) {
    const id = ids[acc.email]
    if (!id || acc.role === 'student') continue
    console.log(`update profiles set role = '${acc.role}' where id = '${id}';`)
  }
  console.log('\nPassword for all:', PASSWORD)
}

main()
