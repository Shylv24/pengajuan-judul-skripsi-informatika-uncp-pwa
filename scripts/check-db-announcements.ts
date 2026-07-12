import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'fs'

function loadEnv(path: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue
    const i = line.indexOf('=')
    if (i < 0) continue
    const k = line.slice(0, i).trim()
    let v = line.slice(i + 1).trim()
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1)
    }
    out[k] = v
  }
  return out
}

const env = loadEnv('.env.local')
const url = env.VITE_SUPABASE_URL
const key = env.VITE_SUPABASE_ANON_KEY
if (!url || !key) {
  console.log(JSON.stringify({ ok: false, error: 'missing url/key' }))
  process.exit(1)
}

const sb = createClient(url, key)
const tables = [
  'announcements',
  'announcement_reads',
  'notification_rules',
  'notification_rule_runs',
  'notification_rule_deliveries',
  'research_themes',
  'form_fields',
] as const

const checks: Record<string, unknown> = {}

for (const table of tables) {
  const { error, count } = await sb.from(table).select('*', { count: 'exact', head: true })
  if (error) {
    const msg = error.message || ''
    const missing =
      error.code === 'PGRST205' ||
      error.code === '42P01' ||
      msg.includes('does not exist') ||
      msg.includes('Could not find the table')
    checks[table] = { exists: !missing, error: msg, code: error.code }
  } else {
    checks[table] = { exists: true, count: count ?? 0 }
  }
}

const { data: rules, error: rulesErr } = await sb
  .from('notification_rules')
  .select('rule_key,is_enabled,send_time,interval_days')
  .order('rule_key')

checks.notification_rules_detail = rulesErr
  ? { error: rulesErr.message, code: rulesErr.code }
  : { rows: rules }

const { data: themeField, error: themeFieldErr } = await sb
  .from('form_fields')
  .select('field_key,field_type')
  .eq('field_key', 'research_theme')
  .maybeSingle()

checks.research_theme_field = themeFieldErr
  ? { error: themeFieldErr.message }
  : themeField

const { count: themeCount, error: themeErr } = await sb
  .from('research_themes')
  .select('*', { count: 'exact', head: true })

checks.research_themes_count = themeErr
  ? { error: themeErr.message }
  : { count: themeCount ?? 0 }

const host = url.replace(/^https:\/\//, '').split('/')[0]

console.log(
  JSON.stringify(
    {
      ok: true,
      project: host,
      checks,
    },
    null,
    2,
  ),
)
