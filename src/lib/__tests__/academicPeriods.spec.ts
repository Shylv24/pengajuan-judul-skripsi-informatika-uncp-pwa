import { describe, expect, it } from 'vitest'
import { formatPeriodLabel, TERM_LABELS } from '@/lib/supabase/academicPeriods'

describe('academicPeriods', () => {
  it('formatPeriodLabel combines year and term', () => {
    expect(formatPeriodLabel('2025/2026', 'ganjil')).toBe('2025/2026 Ganjil')
    expect(formatPeriodLabel('2025/2026', 'genap')).toBe('2025/2026 Genap')
  })

  it('TERM_LABELS are Indonesian', () => {
    expect(TERM_LABELS.ganjil).toBe('Ganjil')
    expect(TERM_LABELS.genap).toBe('Genap')
  })
})
