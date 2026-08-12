import {
  CONCENTRATION_LABELS,
  type Profile,
  type Proposal,
  type ProposalStatus,
  type Supervisor,
} from '@/lib/supabase/types'

const DASH = '—'

/** Lampiran 2 (Form Judul) is only available once Admin has assigned both supervisors (status: completed). */
export function isLampiranAvailable(status: ProposalStatus): boolean {
  return status === 'approved' || status === 'completed'
}

export interface LampiranData {
  studentName: string
  nim: string
  concentration: string
  concentrationKey: string | null
  phone: string
  email: string
  title: string
  theme: string
  location: string
  stage: string
  supervisor1: string
  supervisor2: string
  academicYear: string
  approvedAt: string | null
  status: ProposalStatus
}

/**
 * Flatten a proposal + related records into the fields printed on Lampiran 2.
 * Pure/synchronous so it can be unit-tested without Supabase.
 */
export function buildLampiranData(input: {
  proposal: Proposal
  student: Profile | null
  supervisors: Supervisor[]
  academicYearLabel: string
}): LampiranData {
  const nameById = new Map(input.supervisors.map((s) => [s.id, s.full_name]))
  const { proposal, student } = input
  return {
    studentName: student?.full_name || DASH,
    nim: student?.nim || DASH,
    concentration: CONCENTRATION_LABELS[proposal.concentration] ?? DASH,
    concentrationKey: proposal.concentration ?? null,
    phone: student?.phone || DASH,
    email: student?.email || student?.google_email || DASH,
    title: proposal.proposed_title || DASH,
    theme: proposal.research_theme || DASH,
    location: proposal.research_location || DASH,
    stage: proposal.submission_stage || DASH,
    supervisor1: (proposal.supervisor_1_id && nameById.get(proposal.supervisor_1_id)) || DASH,
    supervisor2: (proposal.supervisor_2_id && nameById.get(proposal.supervisor_2_id)) || DASH,
    academicYear: input.academicYearLabel || DASH,
    approvedAt: proposal.approved_at,
    status: proposal.status,
  }
}
