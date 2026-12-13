// Lightweight diagnostics for Web Push VAPID configuration.
// Returns fingerprints only — never the raw keys.
// Auth: admin JWT required.
//
// Deploy: bunx supabase functions deploy push-diag

import { createClient } from 'npm:@supabase/supabase-js@2'
import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const admin = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

function normalize(key: string): string {
  return key.trim().replace(/^["']|["']$/g, '')
}

async function fingerprint(key: string): Promise<string> {
  const data = new TextEncoder().encode(normalize(key))
  const buf = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(buf).slice(0, 8))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function publicKeyByteLength(key: string): number | null {
  try {
    const normalized = normalize(key)
    const padding = '='.repeat((4 - (normalized.length % 4)) % 4)
    const base64 = (normalized + padding).replace(/-/g, '+').replace(/_/g, '/')
    return atob(base64).length
  } catch {
    return null
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildCorsHeaders(req) })
  }
  if (req.method !== 'POST') {
    return jsonResponse(req, { ok: false, reason: 'method_not_allowed' }, 405)
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return jsonResponse(req, { ok: false, reason: 'unauthorized' }, 401)
    }

    const anon = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { data: userData, error: userErr } = await anon.auth.getUser()
    if (userErr || !userData.user) {
      return jsonResponse(req, { ok: false, reason: 'unauthorized' }, 401)
    }

    const { data: profile, error: profErr } = await admin
      .from('profiles')
      .select('role')
      .eq('id', userData.user.id)
      .maybeSingle()
    if (profErr) throw profErr
    if (profile?.role !== 'admin') {
      return jsonResponse(req, { ok: false, reason: 'forbidden' }, 403)
    }

    const pub = Deno.env.get('VAPID_PUBLIC_KEY') ?? ''
    const priv = Deno.env.get('VAPID_PRIVATE_KEY') ?? ''
    const subject = Deno.env.get('VAPID_SUBJECT') ?? ''

    if (!normalize(pub) || !normalize(priv)) {
      return jsonResponse(req, { ok: false, reason: 'secrets_missing' })
    }

    const normPub = normalize(pub)
    const bytes = publicKeyByteLength(normPub)

    return jsonResponse(req, {
      ok: true,
      publicKeyChars: normPub.length,
      publicKeyBytes: bytes,
      fingerprint: await fingerprint(normPub),
      hasPrivateKey: Boolean(normalize(priv)),
      hasSubject: Boolean(subject.trim()),
    })
  } catch (err) {
    console.error('push-diag error:', err)
    return jsonResponse(req, { ok: false, reason: 'internal_error' }, 500)
  }
})
