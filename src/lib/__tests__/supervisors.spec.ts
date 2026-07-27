import { describe, expect, it } from 'vitest'
import { validateSupervisorInput } from '@/lib/supabase/supervisors'

describe('validateSupervisorInput', () => {
  it('requires full name and bidang', () => {
    expect(validateSupervisorInput({ full_name: '', bidang: 'AI' })).toMatch(/nama/i)
    expect(validateSupervisorInput({ full_name: 'Dr. X', bidang: '' })).toMatch(/bidang/i)
  })

  it('requires at least NIDN or NUPTK', () => {
    expect(
      validateSupervisorInput({ full_name: 'Dr. X', bidang: 'AI', nidn: '', nuptk: '' }),
    ).toMatch(/NIDN|NUPTK/i)
  })

  it('accepts NIDN only', () => {
    expect(
      validateSupervisorInput({ full_name: 'Dr. X', bidang: 'AI', nidn: '123', nuptk: null }),
    ).toBeNull()
  })

  it('accepts NUPTK only', () => {
    expect(
      validateSupervisorInput({ full_name: 'Dr. X', bidang: 'AI', nuptk: '456' }),
    ).toBeNull()
  })

  it('trims whitespace on NUPTK', () => {
    expect(
      validateSupervisorInput({
        full_name: 'Dr. Budi',
        bidang: 'AI',
        nuptk: ' 9876543210 ',
      }),
    ).toBeNull()
  })
})
