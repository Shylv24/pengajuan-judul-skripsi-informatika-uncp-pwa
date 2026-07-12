import { supabase } from './client'
import type { AcademicYear, EligibilityRule, SubmissionSchedule } from './types'

export async function listAcademicYears(): Promise<AcademicYear[]> {
  const { data, error } = await supabase
    .from('academic_years')
    .select('*')
    .order('label', { ascending: false })
  if (error) throw error
  return (data ?? []) as AcademicYear[]
}

export async function listSchedules(academicYearId: string): Promise<SubmissionSchedule[]> {
  const { data, error } = await supabase
    .from('submission_schedules')
    .select('*')
    .eq('academic_year_id', academicYearId)
    .order('day_of_week')
  if (error) throw error
  return (data ?? []) as SubmissionSchedule[]
}

export async function setScheduleDay(
  academicYearId: string,
  dayOfWeek: number,
  isActive: boolean,
): Promise<void> {
  const { error } = await supabase
    .from('submission_schedules')
    .upsert(
      { academic_year_id: academicYearId, day_of_week: dayOfWeek, is_active: isActive },
      { onConflict: 'academic_year_id,day_of_week' },
    )
  if (error) throw error
}

export async function listRules(): Promise<EligibilityRule[]> {
  const { data, error } = await supabase.from('eligibility_rules').select('*').order('rule_key')
  if (error) throw error
  return (data ?? []) as EligibilityRule[]
}

export async function updateRule(ruleKey: string, ruleValue: string): Promise<void> {
  const { error } = await supabase
    .from('eligibility_rules')
    .update({ rule_value: ruleValue, updated_at: new Date().toISOString() })
    .eq('rule_key', ruleKey)
  if (error) throw error
}
