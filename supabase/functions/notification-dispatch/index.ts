// Supabase Edge Function — notification dispatch (cron + admin).
// Modes:
//   cron | force_rules — evaluate enabled automation rules (+ due scheduled)
//   send_manual — mark announcement sent + push (by announcement_id, admin only)
//
// Secrets:
//   VAPID_* (same as push-notify)
//   NOTIFICATION_CRON_SECRET (optional; required for unauthenticated cron)
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY

import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2'
import {
  buildCorsHeaders,
  jsonResponse,
  timingSafeEqualStrings,
} from '../_shared/cors.ts'

const EXTRA_CORS_HEADERS = ['x-cron-secret']

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } },
)

const vapidPublic = Deno.env.get('VAPID_PUBLIC_KEY')
const vapidPrivate = Deno.env.get('VAPID_PRIVATE_KEY')
if (vapidPublic && vapidPrivate) {
  webpush.setVapidDetails(
    Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@uncp.ac.id',
    vapidPublic,
    vapidPrivate,
  )
}

type RuleRow = {
  id: string
  rule_key: string
  is_enabled: boolean
  title_template: string
  body_template: string
  send_time: string
  timezone: string
  interval_days: number | null
}

function toMinutes(raw: string): number {
  const [h, m] = raw.split(':').map((p) => Number(p))
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0)
}

function isWithinSendWindow(localHm: string, sendTime: string, windowMinutes = 60): boolean {
  const now = toMinutes(localHm)
  const start = toMinutes(sendTime)
  const delta = (now - start + 1440) % 1440
  return delta >= 0 && delta < windowMinutes
}

function zonedParts(timeZone: string, date = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    weekday: 'short',
  })
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]))
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  }
  const hour = parts.hour === '24' ? '00' : parts.hour
  return {
    dateStr: `${parts.year}-${parts.month}-${parts.day}`,
    hm: `${hour}:${parts.minute}`,
    dayOfWeek: weekdayMap[parts.weekday ?? ''] ?? date.getUTCDay(),
  }
}

async function assertCaller(
  req: Request,
): Promise<{ ok: true; via: 'cron' | 'admin' } | { ok: false; response: Response }> {
  const cronSecret = Deno.env.get('NOTIFICATION_CRON_SECRET')
  const headerSecret = req.headers.get('x-cron-secret')
  if (cronSecret && headerSecret && (await timingSafeEqualStrings(headerSecret, cronSecret))) {
    return { ok: true, via: 'cron' }
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader?.startsWith('Bearer ')) {
    return { ok: false, response: jsonResponse(req, { error: 'Unauthorized' }, 401, EXTRA_CORS_HEADERS) }
  }

  const anon = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: userData, error: userErr } = await anon.auth.getUser()
  if (userErr || !userData.user) {
    return { ok: false, response: jsonResponse(req, { error: 'Unauthorized' }, 401, EXTRA_CORS_HEADERS) }
  }

  const { data: profile, error: profErr } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userData.user.id)
    .maybeSingle()
  if (profErr) throw profErr

  if (profile?.role !== 'admin') {
    return { ok: false, response: jsonResponse(req, { error: 'Admin only' }, 403, EXTRA_CORS_HEADERS) }
  }
  return { ok: true, via: 'admin' }
}

async function fetchAllIdsByRole(role: string, verifiedOnly = false): Promise<string[]> {
  const ids: string[] = []
  const pageSize = 500
  for (let offset = 0; ; offset += pageSize) {
    let query = supabase
      .from('profiles')
      .select('id')
      .eq('role', role)
      .order('id')
      .range(offset, offset + pageSize - 1)
    if (verifiedOnly) query = query.not('eligibility_verified_at', 'is', null)
    const { data, error } = await query
    if (error) throw error
    const rows = data ?? []
    for (const r of rows) ids.push(r.id as string)
    if (rows.length < pageSize) break
  }
  return ids
}

