import { describe, expect, it } from 'vitest'
import { validateFormFields, getFieldValue, type ProposalFormValues } from '@/lib/formValidation'
import type { FormField } from '@/lib/supabase/types'
import { buildLampiranSatuData, isLampiranSatuAvailable } from '../lampiranSatu'
import type { Profile, Proposal } from '@/lib/supabase/types'

function field(partial: Partial<FormField> & Pick<FormField, 'field_key' | 'label' | 'field_type'>): FormField {
  return {
    id: partial.id ?? partial.field_key,
    help_text: '',
    storage_kind: partial.storage_kind ?? 'proposal_column',
    proposal_column: partial.proposal_column ?? null,
    min_words: partial.min_words ?? null,
    min_count: partial.min_count ?? null,
    required: partial.required ?? true,
    sort_order: partial.sort_order ?? 0,
    is_active: partial.is_active ?? true,
    is_system: true,
    print_on_cover: false,
    print_on_attachment: true,
    options: [],
    created_at: '',
    updated_at: '',
    ...partial,
  }
}

const baseValues: ProposalFormValues = {
  concentration: 'rpl',
  proposed_title: 'Judul',
  research_theme: 'Tema',
  research_location: 'Palopo',
  problem_statement: Array(300).fill('kata').join(' '),
  proposed_solution: Array(200).fill('kata').join(' '),
  extra_answers: { software_plan: 'Vue + Supabase' },
}

describe('validateFormFields', () => {
  it('passes when required fields and word counts are met', () => {
    const fields = [
      field({
        field_key: 'problem_statement',
        label: 'Temuan Masalah',
        field_type: 'long_text',
        proposal_column: 'problem_statement',
        min_words: 300,
      }),
      field({
        field_key: 'software_plan',
        label: 'Rencana Software',
        field_type: 'long_text',
        storage_kind: 'extra',
        proposal_column: null,
      }),
      field({
        field_key: 'references',
        label: 'Referensi',
        field_type: 'references',
        storage_kind: 'extra',
        proposal_column: null,
        min_count: 5,
      }),
    ]
    expect(validateFormFields(fields, baseValues, 5)).toBeNull()
  })

  it('fails when references are below min_count', () => {
    const fields = [
      field({
        field_key: 'references',
        label: 'Referensi',
        field_type: 'references',
        storage_kind: 'extra',
        proposal_column: null,
        min_count: 5,
      }),
    ]
    expect(validateFormFields(fields, baseValues, 2)).toMatch(/Referensi/)
  })

  it('reads extra answers by field key', () => {
    const f = field({
      field_key: 'software_plan',
      label: 'Rencana Software',
      field_type: 'long_text',
      storage_kind: 'extra',
      proposal_column: null,
    })
    expect(getFieldValue(f, baseValues)).toBe('Vue + Supabase')
  })
})

describe('lampiranSatu', () => {
  it('is unavailable for draft', () => {
    expect(isLampiranSatuAvailable('draft')).toBe(false)
    expect(isLampiranSatuAvailable('submitted')).toBe(true)
  })

  it('builds printable attachment sections', () => {
    const proposal: Proposal = {
      id: 'p1',
      client_id: 'c1',
      student_id: 's1',
      academic_year_id: 'y1',
      academic_period_id: 'p1',
      concentration: 'desain_web',
      research_theme: 'Tema',
      research_location: 'Palopo',
      proposed_title: 'Judul',
      problem_statement: 'Masalah panjang',
      proposed_solution: 'Solusi panjang',
      extra_answers: { software_plan: 'PWA Vue' },
      status: 'submitted',
      submission_stage: null,
      revision_notes: null,
      supervisor_1_id: null,
      supervisor_2_id: null,
      approved_by: null,
      approved_at: null,
      submitted_at: '2026-07-01T00:00:00.000Z',
      created_at: '',
      updated_at: '',
    }
    const student: Profile = {
      id: 's1',
      role: 'student',
      nim: '2204411184',
      full_name: 'Agung',
      phone: '08',
      email: 'a@x.com',
      student_status: 'reguler',
      concentration: 'desain_web',
      total_sks: 140,
      current_semester: 7,
      pdk_completed: true,
      is_registered_current_semester: true,
      cohort_year: 2022,
      eligibility_verified_at: null,
      google_email: null,
      created_at: '',
      updated_at: '',
    }
    const data = buildLampiranSatuData({
      proposal,
      student,
      references: [
        {
          id: 'r1',
          proposal_id: 'p1',
          citation_text: 'Ref 1',
          sort_order: 0,
          file_path: 'p1/legacy.pdf',
          document_url: null,
          document_verified_at: null,
          created_at: '',
        },
        {
          id: 'r2',
          proposal_id: 'p1',
          citation_text: 'https://jurnal.example.edu/makalah.pdf',
          sort_order: 1,
          file_path: null,
          document_url: 'https://jurnal.example.edu/makalah.pdf',
          document_verified_at: '2026-07-01T00:00:00.000Z',
          created_at: '',
        },
      ],
      fields: [
        field({
          field_key: 'problem_statement',
          label: 'Temuan Masalah',
          field_type: 'long_text',
          proposal_column: 'problem_statement',
        }),
        field({
          field_key: 'software_plan',
          label: 'Rencana Software',
          field_type: 'long_text',
          storage_kind: 'extra',
          proposal_column: null,
        }),
      ],
      academicYearLabel: '2025/2026',
    })
    expect(data.studentName).toBe('Agung')
    expect(data.softwarePlan).toBe('PWA Vue')
    expect(data.attachmentSections).toHaveLength(2)
    expect(data.references).toEqual(['Ref 1', 'https://jurnal.example.edu/makalah.pdf'])
  })
})
