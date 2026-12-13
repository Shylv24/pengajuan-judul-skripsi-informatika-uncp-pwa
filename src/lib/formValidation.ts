import { wordCount } from '@/lib/wordCount'
import type {
  Concentration,
  FormField,
  Proposal,
  ProposalColumnKey,
} from '@/lib/supabase/types'

export type ProposalFormValues = {
  concentration: Concentration | null
  proposed_title: string
  research_theme: string
  research_location: string
  problem_statement: string
  proposed_solution: string
  extra_answers: Record<string, string>
}

export function getFieldValue(field: FormField, values: ProposalFormValues): string {
  if (field.field_type === 'references') return ''
  if (field.storage_kind === 'proposal_column' && field.proposal_column) {
    return values[field.proposal_column] ?? ''
  }
  return values.extra_answers[field.field_key] ?? ''
}

export function setFieldValue(
  field: FormField,
  values: ProposalFormValues,
  next: string,
): void {
  if (field.field_type === 'references') return
  if (field.storage_kind === 'proposal_column' && field.proposal_column) {
    values[field.proposal_column] = next
    return
  }
  values.extra_answers[field.field_key] = next
}

export function valuesFromProposal(p: Proposal): ProposalFormValues {
  return {
    concentration: p.concentration,
    proposed_title: p.proposed_title,
    research_theme: p.research_theme,
    research_location: p.research_location,
    problem_statement: p.problem_statement,
    proposed_solution: p.proposed_solution,
    extra_answers: { ...(p.extra_answers ?? {}) },
  }
}

export function validateFormFields(
  fields: FormField[],
  values: ProposalFormValues,
  referenceCount: number,
): string | null {
  return Object.values(getFormFieldErrors(fields, values, referenceCount))[0] ?? null
}

export function getFormFieldErrors(
  fields: FormField[],
  values: ProposalFormValues,
  referenceCount: number,
): Record<string, string> {
  const errors: Record<string, string> = {}
  if (!values.concentration) errors['proposal-concentration'] = 'Pilih konsentrasi penelitian terlebih dahulu.'

  for (const field of fields) {
    if (!field.is_active) continue
    const inputId = `proposal-field-${field.id}`

    if (field.field_type === 'references') {
      const min = field.min_count ?? 0
      if (field.required && min > 0 && referenceCount < min) {
        errors[inputId] = `${field.label} minimal ${min} item (saat ini ${referenceCount}).`
      }
      continue
    }

    const text = getFieldValue(field, values).trim()
    if (field.required && !text) {
      errors[inputId] = `${field.label} wajib diisi.`
      continue
    }
    if (text && field.min_words && field.min_words > 0) {
      const count = wordCount(text)
      if (count < field.min_words) {
        errors[inputId] = `${field.label} minimal ${field.min_words} kata (saat ini ${count}).`
      }
    }
  }
  return errors
}

export function isProposalColumnKey(key: string): key is ProposalColumnKey {
  return (
    key === 'problem_statement' ||
    key === 'proposed_solution' ||
    key === 'proposed_title' ||
    key === 'research_theme' ||
    key === 'research_location'
  )
}
