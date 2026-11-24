import { supabase } from './client'
import type { ProposalReference } from './types'

const BUCKET = 'references'

export async function listReferences(proposalId: string): Promise<ProposalReference[]> {
  const { data, error } = await supabase
    .from('proposal_references')
    .select('*')
    .eq('proposal_id', proposalId)
    .order('sort_order')
  if (error) throw error
  return (data ?? []) as ProposalReference[]
}

export async function addReference(ref: {
  proposal_id: string
  citation_text: string
  sort_order: number
  file_path?: string | null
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

export async function uploadReferenceFile(
  proposalId: string,
  file: File,
): Promise<string> {
  const path = `${proposalId}/${crypto.randomUUID()}-${file.name}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    upsert: false,
    contentType: file.type,
  })
  if (error) throw error
  return path
}

export async function referenceFileUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60 * 10)
  if (error) throw error
  return data.signedUrl
}
