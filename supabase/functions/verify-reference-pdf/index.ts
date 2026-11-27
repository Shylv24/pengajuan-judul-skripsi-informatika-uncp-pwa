import { createClient } from 'npm:@supabase/supabase-js@2.110.1'
import { checkPublicPdf, parsePublicPdfUrl, PdfCheckError, type PdfCheckCode } from './pdf.ts'

type ErrorCode = PdfCheckCode | 'unauthorized' | 'forbidden' | 'changed' | 'rate_limited' | 'bad_request'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
const authOptions = { persistSession: false, autoRefreshToken: false }
const server = createClient(supabaseUrl, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: authOptions })

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i
const batchSize = 12
const concurrency = 3

function json(body: object, status = 200) {
  return Response.json(body, { status, headers: { ...corsHeaders, 'Cache-Control': 'no-store' } })
}

function failure(code: ErrorCode, status: number) {
  return json({ code }, status)
}

async function readInput(request: Request): Promise<Record<string, unknown>> {
  const reader = request.body?.getReader()
  if (!reader) return {}
  const decoder = new TextDecoder()
  let input = ''
  let size = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > 8_192) return {}
      input += decoder.decode(value, { stream: true })
    }
    const parsed = JSON.parse(input + decoder.decode())
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  } finally {
    void reader.cancel().catch(() => {})
  }
}

async function reserveChecks(studentId: string, count: number): Promise<boolean> {
  const { data, error } = await server.rpc('reserve_reference_pdf_checks', { p_student_id: studentId, p_count: count })
  if (error) throw error
  return data === true
}

async function persistCheck(proposalId: string, studentId: string, referenceId: string, url: string, add: boolean) {
  const { data, error } = await server.rpc('persist_verified_reference', {
    p_proposal_id: proposalId,
    p_student_id: studentId,
    p_reference_id: referenceId,
    p_document_url: url,
    p_add: add,
  })
  if (error) throw error
  if (!data?.id) throw new Error('Missing reference confirmation')
  return data
}

function errorCode(error: unknown): ErrorCode {
  if (error instanceof PdfCheckError) return error.code
  if (error && typeof error === 'object' && 'code' in error && (error.code === '42501' || error.code === 'P0002')) {
    return 'changed'
  }
  return 'unavailable'
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders })
  if (request.method !== 'POST') return failure('bad_request', 405)

  try {
    const authorization = request.headers.get('Authorization')
    if (!authorization?.startsWith('Bearer ')) return failure('unauthorized', 401)
    const caller = createClient(supabaseUrl, anonKey, {
      auth: authOptions,
      global: { headers: { Authorization: authorization } },
    })
    const { data: auth, error: authError } = await caller.auth.getUser(authorization.slice(7))
    if (authError || !auth.user) return failure('unauthorized', 401)
    const studentId = auth.user.id

    const { action, proposalId, referenceId, url } = await readInput(request)
    if (typeof proposalId !== 'string' || !uuid.test(proposalId) || (action !== 'add' && action !== 'recheck')) {
      return failure('bad_request', 400)
    }
    const [profile, draft] = await Promise.all([
      caller.from('profiles').select('role').eq('id', studentId).maybeSingle(),
      caller.from('proposals').select('id').eq('id', proposalId).eq('student_id', studentId)
        .in('status', ['draft', 'revision_required']).maybeSingle(),
    ])
    if (profile.error || draft.error) throw profile.error ?? draft.error
    if (profile.data?.role !== 'student' || !draft.data) return failure('forbidden', 403)

    if (action === 'add') {
      if (typeof referenceId !== 'string' || !uuid.test(referenceId) || typeof url !== 'string') {
        return failure('bad_request', 400)
      }
      const parsed = parsePublicPdfUrl(url).href
      const { data: existing, error: existingError } = await caller.from('proposal_references').select('*')
        .eq('proposal_id', proposalId).eq('id', referenceId).maybeSingle()
      if (existingError) throw existingError
      if (existing) {
        return existing.document_url === parsed ? json({ reference: existing }) : failure('changed', 409)
      }
      if (!await reserveChecks(studentId, 1)) return failure('rate_limited', 429)
      const checkedUrl = await checkPublicPdf(parsed)
      const reference = await persistCheck(proposalId, studentId, referenceId, checkedUrl, true)
      return json({ reference })
    }

    // Leave time for the submission request after this batch returns.
    const recheckBefore = new Date(Date.now() - 14 * 60_000).toISOString()
    const { data: stale, error: staleError } = await caller.from('proposal_references')
      .select('id, document_url').eq('proposal_id', proposalId).not('document_url', 'is', null)
      .lte('document_verified_at', recheckBefore).order('document_verified_at').order('id').limit(batchSize + 1)
    if (staleError) throw staleError
    const batch = stale.slice(0, batchSize)
    if (batch.length && !await reserveChecks(studentId, batch.length)) return failure('rate_limited', 429)

    const failures: { referenceId: string; code: ErrorCode }[] = []
    for (let offset = 0; offset < batch.length; offset += concurrency) {
      const results = await Promise.all(batch.slice(offset, offset + concurrency).map(async (reference) => {
        try {
          await checkPublicPdf(reference.document_url)
          await persistCheck(proposalId, studentId, reference.id, reference.document_url, false)
          return null
        } catch (error) {
          return { referenceId: reference.id, code: errorCode(error) }
        }
      }))
      failures.push(...results.filter((result) => result !== null))
    }
    return json({ failures, more: stale.length > batchSize })
  } catch (error) {
    const code = errorCode(error)
    if (code === 'unavailable') console.error('Reference PDF verification unavailable')
    return failure(code, code === 'unavailable' ? 503 : code === 'changed' ? 409 : 422)
  }
})
