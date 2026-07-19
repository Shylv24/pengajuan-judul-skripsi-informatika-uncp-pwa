import { supabase } from './client'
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
  opts?: { limit?: number; offset?: number },
): Promise<Profile[]> {
  const limit = opts?.limit ?? 50
  const offset = opts?.offset ?? 0
  const q = query.trim()
  let builder = supabase
    .from('profiles')
    .select('*')
    .eq('role', 'student')
    .order('full_name')
    .range(offset, offset + limit - 1)

  if (q) {
    const escaped = q.replace(/[%_,.()\"'\\]/g, ' ').trim()
    if (escaped) {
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
      builder = builder.or(filters.join(','))
    }
  }

  const { data, error } = await builder
  if (error) throw error
  return (data ?? []) as Profile[]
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
