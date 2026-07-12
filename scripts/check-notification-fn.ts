import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'fs'

function loadEnv(path: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue
    const i = line.indexOf('=')
    if (i < 0) continue
    let v = line.slice(i + 1).trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1)
    }
    out[line.slice(0, i).trim()] = v
  }
  return out
}

const env = loadEnv('.env.local')
const url = env.VITE_SUPABASE_URL
const anon = env.VITE_SUPABASE_ANON_KEY
const fnUrl = `${url}/functions/v1/notification-dispatch`

console.log('POST', fnUrl)

// 1) raw fetch without auth
const r1 = await fetch(fnUrl, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    apikey: anon,
    Authorization: `Bearer ${anon}`,
  },
  body: JSON.stringify({ mode: 'force_rules', force: false }),
})
const t1 = await r1.text()
console.log('anon status', r1.status, t1.slice(0, 500))

// 2) OPTIONS preflight
const r2 = await fetch(fnUrl, {
  method: 'OPTIONS',
  headers: {
    Origin: 'http://localhost:5173',
    'Access-Control-Request-Method': 'POST',
    'Access-Control-Request-Headers': 'authorization,apikey,content-type',
  },
})
console.log('options status', r2.status, [...r2.headers.entries()])
