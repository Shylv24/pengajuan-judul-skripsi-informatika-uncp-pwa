// Lightweight diagnostics for Web Push VAPID configuration.
// Returns fingerprints only — never the raw keys.
//
// Deploy: bunx supabase functions deploy push-diag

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

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: cors })
  }

  try {
    const pub = Deno.env.get('VAPID_PUBLIC_KEY') ?? ''
    const priv = Deno.env.get('VAPID_PRIVATE_KEY') ?? ''
    const subject = Deno.env.get('VAPID_SUBJECT') ?? ''

    if (!normalize(pub) || !normalize(priv)) {
      return new Response(
        JSON.stringify({ ok: false, reason: 'secrets_missing' }),
        { headers: { ...cors, 'Content-Type': 'application/json' } },
      )
    }

    const normPub = normalize(pub)
    const bytes = publicKeyByteLength(normPub)

    return new Response(
      JSON.stringify({
        ok: true,
        publicKeyChars: normPub.length,
        publicKeyBytes: bytes,
        fingerprint: await fingerprint(normPub),
        hasPrivateKey: Boolean(normalize(priv)),
        hasSubject: Boolean(subject.trim()),
      }),
      { headers: { ...cors, 'Content-Type': 'application/json' } },
    )
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, reason: String(err) }), {
      status: 500,
      headers: { ...cors, 'Content-Type': 'application/json' },
    })
  }
})
