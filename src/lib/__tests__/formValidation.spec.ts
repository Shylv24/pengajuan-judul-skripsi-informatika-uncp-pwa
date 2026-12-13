import { describe, expect, it } from 'vitest'
import { getFormFieldErrors, type ProposalFormValues } from '../formValidation'
import type { FormField } from '@/lib/supabase/types'

function makeField(overrides: Partial<FormField>): FormField {
  return {
    id: 'f1',
    field_key: 'custom_notes',
    label: 'Catatan Tambahan',
    help_text: '',
    field_type: 'long_text',
    storage_kind: 'extra',
    proposal_column: null,
    min_words: 5,
    min_count: null,
    required: false,
    options: [],
    sort_order: 10,
    is_active: true,
    is_system: false,
    print_on_cover: false,
    print_on_attachment: true,
    created_at: '',
    updated_at: '',
    ...overrides,
  }
}

const baseValues: ProposalFormValues = {
  concentration: 'rpl',
  proposed_title: 'Judul',
  research_theme: 'Tema',
  research_location: 'Palopo',
  problem_statement: '',
  proposed_solution: '',
  extra_answers: {},
}

describe('getFormFieldErrors', () => {
  it('allows an optional long_text field with min_words to stay empty', () => {
    const errors = getFormFieldErrors([makeField({ required: false, min_words: 5 })], baseValues, 0)
    expect(errors).toEqual({})
  })

  it('enforces min_words on an optional long_text field when non-empty', () => {
    const errors = getFormFieldErrors(
      [makeField({ required: false, min_words: 5 })],
      { ...baseValues, extra_answers: { custom_notes: 'hanya tiga kata' } },
      0,
    )
    expect(errors['proposal-field-f1']).toContain('minimal 5 kata')
  })

  it('accepts an optional long_text field meeting min_words', () => {
    const errors = getFormFieldErrors(
      [makeField({ required: false, min_words: 5 })],
      { ...baseValues, extra_answers: { custom_notes: 'satu dua tiga empat lima' } },
      0,
    )
    expect(errors).toEqual({})
  })

  it('requires non-empty text on required fields before min_words check', () => {
    const errors = getFormFieldErrors([makeField({ required: true, min_words: 5 })], baseValues, 0)
    expect(errors['proposal-field-f1']).toBe('Catatan Tambahan wajib diisi.')
  })
})
