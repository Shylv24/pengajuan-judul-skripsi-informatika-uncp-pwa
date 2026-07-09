import { describe, expect, it } from 'vitest'
import { buildChecklist } from '../useEligibility'
import type { Profile } from '@/lib/supabase/types'

function makeProfile(overrides: Partial<Profile>): Profile {
  return {
    id: 'x',
    role: 'student',
    nim: '2204411184',
    full_name: 'Test',
    phone: null,
    email: null,
    student_status: 'reguler',
    concentration: 'desain_web',
    total_sks: 130,
    current_semester: 7,
    pdk_completed: true,
    is_registered_current_semester: true,
    cohort_year: 2022,
    eligibility_verified_at: null,
    google_email: null,
    created_at: '',
    updated_at: '',
    ...overrides,
  }
}

describe('buildChecklist', () => {
  it('all pass for an eligible student', () => {
    const items = buildChecklist(makeProfile({}))
    expect(items.every((i) => i.ok)).toBe(true)
  })

  it('flags SKS below 130', () => {
    const items = buildChecklist(makeProfile({ total_sks: 120 }))
    expect(items.find((i) => i.label.includes('SKS'))?.ok).toBe(false)
  })

  it('flags semester below 7 and missing PDK', () => {
    const items = buildChecklist(makeProfile({ current_semester: 6, pdk_completed: false }))
    expect(items.find((i) => i.label.includes('semester'))?.ok).toBe(false)
    expect(items.find((i) => i.label.includes('PDK'))?.ok).toBe(false)
  })

  it('returns empty for null profile', () => {
    expect(buildChecklist(null)).toEqual([])
  })
})
