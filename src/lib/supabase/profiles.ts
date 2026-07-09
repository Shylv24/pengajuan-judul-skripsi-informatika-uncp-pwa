import { supabase } from './client'
import type { EligibilityResult, Profile } from './types'

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single()
  if (error) {
    if (error.code === 'PGRST116') return null
    throw error
  }
  return data as Profile
}

export async function listStudents(): Promise<Profile[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('role', 'student')
    .order('full_name')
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
