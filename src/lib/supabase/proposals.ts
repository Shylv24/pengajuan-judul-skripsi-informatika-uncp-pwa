import { supabase } from './client'
import type { ApprovalLog, Proposal, ProposalStatus } from './types'

export async function getAcademicYearLabel(id: string): Promise<string> {
  const { data, error } = await supabase
    .from('academic_years')
    .select('label')
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return data?.label ?? ''
}

export async function getCurrentAcademicYearId(): Promise<string | null> {
  const { data, error } = await supabase
    .from('academic_years')
    .select('id')
    .eq('is_current', true)
    .maybeSingle()
  if (error) throw error
  return data?.id ?? null
}

export async function listMyProposals(studentId: string): Promise<Proposal[]> {
  const { data, error } = await supabase
    .from('proposals')
    .select('*')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as Proposal[]
}

export async function getProposal(id: string): Promise<Proposal | null> {
  const { data, error } = await supabase.from('proposals').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return (data as Proposal) ?? null
}

export async function getProposalByClientId(clientId: string): Promise<Proposal | null> {
  const { data, error } = await supabase
    .from('proposals')
    .select('*')
    .eq('client_id', clientId)
    .maybeSingle()
  if (error) throw error
  return (data as Proposal) ?? null
}

// Upsert by client_id keeps offline replays idempotent.
export async function upsertProposal(payload: Partial<Proposal>): Promise<Proposal> {
  const { data, error } = await supabase
    .from('proposals')
    .upsert(payload, { onConflict: 'client_id' })
    .select('*')
    .single()
  if (error) throw error
  return data as Proposal
}

export async function submitProposal(id: string): Promise<Proposal> {
  const { data, error } = await supabase
    .from('proposals')
    .update({ status: 'submitted' })
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw error
  return data as Proposal
}

export async function deleteProposal(id: string): Promise<void> {
  const { error } = await supabase.from('proposals').delete().eq('id', id)
  if (error) throw error
}

// ---- Kaprodi review queue ------------------------------------------
export async function listReviewQueue(): Promise<Proposal[]> {
  const { data, error } = await supabase
    .from('proposals')
    .select('*')
    .in('status', ['submitted', 'under_review'])
    .order('submitted_at', { ascending: true })
  if (error) throw error
  return (data ?? []) as Proposal[]
}

export async function listAllProposals(): Promise<Proposal[]> {
  const { data, error } = await supabase
    .from('proposals')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as Proposal[]
}

interface DecisionInput {
  id: string
  status: Extract<ProposalStatus, 'approved' | 'revision_required' | 'rejected' | 'under_review'>
  notes?: string | null
  submissionStage?: string | null
  supervisor1Id?: string | null
  supervisor2Id?: string | null
  actorId: string
}

export async function decideProposal(input: DecisionInput): Promise<Proposal> {
  const patch: Partial<Proposal> = { status: input.status }
  if (input.status === 'approved') {
    patch.approved_by = input.actorId
    patch.approved_at = new Date().toISOString()
    patch.submission_stage = input.submissionStage ?? null
    patch.supervisor_1_id = input.supervisor1Id ?? null
    patch.supervisor_2_id = input.supervisor2Id ?? null
  }
  if (input.status === 'revision_required' || input.status === 'rejected') {
    patch.revision_notes = input.notes ?? null
  }

  const { data, error } = await supabase
    .from('proposals')
    .update(patch)
    .eq('id', input.id)
    .select('*')
    .single()
  if (error) throw error

  await addLog({
    proposal_id: input.id,
    actor_id: input.actorId,
    action: input.status,
    notes: input.notes ?? null,
  })
  return data as Proposal
}

export async function addLog(entry: {
  proposal_id: string
  actor_id: string | null
  action: string
  notes?: string | null
}): Promise<void> {
  const { error } = await supabase.from('approval_logs').insert(entry)
  if (error) throw error
}

export async function listLogs(proposalId: string): Promise<ApprovalLog[]> {
  const { data, error } = await supabase
    .from('approval_logs')
    .select('*')
    .eq('proposal_id', proposalId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as ApprovalLog[]
}
