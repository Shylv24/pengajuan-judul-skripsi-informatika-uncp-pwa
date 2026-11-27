import {
  CONCENTRATION_LABELS,
  type Concentration,
  type FormField,
  type Profile,
  type Proposal,
  type ProposalReference,
  type ProposalStatus,
  type StudentStatus,
} from '@/lib/supabase/types'
import { getFieldValue, type ProposalFormValues } from '@/lib/formValidation'

const DASH = '—'

/** Lampiran 1 printable once submitted (or later statuses). */
export function isLampiranSatuAvailable(status: ProposalStatus): boolean {
  return status !== 'draft'
}

export interface LampiranSatuSection {
  label: string
  body: string
  fieldKey: string
}

export interface LampiranSatuData {
  studentName: string
  nim: string
  phone: string
  email: string
  studentStatus: StudentStatus | null
  concentration: Concentration | null
  concentrationLabel: string
  academicYear: string
  submissionStage: string
  submittedAt: string | null
  approvedAt: string | null
  status: ProposalStatus
  title: string
  theme: string
  location: string
  softwarePlan: string
  attachmentSections: LampiranSatuSection[]
  references: string[]
  kaprodiName: string
  kaprodiNidn: string
}

export function buildLampiranSatuData(input: {
  proposal: Proposal
  student: Profile | null
  references: ProposalReference[]
  fields: FormField[]
  academicYearLabel: string
  kaprodiName?: string
  kaprodiNidn?: string
}): LampiranSatuData {
  const { proposal, student } = input
  const values: ProposalFormValues = {
    concentration: proposal.concentration,
    proposed_title: proposal.proposed_title,
    research_theme: proposal.research_theme,
    research_location: proposal.research_location,
    problem_statement: proposal.problem_statement,
    proposed_solution: proposal.proposed_solution,
    extra_answers: { ...(proposal.extra_answers ?? {}) },
  }

  const attachmentSections = input.fields
    .filter(
      (f) =>
        f.is_active &&
        f.print_on_attachment &&
        f.field_type !== 'references' &&
        f.field_key !== 'proposed_title' &&
        f.field_key !== 'research_theme' &&
        f.field_key !== 'research_location',
    )
    .map((f) => ({
      label: f.label,
      fieldKey: f.field_key,
      body: getFieldValue(f, values).trim() || DASH,
    }))

  return {
    studentName: student?.full_name || DASH,
    nim: student?.nim || DASH,
    phone: student?.phone || DASH,
    email: student?.email || student?.google_email || DASH,
    studentStatus: student?.student_status ?? null,
    concentration: proposal.concentration,
    concentrationLabel: CONCENTRATION_LABELS[proposal.concentration] ?? DASH,
    academicYear: input.academicYearLabel || DASH,
    submissionStage: proposal.submission_stage || DASH,
    submittedAt: proposal.submitted_at,
    approvedAt: proposal.approved_at,
    status: proposal.status,
    title: proposal.proposed_title || DASH,
    theme: proposal.research_theme || DASH,
    location: proposal.research_location || DASH,
    softwarePlan: values.extra_answers.software_plan?.trim() || DASH,
    attachmentSections,
    references: input.references
      .slice()
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((r) => r.document_url ?? r.citation_text),
    kaprodiName: input.kaprodiName ?? 'Vicky Bin Djusmin, S.Kom., M.Kom.',
    kaprodiNidn: input.kaprodiNidn ?? '0927119004',
  }
}