async function pushToUserIds(userIds: string[], title: string, body: string, url: string) {
  if (!vapidPublic || !vapidPrivate || userIds.length === 0) return 0
  const subs: Array<{ endpoint: string; p256dh: string; auth_key: string }> = []
  const batchSize = 150
  for (let i = 0; i < userIds.length; i += batchSize) {
    const { data, error } = await supabase
      .from('push_subscriptions')
      .select('endpoint, p256dh, auth_key')
      .in('user_id', userIds.slice(i, i + batchSize))
    if (error) throw error
    if (data) subs.push(...(data as typeof subs))
  }
  if (subs.length === 0) return 0

  const payload = JSON.stringify({ title, body, url })
  const CHUNK = 40
  let fulfilled = 0
  for (let i = 0; i < subs.length; i += CHUNK) {
    const slice = subs.slice(i, i + CHUNK)
    const results = await Promise.allSettled(
      slice.map((s) =>
        webpush.sendNotification(
          {
            endpoint: s.endpoint,
            keys: { p256dh: s.p256dh, auth: s.auth_key },
          },
          payload,
        ),
      ),
    )
    fulfilled += results.filter((r) => r.status === 'fulfilled').length
    await Promise.all(
      results.map(async (r, j) => {
        if (
          r.status === 'rejected' &&
          (r.reason?.statusCode === 404 || r.reason?.statusCode === 410)
        ) {
          await supabase.from('push_subscriptions').delete().eq('endpoint', slice[j].endpoint)
        }
      }),
    )
  }
  return fulfilled
}

async function pushToRole(role: string, title: string, body: string, url: string) {
  const ids = await fetchAllIdsByRole(role)
  return pushToUserIds(ids, title, body, url)
}

async function markAnnouncementSent(id: string) {
  const now = new Date().toISOString()
  const { data, error } = await supabase
    .from('announcements')
    .update({ sent_at: now, updated_at: now })
    .eq('id', id)
    .is('sent_at', null)
    .select('*')
    .maybeSingle()
  if (error) throw error
  return data
}

async function sendManualAnnouncement(announcementId: string) {
  const { data: row, error } = await supabase
    .from('announcements')
    .select('*')
    .eq('id', announcementId)
    .maybeSingle()
  if (error) throw error
  if (!row) return { sent: false, reason: 'not_found' }
  if (row.sent_at) return { sent: false, reason: 'already_sent' }

  const marked = await markAnnouncementSent(announcementId)
  if (!marked) return { sent: false, reason: 'already_sent' }

  let pushCount = 0
  if (row.target_user_id) {
    pushCount = await pushToUserIds([row.target_user_id], row.title, row.body, '/notifikasi')
  } else {
    pushCount = await pushToRole('student', row.title, row.body, '/notifikasi')
  }
  return { sent: true, pushCount }
}

async function getCurrentAcademicPeriodId(): Promise<string | null> {
  const { data, error } = await supabase
    .from('academic_periods')
    .select('id')
    .eq('is_current', true)
    .maybeSingle()
  if (error) throw error
  return (data?.id as string | undefined) ?? null
}

async function getActiveSubmissionDays(): Promise<Set<number> | null> {
  const periodId = await getCurrentAcademicPeriodId()
  if (!periodId) return null
  const { data: rows, error } = await supabase
    .from('submission_schedules')
    .select('day_of_week')
    .eq('academic_period_id', periodId)
    .eq('is_active', true)
  if (error) throw error
  return new Set((rows ?? []).map((r) => r.day_of_week as number))
}

/** Atomically claim (rule_id, run_date) before broadcasting so concurrent ticks cannot duplicate. */
async function claimDailyRun(ruleId: string, runDate: string, force: boolean): Promise<boolean> {
  if (force) {
    const { error } = await supabase
      .from('notification_rule_runs')
      .upsert({ rule_id: ruleId, run_date: runDate })
    if (error) throw error
    return true
  }
  const { error } = await supabase
    .from('notification_rule_runs')
    .insert({ rule_id: ruleId, run_date: runDate })
  if (error) {
    if (error.code === '23505') return false
    throw error
  }
  return true
}

async function touchRuleLastRun(ruleId: string) {
  const now = new Date().toISOString()
  const { error } = await supabase
    .from('notification_rules')
    .update({ last_run_at: now, updated_at: now })
    .eq('id', ruleId)
  if (error) throw error
}

