import { supabase } from './client'
import { getCurrentAcademicPeriodId } from './academicPeriods'
import type { ApprovalLog, Proposal, ProposalStatus, ProposalTitleSimilarity } from './types'

/** List/dashboard columns — excludes long text blobs (problem/solution/extra). */
export const PROPOSAL_LIST_COLUMNS =
  'id, client_id, student_id, academic_year_id, academic_period_id, concentration, research_theme, research_location, proposed_title, status, submission_stage, revision_notes, supervisor_1_id, supervisor_2_id, approved_by, approved_at, submitted_at, created_at, updated_at' as const

/** Lean student notification columns. */
export const PROPOSAL_NOTIFY_COLUMNS =
  'id, proposed_title, status, revision_notes, updated_at, submitted_at' as const

export type ProposalListItem = Proposal

export type ProposalWithStudent = Proposal & {
  student?: {
    id: string
    full_name: string
    nim?: string | null
    cohort_year?: number | null
  } | null
}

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

export { getCurrentAcademicPeriodId, getCurrentAcademicPeriod } from './academicPeriods'

export async function listMyProposals(studentId: string): Promise<Proposal[]> {
  const { data, error } = await supabase
    .from('proposals')
    .select(PROPOSAL_LIST_COLUMNS)
    .eq('student_id', studentId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []).map(normalizeListRow)
}

export async function getProposal(id: string): Promise<Proposal | null> {
  const { data, error } = await supabase.from('proposals').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return data ? normalizeFullRow(data) : null
}

export async function getProposalTitleSimilarity(id: string): Promise<ProposalTitleSimilarity> {
  const { data, error } = await supabase.rpc('get_proposal_title_similarity', { p_proposal_id: id })
  if (error) throw error
  if (!Array.isArray(data?.matches) || typeof data.archive_count !== 'number') {
    throw new Error('Hasil pemeriksaan kemiripan belum tersedia.')
  }
  return data as ProposalTitleSimilarity
}

export async function getProposalByClientId(clientId: string): Promise<Proposal | null> {
  const { data, error } = await supabase
    .from('proposals')
    .select('*')
    .eq('client_id', clientId)
    .maybeSingle()
  if (error) throw error
  return data ? normalizeFullRow(data) : null
}

type DraftFields = Pick<Proposal, 'concentration' | 'research_theme' | 'research_location' |
  'proposed_title' | 'problem_statement' | 'proposed_solution' | 'extra_answers'>

export async function writeProposalDraft(
  fields: DraftFields,
  identity: Pick<Proposal, 'client_id' | 'student_id' | 'academic_year_id' | 'academic_period_id'>,
  serverVersion?: string,
): Promise<Proposal | null> {
  const proposals = supabase.from('proposals')
  const write = serverVersion
    ? proposals.update(fields)
      .eq('client_id', identity.client_id)
      .eq('student_id', identity.student_id)
      .eq('updated_at', serverVersion)
      .in('status', ['draft', 'revision_required'])
    : proposals.upsert({ ...fields, ...identity, status: 'draft' }, {
      onConflict: 'client_id',
      ignoreDuplicates: true,
    })
  const { data, error } = await write.select('*').maybeSingle()
  if (error) throw error
  return data?.id ? normalizeFullRow(data) : null
}

export async function submitProposal(id: string, serverVersion: string): Promise<Proposal | null> {
  const { data, error } = await supabase
    .from('proposals')
    .update({ status: 'submitted' })
    .eq('id', id)
    .eq('updated_at', serverVersion)
    .in('status', ['draft', 'revision_required'])
    .select('*')
    .maybeSingle()
  if (error) throw error
  return data?.id ? normalizeFullRow(data) : null
}

export async function deleteProposal(id: string): Promise<void> {
  const { error } = await supabase.from('proposals').delete().eq('id', id)
  if (error) throw error
}

