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

const INTERNAL_SYSTEM_KEYS = ['staff_login_path', 'staff_portal_enabled']

export async function isStaffPortalEnabled(): Promise<boolean> {
  const { data, error } = await supabase
    .from('eligibility_rules')
    .select('rule_value')
    .eq('rule_key', 'staff_portal_enabled')
    .maybeSingle()
  if (error) throw error
  return data?.rule_value !== 'false'
}

export async function listRules(): Promise<EligibilityRule[]> {
  const { data, error } = await supabase.from('eligibility_rules').select('*').order('rule_key')
  if (error) throw error
  return ((data ?? []) as EligibilityRule[]).filter(
    (rule) => !INTERNAL_SYSTEM_KEYS.includes(rule.rule_key),
  )
}

export async function updateRule(ruleKey: string, ruleValue: string): Promise<void> {
  if (INTERNAL_SYSTEM_KEYS.includes(ruleKey)) {
    throw new Error('Pengaturan sistem internal hanya dapat diubah melalui Superadmin CLI.')
  }
  const { error } = await supabase
    .from('eligibility_rules')
    .update({ rule_value: ruleValue, updated_at: new Date().toISOString() })
    .eq('rule_key', ruleKey)
  if (error) throw error
}

export async function updateRuleActive(ruleKey: string, isActive: boolean): Promise<void> {
  if (INTERNAL_SYSTEM_KEYS.includes(ruleKey)) {
    throw new Error('Pengaturan sistem internal hanya dapat diubah melalui Superadmin CLI.')
  }
  const { error } = await supabase
    .from('eligibility_rules')
    .update({ is_active: isActive, updated_at: new Date().toISOString() })
    .eq('rule_key', ruleKey)
  if (error) throw error
}

export async function updateRuleFull(
  ruleKey: string,
  patch: { ruleValue?: string; isActive?: boolean },
): Promise<void> {
  if (INTERNAL_SYSTEM_KEYS.includes(ruleKey)) {
    throw new Error('Pengaturan sistem internal hanya dapat diubah melalui Superadmin CLI.')
  }
  const update: Record<string, unknown> = { updated_at: new Date().toISOString() }
  if (patch.ruleValue !== undefined) update.rule_value = patch.ruleValue
  if (patch.isActive !== undefined) update.is_active = patch.isActive
  const { error } = await supabase.from('eligibility_rules').update(update).eq('rule_key', ruleKey)
  if (error) throw error
}
