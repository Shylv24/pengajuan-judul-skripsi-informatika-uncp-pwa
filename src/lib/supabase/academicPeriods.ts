import { supabase } from './client'
import type { AcademicPeriod, AcademicTerm, AcademicYear } from './types'

export const TERM_LABELS: Record<AcademicTerm, string> = {
  ganjil: 'Ganjil',
  genap: 'Genap',
}

export function formatPeriodLabel(yearLabel: string, term: AcademicTerm): string {
  return `${yearLabel} ${TERM_LABELS[term]}`
}

export async function listAcademicYears(): Promise<AcademicYear[]> {
  const { data, error } = await supabase
    .from('academic_years')
    .select('*')
    .order('label', { ascending: false })
  if (error) throw error
  return (data ?? []) as AcademicYear[]
}

export async function listAcademicPeriods(): Promise<AcademicPeriod[]> {
  const { data, error } = await supabase
    .from('academic_periods')
    .select('*, academic_year:academic_years(id, label, is_current, created_at)')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []).map(normalizePeriodRow)
}

export async function getCurrentAcademicPeriod(): Promise<AcademicPeriod | null> {
  const { data, error } = await supabase
    .from('academic_periods')
    .select('*, academic_year:academic_years(id, label, is_current, created_at)')
    .eq('is_current', true)
    .maybeSingle()
  if (error) throw error
  return data ? normalizePeriodRow(data) : null
}

export async function getCurrentAcademicPeriodId(): Promise<string | null> {
  const period = await getCurrentAcademicPeriod()
  return period?.id ?? null
}

export async function getAcademicPeriodLabel(id: string): Promise<string> {
  const { data, error } = await supabase
    .from('academic_periods')
    .select('term, academic_year:academic_years(label)')
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  if (!data) return ''
  const yearRaw = data.academic_year as unknown
  const year = Array.isArray(yearRaw)
    ? (yearRaw[0] as { label: string } | undefined)
    : (yearRaw as { label: string } | null)
  const term = data.term as AcademicTerm
  return year ? formatPeriodLabel(year.label, term) : TERM_LABELS[term]
}

export async function createAcademicYear(
  label: string,
  opts?: { createPeriods?: boolean },
): Promise<AcademicYear> {
  const trimmed = label.trim()
  if (!trimmed) throw new Error('Label tahun ajaran wajib diisi.')

  const { data, error } = await supabase
    .from('academic_years')
    .insert({ label: trimmed, is_current: false })
    .select('*')
    .single()
  if (error) throw error

  if (opts?.createPeriods !== false) {
    await createAcademicPeriod(data.id, 'ganjil').catch(() => {})
    await createAcademicPeriod(data.id, 'genap').catch(() => {})
  }

  return data as AcademicYear
}

export async function createAcademicPeriod(
  academicYearId: string,
  term: AcademicTerm,
): Promise<AcademicPeriod> {
  const { data, error } = await supabase
    .from('academic_periods')
    .insert({ academic_year_id: academicYearId, term, is_current: false })
    .select('*, academic_year:academic_years(id, label, is_current, created_at)')
    .single()
  if (error) {
    if (error.code === '23505') throw new Error('Periode ini sudah ada.')
    throw error
  }
  return normalizePeriodRow(data)
}

export async function setCurrentPeriod(periodId: string): Promise<void> {
  const { error } = await supabase.rpc('set_current_academic_period', {
    p_period_id: periodId,
  })
  if (error) throw error
}

function normalizePeriodRow(row: Record<string, unknown>): AcademicPeriod {
  const yearRaw = row.academic_year as Record<string, unknown> | null | undefined
  const year = yearRaw
    ? ({
        id: String(yearRaw.id),
        label: String(yearRaw.label),
        is_current: Boolean(yearRaw.is_current),
        created_at: String(yearRaw.created_at),
      } satisfies AcademicYear)
    : null

  const term = row.term as AcademicTerm
  const yearLabel = year?.label ?? ''

  return {
    id: String(row.id),
    academic_year_id: String(row.academic_year_id),
    term,
    is_current: Boolean(row.is_current),
    created_at: String(row.created_at),
    academic_year: year,
    label: yearLabel ? formatPeriodLabel(yearLabel, term) : TERM_LABELS[term],
  }
}