async function createAutomationAnnouncements(
  entries: Array<{ ruleId: string; title: string; body: string; targetUserId?: string | null }>,
) {
  if (entries.length === 0) return
  const now = new Date().toISOString()
  const rows = entries.map((e) => ({
    title: e.title,
    body: e.body,
    audience: 'student',
    source: 'automation',
    rule_id: e.ruleId,
    target_user_id: e.targetUserId ?? null,
    scheduled_at: null,
    sent_at: now,
    created_by: null,
  }))
  const chunkSize = 200
  for (let i = 0; i < rows.length; i += chunkSize) {
    const { error } = await supabase.from('announcements').insert(rows.slice(i, i + chunkSize))
    if (error) throw error
  }
}

async function runMassRule(
  rule: RuleRow,
  shouldFire: boolean,
  force: boolean,
  zoned: { dateStr: string; hm: string },
) {
  if (!rule.is_enabled) return { skipped: true, reason: 'disabled' }
  if (!shouldFire) return { skipped: true, reason: 'day_mismatch' }
  if (!force && !isWithinSendWindow(zoned.hm, rule.send_time)) {
    return { skipped: true, reason: 'outside_window' }
  }
  const claimed = await claimDailyRun(rule.id, zoned.dateStr, force)
  if (!claimed) {
    return { skipped: true, reason: 'already_ran' }
  }

  await createAutomationAnnouncements([
    {
      ruleId: rule.id,
      title: rule.title_template,
      body: rule.body_template,
    },
  ])
  const pushCount = await pushToRole(
    'student',
    rule.title_template,
    rule.body_template,
    '/notifikasi',
  )
  await touchRuleLastRun(rule.id)
  return { skipped: false, pushCount }
}

async function runVerifiedNotSubmitted(
  rule: RuleRow,
  force: boolean,
  zoned: { dateStr: string; hm: string },
) {
  if (!rule.is_enabled) return { skipped: true, reason: 'disabled', reminded: 0 }
  if (!force && !isWithinSendWindow(zoned.hm, rule.send_time)) {
    return { skipped: true, reason: 'outside_window', reminded: 0 }
  }

  const interval = rule.interval_days && rule.interval_days >= 1 ? rule.interval_days : 3
  const studentIds = await fetchAllIdsByRole('student', true)
  if (studentIds.length === 0) return { skipped: false, reminded: 0 }

  const periodId = await getCurrentAcademicPeriodId()
  if (!periodId) return { skipped: true, reason: 'no_current_period', reminded: 0 }

  const hasActive = new Set<string>()
  const lastByUser = new Map<string, string>()
  const batchSize = 150
  const cutoffDate = new Date(`${zoned.dateStr}T00:00:00Z`)
  cutoffDate.setUTCDate(cutoffDate.getUTCDate() - interval)
  const minRelevantDate = cutoffDate.toISOString().slice(0, 10)

  for (let i = 0; i < studentIds.length; i += batchSize) {
    const slice = studentIds.slice(i, i + batchSize)

    const { data: props, error: propErr } = await supabase
      .from('proposals')
      .select('student_id')
      .in('student_id', slice)
      .eq('academic_period_id', periodId)
      .in('status', ['submitted', 'under_review', 'approved', 'completed'])
    if (propErr) throw propErr
    for (const p of props ?? []) hasActive.add(p.student_id as string)

    const { data: recentDeliveries, error: delivErr } = await supabase
      .from('notification_rule_deliveries')
      .select('user_id, delivery_date')
      .eq('rule_id', rule.id)
      .in('user_id', slice)
      .gte('delivery_date', minRelevantDate)
      .order('delivery_date', { ascending: false })
    if (delivErr) throw delivErr
    for (const d of recentDeliveries ?? []) {
      const uid = d.user_id as string
      if (!lastByUser.has(uid)) lastByUser.set(uid, d.delivery_date as string)
    }
  }

  const targets: string[] = []
  for (const uid of studentIds) {
    if (hasActive.has(uid)) continue
    const last = lastByUser.get(uid)
    if (last && !force) {
      const lastDate = new Date(`${last}T00:00:00Z`)
      const today = new Date(`${zoned.dateStr}T00:00:00Z`)
      const diffDays = Math.floor((today.getTime() - lastDate.getTime()) / 86400000)
      if (diffDays < interval) continue
    }
    targets.push(uid)
  }

  if (targets.length > 0) {
    const deliveryRows = targets.map((uid) => ({
      rule_id: rule.id,
      user_id: uid,
      delivery_date: zoned.dateStr,
    }))
    for (let i = 0; i < deliveryRows.length; i += 200) {
      const { error } = await supabase
        .from('notification_rule_deliveries')
        .upsert(deliveryRows.slice(i, i + 200))
      if (error) throw error
    }

    await createAutomationAnnouncements(
      targets.map((uid) => ({
        ruleId: rule.id,
        title: rule.title_template,
        body: rule.body_template,
        targetUserId: uid,
      })),
    )
    await pushToUserIds(targets, rule.title_template, rule.body_template, '/notifikasi')
  }

  await touchRuleLastRun(rule.id)
  return { skipped: false, reminded: targets.length }
}

