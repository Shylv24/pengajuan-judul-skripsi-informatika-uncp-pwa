import { supabase } from './client'
import type { EligibilityRule, SubmissionSchedule } from './types'

export { listAcademicYears } from './academicPeriods'

export async function listSchedules(academicPeriodId: string): Promise<SubmissionSchedule[]> {
  const { data, error } = await supabase
    .from('submission_schedules')
    .select('*')
    .eq('academic_period_id', academicPeriodId)
    .order('day_of_week')
  if (error) throw error
  return (data ?? []) as SubmissionSchedule[]
}

export async function setScheduleDay(
  academicPeriodId: string,
  dayOfWeek: number,
  isActive: boolean,
): Promise<void> {
  const { error } = await supabase
    .from('submission_schedules')
    .upsert(
      { academic_period_id: academicPeriodId, day_of_week: dayOfWeek, is_active: isActive },
      { onConflict: 'academic_period_id,day_of_week' },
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
