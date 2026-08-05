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
    expect(items.find((i) => i.label === 'Minimal semester 7')?.ok).toBe(false)
    expect(items.find((i) => i.label.includes('PDK'))?.ok).toBe(false)
  })

  it('includes a "Pembayaran" item that respects the paymentRecordExists option', () => {
    const items = buildChecklist(makeProfile({ is_registered_current_semester: false }), {
      paymentRecordExists: true,
    })
    const payment = items.find((i) => i.short === 'Pembayaran')
    expect(payment).toBeDefined()
    expect(payment!.ok).toBe(true)
    expect(payment!.value).toBe('Lunas')
    expect(payment!.detail).toBe('Import pembayaran')
  })

  it('"Pembayaran" item fails when no payment record and flag false', () => {
    const items = buildChecklist(
      makeProfile({ is_registered_current_semester: false }),
      { paymentRecordExists: false },
    )
    const payment = items.find((i) => i.short === 'Pembayaran')
    expect(payment!.ok).toBe(false)
    expect(payment!.value).toBe('Belum')
  })

  it('"Pembayaran" item passes via legacy flag when paymentRecordExists is undefined', () => {
    const items = buildChecklist(makeProfile({ is_registered_current_semester: true }))
    const payment = items.find((i) => i.short === 'Pembayaran')
    expect(payment!.ok).toBe(true)
    // No detail string when relying on the legacy flag.
    expect(payment!.detail).toBeUndefined()
  })

  it('returns empty for null profile', () => {
    expect(buildChecklist(null)).toEqual([])
  })
})
