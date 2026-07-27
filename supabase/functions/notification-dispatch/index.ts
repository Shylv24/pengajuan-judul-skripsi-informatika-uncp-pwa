// Supabase Edge Function — notification dispatch (cron + admin).
// Modes:
//   cron | force_rules — evaluate enabled automation rules (+ due scheduled)
//   send_manual — mark announcement sent + push (by announcement_id)
//
// Secrets:
//   VAPID_* (same as push-notify)
//   NOTIFICATION_CRON_SECRET (optional; required for unauthenticated cron)
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY

import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2'

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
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

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  })
}

function toMinutes(raw: string): number {
  const [h, m] = raw.split(':').map((p) => Number(p))
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0)
}

function isWithinSendWindow(localHm: string, sendTime: string, windowMinutes = 60): boolean {
  const now = toMinutes(localHm)
  const start = toMinutes(sendTime)
  return now >= start && now < start + windowMinutes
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
  if (cronSecret && headerSecret && headerSecret === cronSecret) {
    return { ok: true, via: 'cron' }
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader?.startsWith('Bearer ')) {
    return { ok: false, response: json({ error: 'Unauthorized' }, 401) }
  }

  const anon = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  })
  const { data: userData, error: userErr } = await anon.auth.getUser()
  if (userErr || !userData.user) {
    return { ok: false, response: json({ error: 'Unauthorized' }, 401) }
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userData.user.id)
    .maybeSingle()

  if (profile?.role !== 'admin') {
    return { ok: false, response: json({ error: 'Admin only' }, 403) }
  }
  return { ok: true, via: 'admin' }
}

async function pushToUserIds(userIds: string[], title: string, body: string, url: string) {
  if (!vapidPublic || !vapidPrivate || userIds.length === 0) return 0
  const { data: subs } = await supabase.from('push_subscriptions').select('*').in('user_id', userIds)
  if (!subs?.length) return 0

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
  const { data: profiles } = await supabase.from('profiles').select('id').eq('role', role)
  return pushToUserIds(
    (profiles ?? []).map((p) => p.id as string),
    title,
    body,
    url,
  )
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
  const { data } = await supabase
    .from('academic_periods')
    .select('id')
    .eq('is_current', true)
    .maybeSingle()
  return (data?.id as string | undefined) ?? null
}

async function getActiveSubmissionDays(): Promise<Set<number>> {
  const { data: period } = await supabase
    .from('academic_periods')
    .select('id')
    .eq('is_current', true)
    .maybeSingle()
  if (!period?.id) return new Set()
  const { data: rows } = await supabase
    .from('submission_schedules')
    .select('day_of_week')
    .eq('academic_period_id', period.id)
    .eq('is_active', true)
  return new Set((rows ?? []).map((r) => r.day_of_week as number))
}

async function alreadyRanToday(ruleId: string, runDate: string): Promise<boolean> {
  const { data } = await supabase
    .from('notification_rule_runs')
    .select('rule_id')
    .eq('rule_id', ruleId)
    .eq('run_date', runDate)
    .maybeSingle()
  return Boolean(data)
}