// ---- Kaprodi review queue ------------------------------------------
export async function listReviewQueue(opts?: {
  periodId?: string | null
  allPeriods?: boolean
}): Promise<ProposalWithStudent[]> {
  let query = supabase
    .from('proposals')
    .select(`${PROPOSAL_LIST_COLUMNS}, student:profiles!proposals_student_id_fkey(id, full_name, nim, cohort_year)`)
    .in('status', ['submitted', 'under_review'])
    .order('submitted_at', { ascending: true })
  if (!opts?.allPeriods) {
    const periodId = opts?.periodId ?? (await getCurrentAcademicPeriodId())
    if (!periodId) return []
    query = query.eq('academic_period_id', periodId)
  }
  const { data, error } = await query
  if (error) throw error
  return (data ?? []).map((row) => normalizeStaffRow(row))
}

export async function listAllProposals(opts?: {
  limit?: number
  offset?: number
  periodId?: string | null
  allPeriods?: boolean
}): Promise<ProposalWithStudent[]> {
  const limit = opts?.limit ?? 200
  const offset = opts?.offset ?? 0
  let query = supabase
    .from('proposals')
    .select(`${PROPOSAL_LIST_COLUMNS}, student:profiles!proposals_student_id_fkey(id, full_name, nim, cohort_year)`)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1)
  if (!opts?.allPeriods) {
    const periodId = opts?.periodId ?? (await getCurrentAcademicPeriodId())
    if (!periodId) return []
    query = query.eq('academic_period_id', periodId)
  }
  const { data, error } = await query
  if (error) throw error
  return (data ?? []).map((row) => normalizeStaffRow(row))
}

export async function countProposalsByStatuses(
  statuses: ProposalStatus[],
  opts?: { periodId?: string | null; allPeriods?: boolean },
): Promise<number> {
  let query = supabase
    .from('proposals')
    .select('id', { count: 'exact', head: true })
    .in('status', statuses)
  if (!opts?.allPeriods) {
    const periodId = opts?.periodId ?? (await getCurrentAcademicPeriodId())
    if (!periodId) return 0
    query = query.eq('academic_period_id', periodId)
  }
  const { count, error } = await query
  if (error) throw error
  return count ?? 0
}

interface DecisionInput {
  id: string
  status: Extract<ProposalStatus, 'approved' | 'revision_required' | 'rejected'>
  notes?: string | null
  actorId: string
}

