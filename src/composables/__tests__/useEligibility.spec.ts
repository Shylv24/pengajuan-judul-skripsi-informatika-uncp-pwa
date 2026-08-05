import { describe, expect, it } from 'vitest'
import { buildChecklist } from '../useEligibility'
import type { EligibilityRule, Profile } from '@/lib/supabase/types'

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

function makeRule(
  key: string,
  value: string,
  active: boolean = true,
): EligibilityRule {
  return { rule_key: key, rule_value: value, is_active: active, updated_at: '' }
}

const DEFAULT_RULES: EligibilityRule[] = [
  makeRule('min_sks', '130'),
  makeRule('min_semester', '7'),
  makeRule('require_pdk', 'true'),
  makeRule('require_registration', 'true'),
  makeRule('use_payment_import', 'true'),
]

describe('buildChecklist — legacy (no rules passed)', () => {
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

  it('renders the legacy "Registrasi" item when no rules are provided', () => {
    const items = buildChecklist(makeProfile({ is_registered_current_semester: true }))
    expect(items.find((i) => i.short === 'Registrasi')).toBeDefined()
    expect(items.find((i) => i.short === 'Pembayaran')).toBeUndefined()
  })

  it('returns empty for null profile', () => {
    expect(buildChecklist(null)).toEqual([])
  })
})

describe('buildChecklist — rules-aware', () => {
  it('omits inactive numeric rules entirely', () => {
    const rules = [
      makeRule('min_sks', '130', false),
      makeRule('min_semester', '7', false),
      makeRule('require_pdk', 'true', false),
      makeRule('require_registration', 'true', false),
      makeRule('use_payment_import', 'true', false),
    ]
    const items = buildChecklist(makeProfile({ total_sks: 0, current_semester: 1 }), { rules })
    expect(items).toEqual([])
  })

  it('uses configured numeric thresholds', () => {
    const rules = [
      makeRule('min_sks', '100'),
      makeRule('min_semester', '5'),
      makeRule('require_pdk', 'true'),
      makeRule('require_registration', 'true'),
      makeRule('use_payment_import', 'true'),
    ]
    const items = buildChecklist(makeProfile({ total_sks: 100, current_semester: 5 }), { rules })
    expect(items.find((i) => i.short === 'SKS')?.label).toBe('SKS minimal 100')
    expect(items.find((i) => i.short === 'SKS')?.ok).toBe(true)
    expect(items.find((i) => i.short === 'Semester')?.label).toBe('Minimal semester 5')
    expect(items.find((i) => i.short === 'Semester')?.ok).toBe(true)
  })

  it('renders "Pembayaran" item when use_payment_import is active', () => {
    const items = buildChecklist(
      makeProfile({ is_registered_current_semester: false }),
      { rules: DEFAULT_RULES, paymentRecordExists: true },
    )
    const payment = items.find((i) => i.short === 'Pembayaran')
    expect(payment).toBeDefined()
    expect(payment!.ok).toBe(true)
    expect(payment!.value).toBe('Lunas')
    expect(payment!.detail).toBe('Import pembayaran')
  })

  it('"Pembayaran" item fails when no payment record and flag false', () => {
    const items = buildChecklist(
      makeProfile({ is_registered_current_semester: false }),
      { rules: DEFAULT_RULES, paymentRecordExists: false },
    )
    const payment = items.find((i) => i.short === 'Pembayaran')
    expect(payment!.ok).toBe(false)
    expect(payment!.value).toBe('Belum')
  })

  it('"Pembayaran" passes via legacy flag when paymentRecordExists is undefined', () => {
    const items = buildChecklist(
      makeProfile({ is_registered_current_semester: true }),
      { rules: DEFAULT_RULES },
    )
    const payment = items.find((i) => i.short === 'Pembayaran')
    expect(payment!.ok).toBe(true)
    expect(payment!.detail).toBeUndefined()
  })

  it('falls back to "Registrasi" item when use_payment_import is inactive', () => {
    const rules = [
      makeRule('min_sks', '130', false),
      makeRule('min_semester', '7', false),
      makeRule('require_pdk', 'true', false),
      makeRule('require_registration', 'true'),
      makeRule('use_payment_import', 'true', false),
    ]
    const items = buildChecklist(makeProfile({ is_registered_current_semester: true }), { rules })
    expect(items.find((i) => i.short === 'Registrasi')).toBeDefined()
    expect(items.find((i) => i.short === 'Pembayaran')).toBeUndefined()
  })

  it('omits the registration item entirely when require_registration is inactive', () => {
    const rules = [
      makeRule('min_sks', '130', false),
      makeRule('min_semester', '7', false),
      makeRule('require_pdk', 'true', false),
      makeRule('require_registration', 'true', false),
      makeRule('use_payment_import', 'true'),
    ]
    const items = buildChecklist(makeProfile({}), { rules })
    expect(items.find((i) => i.short === 'Pembayaran')).toBeUndefined()
    expect(items.find((i) => i.short === 'Registrasi')).toBeUndefined()
  })

  it('omits the PDK item when require_pdk is inactive', () => {
    const rules = [
      makeRule('min_sks', '130', false),
      makeRule('min_semester', '7', false),
      makeRule('require_pdk', 'true', false),
      makeRule('require_registration', 'true', false),
      makeRule('use_payment_import', 'true', false),
    ]
    const items = buildChecklist(makeProfile({ pdk_completed: false }), { rules })
    expect(items.find((i) => i.short === 'PDK')).toBeUndefined()
  })

  it('a student with low SKS passes when min_sks is inactive', () => {
    const rules = [
      makeRule('min_sks', '130', false),
      makeRule('min_semester', '7', false),
      makeRule('require_pdk', 'true', false),
      makeRule('require_registration', 'true', false),
      makeRule('use_payment_import', 'true', false),
    ]
    const items = buildChecklist(makeProfile({ total_sks: 10 }), { rules })
    expect(items.every((i) => i.ok)).toBe(true)
    expect(items).toEqual([])
  })
})