import { describe, expect, it } from 'vitest'
import { buildLampiranData, isLampiranAvailable } from '../lampiran'
import type { Profile, Proposal, Supervisor } from '@/lib/supabase/types'

function makeProposal(overrides: Partial<Proposal> = {}): Proposal {
  return {
    id: 'p1',
    client_id: 'c1',
    student_id: 's1',
    academic_year_id: 'y1',
    academic_period_id: 'p1',
    concentration: 'rpl',
    research_theme: 'Tema',
    research_location: 'Palopo',
    proposed_title: 'Judul Skripsi',
    problem_statement: '',
    proposed_solution: '',
    extra_answers: {},
    status: 'approved',
    submission_stage: 'Tahap 1',
    revision_notes: null,
    supervisor_1_id: 'sup1',
    supervisor_2_id: 'sup2',
    approved_by: 'k1',
    approved_at: '2026-07-01T00:00:00.000Z',
    submitted_at: '2026-06-01T00:00:00.000Z',
    created_at: '2026-06-01T00:00:00.000Z',
    updated_at: '2026-07-01T00:00:00.000Z',
    ...overrides,
  }
}

const student: Profile = {
  id: 's1',
  role: 'student',
  nim: '2020001',
  full_name: 'Budi Santoso',
  phone: '0812',
  email: null,
  student_status: 'reguler',
  concentration: 'rpl',
  total_sks: 140,
  current_semester: 7,
  pdk_completed: true,
  is_registered_current_semester: true,
  cohort_year: 2020,
  eligibility_verified_at: null,
  google_email: null,
  created_at: '',
  updated_at: '',
}

const supervisors: Supervisor[] = [
  {
    id: 'sup1',
    full_name: 'Dr. Ani',
    nidn: '111',
    nuptk: null,
    bidang: 'Rekayasa Perangkat Lunak',
    is_active: true,
    created_at: '',
  },
  {
    id: 'sup2',
    full_name: 'Dr. Cahyo',
    nidn: '222',
    nuptk: null,
    bidang: 'Jaringan Komputer',
    is_active: false,
    created_at: '',
  },
]

describe('isLampiranAvailable', () => {
  it('is true only for approved or completed', () => {
    expect(isLampiranAvailable('approved')).toBe(true)
    expect(isLampiranAvailable('completed')).toBe(true)
    expect(isLampiranAvailable('draft')).toBe(false)
    expect(isLampiranAvailable('submitted')).toBe(false)
    expect(isLampiranAvailable('revision_required')).toBe(false)
    expect(isLampiranAvailable('rejected')).toBe(false)
  })
})

describe('buildLampiranData', () => {
  it('maps proposal + related records to printable fields', () => {
    const data = buildLampiranData({
      proposal: makeProposal(),
      student,
      supervisors,
      academicYearLabel: '2025/2026',
    })
    expect(data.studentName).toBe('Budi Santoso')
    expect(data.nim).toBe('2020001')
    expect(data.concentration).toBe('Rekayasa Perangkat Lunak')
    expect(data.title).toBe('Judul Skripsi')
    expect(data.stage).toBe('Tahap 1')
    expect(data.supervisor1).toBe('Dr. Ani')
    expect(data.supervisor2).toBe('Dr. Cahyo')
    expect(data.academicYear).toBe('2025/2026')
    expect(data.approvedAt).toBe('2026-07-01T00:00:00.000Z')
  })

  it('falls back to a dash when data is missing', () => {
    const data = buildLampiranData({
      proposal: makeProposal({ supervisor_1_id: null, supervisor_2_id: null, submission_stage: null }),
      student: null,
      supervisors: [],
      academicYearLabel: '',
    })
    expect(data.studentName).toBe('—')
    expect(data.nim).toBe('—')
    expect(data.supervisor1).toBe('—')
    expect(data.supervisor2).toBe('—')
    expect(data.stage).toBe('—')
    expect(data.academicYear).toBe('—')
  })
})
