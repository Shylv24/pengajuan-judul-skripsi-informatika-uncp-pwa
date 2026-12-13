// Supabase Edge Function (Deno) — Web Push dispatcher.
// Invoked when a proposal status changes or staff notify a user.
//
// Required secrets:
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:...)
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY
//
// Request body: { user_id?: string, role?: 'kaprodi'|'admin'|'student', title: string, body: string, url?: string }
// Auth: Bearer JWT required.
//   - role=student broadcast: admin only
//   - role=admin broadcast: admin only
//   - role=kaprodi (student): requires event='proposal_submitted' + own submitted/under_review proposal_id
//   - user_id: admin may notify anyone; kaprodi may notify students only

import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { buildCorsHeaders, jsonResponse, sanitizeRelativeUrl } from '../_shared/cors.ts'

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } },
)

const vapidPublic = Deno.env.get('VAPID_PUBLIC_KEY')
const vapidPrivate = Deno.env.get('VAPID_PRIVATE_KEY')
if (!vapidPublic || !vapidPrivate) {
  console.warn('push-notify: VAPID keys missing — push unavailable (in-app notifications still work)')
} else {
  webpush.setVapidDetails(
    Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@uncp.ac.id',
    vapidPublic,
    vapidPrivate,
  )
}

async function fetchRoleUserIds(role: string): Promise<string[]> {
  const ids: string[] = []
  const pageSize = 500
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from('profiles')
      .select('id')
      .eq('role', role)
      .order('id')
      .range(offset, offset + pageSize - 1)
    if (error) throw error
    const rows = data ?? []
    for (const row of rows) ids.push(row.id as string)
    if (rows.length < pageSize) break
  }
  return ids
}

async function fetchSubscriptions(userIds: string[]) {
  const subs: Array<{ endpoint: string; p256dh: string; auth_key: string }> = []
  const batchSize = 150
  for (let i = 0; i < userIds.length; i += batchSize) {
    const slice = userIds.slice(i, i + batchSize)
    const { data, error } = await supabase
      .from('push_subscriptions')
      .select('endpoint, p256dh, auth_key')
      .in('user_id', slice)
    if (error) throw error
    if (data) subs.push(...(data as typeof subs))
  }
  return subs
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildCorsHeaders(req) })
  }
  if (req.method !== 'POST') {
    return jsonResponse(req, { error: 'Method not allowed' }, 405)
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return jsonResponse(req, { error: 'Unauthorized' }, 401)
    }

    const anon = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { data: userData, error: userErr } = await anon.auth.getUser()
    if (userErr || !userData.user) {
      return jsonResponse(req, { error: 'Unauthorized' }, 401)
    }

    const { data: caller, error: callerErr } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userData.user.id)
      .maybeSingle()
    if (callerErr) throw callerErr
    if (!caller) {
      return jsonResponse(req, { error: 'Profile not found' }, 403)
    }
    const callerRole = caller.role as 'student' | 'kaprodi' | 'admin'

    const input = await req.json().catch(() => null)
    if (!input || typeof input !== 'object') {
      return jsonResponse(req, { error: 'Invalid JSON body' }, 400)
    }
    const { user_id, role, event, proposal_id } = input as Record<string, unknown>
    let title = typeof input.title === 'string' ? input.title.trim() : ''
    let body = typeof input.body === 'string' ? input.body.trim() : ''
    let url = sanitizeRelativeUrl(input.url, '/')

    if ((!user_id && !role) || !title) {
      return jsonResponse(req, { error: 'title and (user_id or role) required' }, 400)
    }

    if ((role === 'student' || role === 'admin') && callerRole !== 'admin') {
      return jsonResponse(req, { error: 'Admin only for this broadcast' }, 403)
    }

    if (callerRole === 'student' && role === 'kaprodi') {
      if (event !== 'proposal_submitted' || typeof proposal_id !== 'string') {
        return jsonResponse(req, { error: 'A proposal_submitted event is required' }, 403)
      }
      const { data: proposal, error: propErr } = await supabase
        .from('proposals')
        .select('status')
        .eq('id', proposal_id)
        .eq('student_id', userData.user.id)
        .maybeSingle()
      if (propErr) throw propErr
      if (!proposal || !['submitted', 'under_review'].includes(proposal.status)) {
        return jsonResponse(req, { error: 'Proposal not submitted by caller' }, 403)
      }
      title = 'Pengajuan Judul Baru'
      body = 'Ada pengajuan judul skripsi yang menunggu tinjauan.'
      url = '/kaprodi'
    }

    if (user_id && callerRole !== 'admin') {
      if (callerRole === 'student') {
        return jsonResponse(req, { error: 'Students cannot target a user_id' }, 403)
      }
      const { data: target, error: targetErr } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', String(user_id))
        .maybeSingle()
      if (targetErr) throw targetErr
      if (!target) {
        return jsonResponse(req, { error: 'Recipient not found' }, 404)
      }
      if (callerRole !== 'kaprodi' || target.role !== 'student') {
        return jsonResponse(req, { error: 'Forbidden recipient' }, 403)
      }
    }

    const userIds =
      typeof user_id === 'string' && user_id
        ? [user_id]
        : typeof role === 'string'
          ? await fetchRoleUserIds(role)
          : []

    if (userIds.length === 0) {
      return jsonResponse(req, { sent: 0 })
    }

    if (!vapidPublic || !vapidPrivate) {
      return jsonResponse(
        req,
        { sent: 0, skipped: 'VAPID keys not configured on this function' },
        503,
      )
    }

    const subs = await fetchSubscriptions(userIds)
    if (subs.length === 0) {
      return jsonResponse(req, { sent: 0 })
    }

    const payload = JSON.stringify({ title, body, url })

    const CHUNK = 40
    let fulfilled = 0
    for (let i = 0; i < subs.length; i += CHUNK) {
      const slice = subs.slice(i, i + CHUNK)
      const chunkResults = await Promise.allSettled(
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
      fulfilled += chunkResults.filter((r) => r.status === 'fulfilled').length
      await Promise.all(
        chunkResults.map(async (r, j) => {
          if (
            r.status === 'rejected' &&
            (r.reason?.statusCode === 404 || r.reason?.statusCode === 410)
          ) {
            await supabase.from('push_subscriptions').delete().eq('endpoint', slice[j].endpoint)
          }
        }),
      )
    }

    return jsonResponse(req, { sent: fulfilled })
  } catch (err) {
    console.error('push-notify error:', err)
    return jsonResponse(req, { error: 'Internal server error' }, 500)
  }
})