async function recordRun(ruleId: string, runDate: string) {
  await supabase.from('notification_rule_runs').upsert({
    rule_id: ruleId,
    run_date: runDate,
  })
  await supabase
    .from('notification_rules')
    .update({ last_run_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq('id', ruleId)
}

async function createAutomationAnnouncement(input: {
  ruleId: string
  title: string
  body: string
  targetUserId?: string | null
}) {
  const now = new Date().toISOString()
  const { error } = await supabase.from('announcements').insert({
    title: input.title,
    body: input.body,
    audience: 'student',
    source: 'automation',
    rule_id: input.ruleId,
    target_user_id: input.targetUserId ?? null,
    scheduled_at: null,
    sent_at: now,
    created_by: null,
  })
  if (error) throw error
}

async function runMassRule(
  rule: RuleRow,
  shouldFire: boolean,
  force: boolean,
  zoned: { dateStr: string; hm: string },
) {
  // force = admin "Jalankan sekarang": skip window + once-per-day guard, still respect weekday + enabled.
  if (!rule.is_enabled && !force) return { skipped: true, reason: 'disabled' }
  if (!shouldFire) return { skipped: true, reason: 'day_mismatch' }
  if (!force && !isWithinSendWindow(zoned.hm, rule.send_time)) {
    return { skipped: true, reason: 'outside_window' }
  }
  if (!force && (await alreadyRanToday(rule.id, zoned.dateStr))) {
    return { skipped: true, reason: 'already_ran' }
  }

  await createAutomationAnnouncement({
    ruleId: rule.id,
    title: rule.title_template,
    body: rule.body_template,
  })
  const pushCount = await pushToRole(
    'student',
    rule.title_template,
    rule.body_template,
    '/notifikasi',
  )
  await recordRun(rule.id, zoned.dateStr)
  return { skipped: false, pushCount }
}

async function runVerifiedNotSubmitted(
  rule: RuleRow,
  force: boolean,
  zoned: { dateStr: string; hm: string },
) {
  // force skips send window + interval; still requires enabled unless force (admin test).
  if (!rule.is_enabled && !force) return { skipped: true, reason: 'disabled', reminded: 0 }
  if (!force && !isWithinSendWindow(zoned.hm, rule.send_time)) {
    return { skipped: true, reason: 'outside_window', reminded: 0 }
  }

  const interval = rule.interval_days && rule.interval_days >= 1 ? rule.interval_days : 3

  const { data: students } = await supabase
    .from('profiles')
    .select('id')
    .eq('role', 'student')
    .not('eligibility_verified_at', 'is', null)

  const studentIds = (students ?? []).map((s) => s.id as string)
  if (studentIds.length === 0) return { skipped: false, reminded: 0 }

  const periodId = await getCurrentAcademicPeriodId()
  if (!periodId) return { skipped: true, reason: 'no_current_period', reminded: 0 }

  const { data: props } = await supabase
    .from('proposals')
    .select('student_id')
    .in('student_id', studentIds)
    .eq('academic_period_id', periodId)
    .in('status', ['submitted', 'under_review', 'approved'])

  const hasActive = new Set((props ?? []).map((p) => p.student_id as string))

  const { data: recentDeliveries } = await supabase
    .from('notification_rule_deliveries')
    .select('user_id, delivery_date')
    .eq('rule_id', rule.id)
    .in('user_id', studentIds)
    .order('delivery_date', { ascending: false })
    .limit(Math.min(studentIds.length * 2, 5000))

  const lastByUser = new Map<string, string>()
  for (const d of recentDeliveries ?? []) {
    const uid = d.user_id as string
    if (!lastByUser.has(uid)) lastByUser.set(uid, d.delivery_date as string)
  }

  let reminded = 0
  for (const s of students ?? []) {
    const uid = s.id as string
    if (hasActive.has(uid)) continue

    const last = lastByUser.get(uid)
    if (last && !force) {
      const lastDate = new Date(`${last}T00:00:00Z`)
      const today = new Date(`${zoned.dateStr}T00:00:00Z`)
      const diffDays = Math.floor((today.getTime() - lastDate.getTime()) / 86400000)
      if (diffDays < interval) continue
    }

    await createAutomationAnnouncement({
      ruleId: rule.id,
      title: rule.title_template,
      body: rule.body_template,
      targetUserId: uid,
    })
    await pushToUserIds([uid], rule.title_template, rule.body_template, '/notifikasi')
    await supabase.from('notification_rule_deliveries').upsert({
      rule_id: rule.id,
      user_id: uid,
      delivery_date: zoned.dateStr,
    })
    reminded++
  }

  await supabase
    .from('notification_rules')
    .update({ last_run_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq('id', rule.id)

  return { skipped: false, reminded }
}

async function processDueScheduled() {
  const now = new Date().toISOString()
  const { data: due } = await supabase
    .from('announcements')
    .select('id')
    .is('sent_at', null)
    .not('scheduled_at', 'is', null)
    .lte('scheduled_at', now)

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
    const open = activeDays.has(zoned.dayOfWeek)

    if (rule.rule_key === 'submission_open') {
      summary.submission_open = await runMassRule(rule, open, force, zoned)
    } else if (rule.rule_key === 'submission_closed') {
      summary.submission_closed = await runMassRule(rule, !open, force, zoned)
    } else if (rule.rule_key === 'verified_not_submitted') {
      summary.verified_not_submitted = await runVerifiedNotSubmitted(rule, force, zoned)
    }
  }
  return summary
}

Deno.serve(async (req) => {
  // verify_jwt=false forwards OPTIONS to the function — must answer CORS preflight.
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    if (req.method !== 'POST') return json({ error: 'POST only' }, 405)

    const auth = await assertCaller(req)
    if (!auth.ok) return auth.response

    const body = await req.json().catch(() => ({}))
    const mode = (body.mode as string) ?? 'cron'

    if (mode === 'send_manual') {
      const announcementId = body.announcement_id as string | undefined
      if (!announcementId) return json({ error: 'announcement_id required' }, 400)
      const result = await sendManualAnnouncement(announcementId)
      return json({ ok: true, via: auth.via, result })
    }

    // Cron never forces; admin "Jalankan sekarang" passes force:true.
    const force = auth.via === 'admin' && Boolean(body.force)
    const scheduled = await processDueScheduled()
    const rules = await runRules(force)

    return json({ ok: true, via: auth.via, scheduled, rules })
  } catch (err) {
    return json({ error: String(err) }, 500)
  }
})