export async function decideProposal(input: DecisionInput): Promise<Proposal> {
  // Preferred path: atomic server RPC (update + audit log in one roundtrip).
  // Falls back to the legacy two-step when migration 0022 is not applied yet.
  try {
    const { data, error } = await supabase.rpc('decide_proposal', {
      p_proposal_id: input.id,
      p_status: input.status,
      p_notes: input.notes ?? null,
    })
    if (error) throw error
    const row = data as Record<string, unknown> | null
    if (!row || !row.id) throw new Error('decide_proposal returned empty result')
    return normalizeFullRow(row)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    // RPC missing (function not deployed) — PostgREST returns 404 PGRST202.
    if (!/PGRST202|could not find|function .* does not exist/i.test(msg)) throw err
  }

  const patch: Partial<Proposal> = { status: input.status }
  if (input.status === 'approved') {
    patch.approved_by = input.actorId
    patch.approved_at = new Date().toISOString()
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
  return normalizeFullRow(data)
}

/** Admin assigns Pembimbing I & II after Kaprodi title approval. */
export async function assignProposalSupervisors(input: {
  id: string
  supervisor1Id: string
  supervisor2Id: string | null
  actorId: string
}): Promise<Proposal> {
  // Preferred path: atomic server RPC (update + audit log in one roundtrip).
  // Falls back to the legacy two-step when migration 0023 is not applied yet.
  try {
    const { data, error } = await supabase.rpc('assign_proposal_supervisors', {
      p_proposal_id: input.id,
      p_supervisor_1_id: input.supervisor1Id,
      p_supervisor_2_id: input.supervisor2Id ?? null,
    })
    if (error) throw error
    const row = data as Record<string, unknown> | null
    if (!row || !row.id) throw new Error('assign_proposal_supervisors returned empty result')
    return normalizeFullRow(row)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    // RPC missing (function not deployed) — PostgREST returns 404 PGRST202.
    if (!/PGRST202|could not find|function .* does not exist/i.test(msg)) throw err
  }

  const bothAssigned = Boolean(input.supervisor1Id && input.supervisor2Id)
  const patch: Partial<Proposal> = {
    supervisor_1_id: input.supervisor1Id,
    supervisor_2_id: input.supervisor2Id,
    status: bothAssigned ? 'completed' : 'approved',
  }

  const { data, error } = await supabase
    .from('proposals')
    .update(patch)
    .eq('id', input.id)
    .in('status', ['approved', 'completed'])
    .select('*')
    .single()
  if (error) throw error

  await addLog({
    proposal_id: input.id,
    actor_id: input.actorId,
    action: 'assigned_supervisors',
    notes: bothAssigned
      ? 'Pembimbing I & II ditetapkan; status selesai.'
      : 'Pembimbing I ditetapkan (Pembimbing II belum).',
  })
  return normalizeFullRow(data)
}

/** Approved / completed proposals for admin supervisor assignment. */
export async function listApprovedForAssignment(opts?: {
  limit?: number
  offset?: number
  periodId?: string | null
  allPeriods?: boolean
}): Promise<ProposalWithStudent[]> {
  const limit = opts?.limit ?? 200
  let query = supabase
    .from('proposals')
    .select(`${PROPOSAL_LIST_COLUMNS}, student:profiles!proposals_student_id_fkey(id, full_name, nim, cohort_year)`)
    .in('status', ['approved', 'completed'])
    .order('approved_at', { ascending: false })
  const offset = opts?.offset
  query = offset === undefined
    ? query.limit(limit)
    : query.order('id').range(offset, offset + limit - 1)
  if (!opts?.allPeriods) {
    const periodId = opts?.periodId ?? (await getCurrentAcademicPeriodId())
    if (!periodId) return []
    query = query.eq('academic_period_id', periodId)
  }
  const { data, error } = await query
  if (error) throw error
  return (data ?? []).map((row) => normalizeStaffRow(row))
}

/** Lean rows for the admin notification badge — no student join, no long text. */
export async function listApprovedNeedingSupervisors(opts?: {
  limit?: number
  periodId?: string | null
  allPeriods?: boolean
}): Promise<Pick<Proposal, 'id' | 'proposed_title' | 'approved_at' | 'updated_at' | 'supervisor_1_id' | 'supervisor_2_id'>[]> {
  const limit = opts?.limit ?? 50
  let query = supabase
    .from('proposals')
    .select('id, proposed_title, approved_at, updated_at, supervisor_1_id, supervisor_2_id')
    .in('status', ['approved', 'completed'])
    .or('supervisor_1_id.is.null,supervisor_2_id.is.null')
    .order('approved_at', { ascending: false })
    .limit(limit)
  if (!opts?.allPeriods) {
    const periodId = opts?.periodId ?? (await getCurrentAcademicPeriodId())
    if (!periodId) return []
    query = query.eq('academic_period_id', periodId)
  }
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as Pick<
    Proposal,
    'id' | 'proposed_title' | 'approved_at' | 'updated_at' | 'supervisor_1_id' | 'supervisor_2_id'
  >[]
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

function emptyExtras(): Pick<Proposal, 'problem_statement' | 'proposed_solution' | 'extra_answers'> {
  return { problem_statement: '', proposed_solution: '', extra_answers: {} }
}

function normalizeListRow(row: Record<string, unknown>): Proposal {
  const base = row as unknown as Proposal
  return {
    ...base,
    problem_statement:
      typeof row.problem_statement === 'string' ? row.problem_statement : '',
    proposed_solution:
      typeof row.proposed_solution === 'string' ? row.proposed_solution : '',
    extra_answers:
      row.extra_answers && typeof row.extra_answers === 'object'
        ? (row.extra_answers as Record<string, string>)
        : {},
  }
}

function normalizeFullRow(row: Record<string, unknown>): Proposal {
  return {
    ...emptyExtras(),
    ...(row as unknown as Proposal),
    extra_answers:
      row.extra_answers && typeof row.extra_answers === 'object'
        ? (row.extra_answers as Record<string, string>)
        : {},
  }
}

function normalizeStaffRow(row: Record<string, unknown>): ProposalWithStudent {
  const student = row.student as
    | { id: string; full_name: string; nim?: string | null; cohort_year?: number | null }
    | null
    | undefined
  const base = normalizeListRow(row)
  return { ...base, student: student ?? null }
}
