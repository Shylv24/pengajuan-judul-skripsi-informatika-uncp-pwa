import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from './client'
import type { ProposalReference } from './types'

const BUCKET = 'references'

export async function listReferences(proposalId: string): Promise<ProposalReference[]> {
  const { data, error } = await supabase
    .from('proposal_references')
    .select('*')
    .eq('proposal_id', proposalId)
    .order('sort_order')
    .order('created_at')
    .order('id')
  if (error) throw error
  return (data ?? []) as ProposalReference[]
}

export async function addReference(ref: {
  proposal_id: string
  citation_text: string
  sort_order: number
}): Promise<ProposalReference> {
  const { data, error } = await supabase
    .from('proposal_references')
    .insert(ref)
    .select('*')
    .single()
  if (error) throw error
  return data as ProposalReference
}

export async function deleteReference(id: string): Promise<void> {
  const { error } = await supabase.from('proposal_references').delete().eq('id', id)
  if (error) throw error
}

interface VerificationResponse {
  reference?: ProposalReference
  failures?: { referenceId: string; code: string }[]
  more?: boolean
}

const verificationMessages: Record<string, string> = {
  invalid_url: 'Gunakan tautan HTTPS ke PDF yang bisa dibuka publik.',
  inaccessible: 'PDF tidak dapat dibuka publik. Periksa aksesnya atau ganti tautannya.',
  not_pdf: 'Tautan mengarah ke halaman atau berkas lain. Salin tautan langsung ke PDF.',
  unauthorized: 'Sesi Anda berakhir. Silakan masuk kembali.',
  forbidden: 'Referensi hanya dapat diperiksa untuk draf Anda yang masih bisa diedit.',
  changed: 'Draf atau referensi sudah berubah. Muat ulang pengajuan, lalu coba lagi.',
  rate_limited: 'Pemeriksaan tautan mencapai batas sementara. Tunggu sebentar, lalu coba lagi.',
  unavailable: 'Layanan pemeriksaan PDF belum merespons. Coba lagi sebentar lagi.',
}

function verificationMessage(code: unknown): string {
  return typeof code === 'string' && Object.hasOwn(verificationMessages, code)
    ? verificationMessages[code]
    : verificationMessages.unavailable
}

async function verifyReferencePdf(body: {
  action: 'add' | 'recheck'
  proposalId: string
  referenceId?: string
  url?: string
}): Promise<VerificationResponse> {
  const { data, error } = await supabase.functions.invoke<VerificationResponse>('verify-reference-pdf', { body })
  if (error instanceof FunctionsHttpError) {
    const response: Response = error.context
    const result = await response.json().catch(() => null)
    throw new Error(verificationMessage(result?.code ?? (response.status === 401 ? 'unauthorized' : undefined)))
  }
  if (error || !data) throw new Error(verificationMessages.unavailable)
  return data
}

export async function addDocumentReference(proposalId: string, referenceId: string, url: string): Promise<ProposalReference> {
  const { reference } = await verifyReferencePdf({ action: 'add', proposalId, referenceId, url })
  if (!reference?.id) throw new Error(verificationMessages.unavailable)
  return reference
}

export async function recheckDocumentReferences(proposalId: string): Promise<Record<string, string>> {
  for (;;) {
    const { failures, more } = await verifyReferencePdf({ action: 'recheck', proposalId })
    if (!Array.isArray(failures)) throw new Error(verificationMessages.unavailable)
    if (failures.length || !more) {
      return Object.fromEntries(failures.map(({ referenceId, code }) => [referenceId, verificationMessage(code)]))
    }
  }
}

export async function referenceFileUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60 * 10)
  if (error) throw error
  return data.signedUrl
}
