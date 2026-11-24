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
//   - role=kaprodi / user_id: any authenticated user (existing submit/review flows)

import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2'

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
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

Deno.serve(async (req) => {
  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const anon = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: userData, error: userErr } = await anon.auth.getUser()
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const { data: caller } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userData.user.id)
      .maybeSingle()
    if (!caller) {
      return new Response(JSON.stringify({ error: 'Profile not found' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    const callerRole = caller.role as 'student' | 'kaprodi' | 'admin'

    const input = await req.json()
    const { user_id, role, event, proposal_id } = input
    let { title, body, url } = input
    if ((!user_id && !role) || !title) {
      return new Response(JSON.stringify({ error: 'title and (user_id or role) required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if ((role === 'student' || role === 'admin') && callerRole !== 'admin') {
      return new Response(JSON.stringify({ error: 'Admin only for this broadcast' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    // Student submit notification: require a server-verified event and own
    // submitted proposal; replace client-supplied content with fixed copy.
    if (callerRole === 'student' && role === 'kaprodi') {
      if (event !== 'proposal_submitted' || typeof proposal_id !== 'string') {
        return new Response(JSON.stringify({ error: 'A proposal_submitted event is required' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      const { data: proposal } = await supabase
        .from('proposals')
        .select('status')
        .eq('id', proposal_id)
        .eq('student_id', userData.user.id)
        .maybeSingle()
      if (!proposal || !['submitted', 'under_review'].includes(proposal.status)) {
        return new Response(JSON.stringify({ error: 'Proposal not submitted by caller' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      title = 'Pengajuan Judul Baru'
      body = 'Ada pengajuan judul skripsi yang menunggu tinjauan.'
      url = '/kaprodi'
    }

    // Students may only notify the Kaprodi role (submit event). They may not
    // address an arbitrary user_id. Kaprodi may notify students; Admin may
    // notify anyone.
    if (user_id && callerRole !== 'admin') {
      if (callerRole === 'student') {
        return new Response(JSON.stringify({ error: 'Students cannot target a user_id' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      const { data: target } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user_id)
        .maybeSingle()
      if (!target) {
        return new Response(JSON.stringify({ error: 'Recipient not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      if (callerRole !== 'kaprodi' || target.role !== 'student') {
        return new Response(JSON.stringify({ error: 'Forbidden recipient' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        })
      }
    }

    let userIds: string[] = []
    if (user_id) {
      userIds = [user_id]
    } else {
      const { data: profiles, error: profErr } = await supabase
        .from('profiles')
        .select('id')
        .eq('role', role)
      if (profErr) throw profErr
      userIds = (profiles ?? []).map((p) => p.id)
    }

    if (userIds.length === 0) {
      return new Response(JSON.stringify({ sent: 0 }), {
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const { data: subs, error } = await supabase
      .from('push_subscriptions')
      .select('*')
      .in('user_id', userIds)

    if (error) throw error

    const payload = JSON.stringify({ title, body, url: url ?? '/' })

    // VAPID not configured — degrade gracefully instead of throwing per-send.
    if (!vapidPublic || !vapidPrivate) {
      return new Response(
        JSON.stringify({ sent: 0, skipped: 'VAPID keys not configured on this function' }),
        { status: 503, headers: { 'Content-Type': 'application/json' } },
      )
    }

    // Chunk fan-out to avoid Edge memory/timeout spikes under large subscriber sets.
    const CHUNK = 40
    const results: PromiseSettledResult<unknown>[] = []
    for (let i = 0; i < (subs ?? []).length; i += CHUNK) {
      const slice = (subs ?? []).slice(i, i + CHUNK)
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
      results.push(...chunkResults)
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

    return new Response(JSON.stringify({ sent: results.length }), {
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }
})
