// Supabase Edge Function (Deno) — Web Push dispatcher.
// Invoked server-side when a proposal status changes. Sends a Web Push
// notification to every subscription registered for the target user.
//
// Required secrets (set via `supabase secrets set`):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:...)
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (provided automatically)
//
// Request body: { user_id?: string, role?: 'kaprodi'|'admin'|'student', title: string, body: string, url?: string }
//   Provide either `user_id` (single recipient) or `role` (all users of that role).

import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2'

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
)

webpush.setVapidDetails(
  Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@example.com',
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!,
)

Deno.serve(async (req) => {
  try {
    const { user_id, role, title, body, url } = await req.json()
    if ((!user_id && !role) || !title) {
      return new Response(JSON.stringify({ error: 'title and (user_id or role) required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    // Resolve the set of recipient user ids.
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

    const results = await Promise.allSettled(
      (subs ?? []).map((s) =>
        webpush.sendNotification(
          {
            endpoint: s.endpoint,
            keys: { p256dh: s.p256dh, auth: s.auth_key },
          },
          payload,
        ),
      ),
    )

    // Clean up expired subscriptions (410 Gone).
    await Promise.all(
      results.map(async (r, i) => {
        if (
          r.status === 'rejected' &&
          (r.reason?.statusCode === 404 || r.reason?.statusCode === 410)
        ) {
          await supabase.from('push_subscriptions').delete().eq('endpoint', subs![i].endpoint)
        }
      }),
    )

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