async function processDueScheduled() {
  const now = new Date().toISOString()
  const { data: due, error } = await supabase
    .from('announcements')
    .select('id')
    .is('sent_at', null)
    .not('scheduled_at', 'is', null)
    .lte('scheduled_at', now)
  if (error) throw error

  const results = []
  for (const row of due ?? []) {
    results.push(await sendManualAnnouncement(row.id as string))
  }
  return results
}

async function runRules(force: boolean) {
  const { data: rules, error } = await supabase.from('notification_rules').select('*')
  if (error) throw error

  const activeDays = await getActiveSubmissionDays()
  const summary: Record<string, unknown> = {}

  for (const rule of (rules ?? []) as RuleRow[]) {
    const zoned = zonedParts(rule.timezone || 'Asia/Makassar')

    if (rule.rule_key === 'submission_open' || rule.rule_key === 'submission_closed') {
      if (!activeDays) {
        summary[rule.rule_key] = { skipped: true, reason: 'no_current_period' }
        continue
      }
      const open = activeDays.has(zoned.dayOfWeek)
      const shouldFire = rule.rule_key === 'submission_open' ? open : !open
      summary[rule.rule_key] = await runMassRule(rule, shouldFire, force, zoned)
    } else if (rule.rule_key === 'verified_not_submitted') {
      summary.verified_not_submitted = await runVerifiedNotSubmitted(rule, force, zoned)
    }
  }
  return summary
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildCorsHeaders(req, EXTRA_CORS_HEADERS) })
  }

  try {
    if (req.method !== 'POST') {
      return jsonResponse(req, { error: 'POST only' }, 405, EXTRA_CORS_HEADERS)
    }

    const auth = await assertCaller(req)
    if (!auth.ok) return auth.response

    const body = await req.json().catch(() => ({}))
    const mode = (body.mode as string) ?? 'cron'

    if (mode === 'send_manual') {
      if (auth.via !== 'admin') {
        return jsonResponse(req, { error: 'Admin only' }, 403, EXTRA_CORS_HEADERS)
      }
      const announcementId = body.announcement_id as string | undefined
      if (!announcementId) {
        return jsonResponse(req, { error: 'announcement_id required' }, 400, EXTRA_CORS_HEADERS)
      }
      const result = await sendManualAnnouncement(announcementId)
      return jsonResponse(req, { ok: true, via: auth.via, result }, 200, EXTRA_CORS_HEADERS)
    }

    const force = auth.via === 'admin' && Boolean(body.force)
    const scheduled = await processDueScheduled()
    const rules = await runRules(force)

    return jsonResponse(req, { ok: true, via: auth.via, scheduled, rules }, 200, EXTRA_CORS_HEADERS)
  } catch (err) {
    console.error('notification-dispatch error:', err)
    return jsonResponse(req, { error: 'Internal server error' }, 500, EXTRA_CORS_HEADERS)
  }
})
