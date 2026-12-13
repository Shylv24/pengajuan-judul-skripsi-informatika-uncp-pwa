import { supabase } from './client'
import { formatPeriodLabel } from './academicPeriods'
import type { EligibilityResult, Profile } from './types'

export const STUDENT_DIRECTORY_COLUMNS = 'id, full_name, nim, role' as const

export type StudentDirectoryItem = Pick<Profile, 'id' | 'full_name' | 'nim' | 'role'>

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single()
  if (error) {
    if (error.code === 'PGRST116') return null
    throw error
  }
  return data as Profile
}

/** Full student roster — prefer searchStudents / listStudentDirectory for large cohorts. */
export async function listStudents(opts?: {
  limit?: number
  offset?: number
}): Promise<Profile[]> {
  const limit = opts?.limit ?? 500
  const offset = opts?.offset ?? 0
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('role', 'student')
    .order('full_name')
    .range(offset, offset + limit - 1)
  if (error) throw error
  return (data ?? []) as Profile[]
}

/** Lean id→name map for Kaprodi/admin list UIs (avoids full profile payloads). */
export async function listStudentDirectory(): Promise<StudentDirectoryItem[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select(STUDENT_DIRECTORY_COLUMNS)
    .eq('role', 'student')
    .order('full_name')
    .limit(2000)
  if (error) throw error
  return (data ?? []) as StudentDirectoryItem[]
}

export async function searchStudents(
  query: string,
  opts?: { limit?: number; offset?: number; periodId?: string | null },
): Promise<Profile[]> {
  const limit = opts?.limit ?? 50
  const offset = opts?.offset ?? 0
  const q = query.trim()

  // Preferred path: single server RPC (migration 0021) with trgm indexes.
  try {
    const { data, error } = await supabase.rpc('search_students', {
      p_q: q,
      p_period_id: opts?.periodId ?? null,
      p_limit: limit,
      p_offset: offset,
    })
    if (error) throw error
    return (Array.isArray(data) ? data : []) as Profile[]
  } catch (err) {
    const code = (err as { code?: string })?.code ?? ''
    const msg = err instanceof Error ? err.message : String(err)
    if (code !== 'PGRST202' && !/PGRST202|function .* does not exist/i.test(msg)) throw err
  }

  // Legacy fallback (pre-0021): two-step fetch + filter.
  if (opts?.periodId) {
    // Bounded inner fetch: RPC search_students (migration 0021+) replaces this
    // client-side two-step once deployed. Kept lean to avoid unbounded IN lists.
    const { data: proposalRows, error: proposalError } = await supabase
      .from('proposals')
      .select('student_id')
      .eq('academic_period_id', opts.periodId)
      .limit(500)
    if (proposalError) throw proposalError
    const studentIds = [...new Set((proposalRows ?? []).map((r) => r.student_id as string))]
    if (studentIds.length === 0) return []

    let builder = supabase
      .from('profiles')
      .select('*')
      .eq('role', 'student')
      .in('id', studentIds)
      .order('full_name')
      .range(offset, offset + limit - 1)
    if (q) builder = applyStudentSearchFilter(builder, q)
    const { data, error } = await builder
    if (error) throw error
    return (data ?? []) as Profile[]
  }

  let builder = supabase
    .from('profiles')
    .select('*')
    .eq('role', 'student')
    .order('full_name')
    .range(offset, offset + limit - 1)

  if (q) builder = applyStudentSearchFilter(builder, q)

  const { data, error } = await builder
  if (error) throw error
  return (data ?? []) as Profile[]
}

function applyStudentSearchFilter<T extends { or: (filters: string) => T }>(
  builder: T,
  q: string,
): T {
  const escaped = q.replace(/[%_,.()'\\]/g, ' ').trim()
  if (!escaped) return builder
  const pattern = `%${escaped}%`
  const filters = [
    `full_name.ilike.${pattern}`,
    `nim.ilike.${pattern}`,
    `phone.ilike.${pattern}`,
    `email.ilike.${pattern}`,
    `google_email.ilike.${pattern}`,
  ]
  const asYear = Number(escaped)
  if (Number.isInteger(asYear) && asYear >= 2000 && asYear <= 2100) {
    filters.push(`cohort_year.eq.${asYear}`)
  }
  return builder.or(filters.join(','))
}

export async function getStudentPeriodLabels(
  studentIds: string[],
): Promise<Map<string, string>> {
  if (studentIds.length === 0) return new Map()
  const map = new Map<string, string>()
  // Chunk the IN list to stay within URL/query limits on large rosters.
  const CHUNK = 200
  for (let i = 0; i < studentIds.length; i += CHUNK) {
    const slice = studentIds.slice(i, i + CHUNK)
    const { data, error } = await supabase
      .from('proposals')
      .select('student_id, academic_period_id, academic_period:academic_periods(term, academic_year:academic_years(label))')
      .in('student_id', slice)
      .order('created_at', { ascending: false })
    if (error) throw error

    for (const row of data ?? []) {
      const sid = row.student_id as string
      if (map.has(sid)) continue
      const periodRaw = row.academic_period as unknown
      const period = Array.isArray(periodRaw) ? periodRaw[0] : periodRaw
      const typed = period as {
        term: 'ganjil' | 'genap'
        academic_year: { label: string } | { label: string }[] | null
      } | null
      if (!typed) continue
      const yearRaw = typed.academic_year
      const year = Array.isArray(yearRaw) ? yearRaw[0] : yearRaw
      if (year?.label) {
        map.set(sid, formatPeriodLabel(year.label, typed.term))
      }
    }
  }
  return map
}

export async function updateProfile(id: string, patch: Partial<Profile>): Promise<void> {
  const { error } = await supabase.from('profiles').update(patch).eq('id', id)
  if (error) throw error
}

export async function checkEligibility(studentId: string): Promise<EligibilityResult> {
  const { data, error } = await supabase
    .rpc('check_student_eligibility', { p_student: studentId })
    .single()
  if (error) throw error
  return data as EligibilityResult
}

export async function isSubmissionDayOpen(): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_submission_day_open')
  if (error) throw error
  return Boolean(data)
}
