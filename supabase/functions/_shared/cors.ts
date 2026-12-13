const DEFAULT_ALLOWED_ORIGINS = [
  'https://pengajuskripsiuncp.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
]

function parseAllowedOrigins(): string[] {
  const configured = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean)
  return configured.length > 0 ? configured : DEFAULT_ALLOWED_ORIGINS
}

export function buildCorsHeaders(
  req: Request,
  extraHeaders: string[] = [],
): Record<string, string> {
  const origin = req.headers.get('Origin')?.trim() ?? ''
  const allowed = parseAllowedOrigins()
  const isVercelPreview = /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)
  const allowOrigin =
    origin && (allowed.includes(origin) || isVercelPreview)
      ? origin
      : allowed[0]

  const allowHeaders = [
    'authorization',
    'x-client-info',
    'apikey',
    'content-type',
    ...extraHeaders,
  ].join(', ')

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': allowHeaders,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  }
}

export function jsonResponse(
  req: Request,
  body: unknown,
  status = 200,
  extraHeaders: string[] = [],
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...buildCorsHeaders(req, extraHeaders),
    },
  })
}

/** Accept only same-origin relative paths starting with a single '/'. */
export function sanitizeRelativeUrl(raw: unknown, fallback = '/'): string {
  if (typeof raw !== 'string') return fallback
  const trimmed = raw.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback
  }
  return trimmed
}

/** Constant-time string comparison via SHA-256 digests. */
export async function timingSafeEqualStrings(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder()
  const [da, db] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ])
  const ba = new Uint8Array(da)
  const bb = new Uint8Array(db)
  let diff = 0
  for (let i = 0; i < ba.length; i++) {
    diff |= ba[i] ^ bb[i]
  }
  return diff === 0
}
