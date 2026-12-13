import { supabase } from './client'
import type { Concentration } from './types'

const OAUTH_CALLBACK_PATH = '/auth/callback'

export function getOAuthRedirectUrl(): string {
  return `${window.location.origin}${OAUTH_CALLBACK_PATH}`
}

export async function signInWithGoogle(): Promise<void> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: getOAuthRedirectUrl(),
      queryParams: { prompt: 'select_account' },
    },
  })
  if (error) throw error
}

export async function linkGoogleIdentity(): Promise<void> {
  const { error } = await supabase.auth.linkIdentity({
    provider: 'google',
    options: {
      redirectTo: `${getOAuthRedirectUrl()}?link=1`,
      queryParams: { prompt: 'select_account' },
    },
  })
  if (error) throw error
}

export interface StudentOnboardingCohort {
  academic_period_id: string
  period_label: string
  minimum_semester: number
  maximum_semester: number
  cohort_year: number
  estimated_semester: number
}

export async function listStudentOnboardingCohorts(): Promise<StudentOnboardingCohort[]> {
  const { data, error } = await supabase.rpc('get_student_onboarding_cohorts')
  if (error) throw error
  return (data ?? []) as StudentOnboardingCohort[]
}

export async function completeGoogleStudentProfile(input: {
  nim: string
  phone: string
  fullName: string
  concentration: Concentration
  cohortYear: number
  academicPeriodId: string | null
}): Promise<void> {
  const { error } = await supabase.rpc('complete_google_student_academic_profile', {
    p_nim: input.nim,
    p_phone: input.phone,
    p_full_name: input.fullName,
    p_concentration: input.concentration,
    p_cohort_year: input.cohortYear,
    p_period_id: input.academicPeriodId,
  })
  if (error) throw error
}

export async function completeStudentAcademicProfile(input: {
  concentration: Concentration
  cohortYear: number
  academicPeriodId: string | null
  fullName?: string
  phone?: string
}): Promise<void> {
  const { error } = await supabase.rpc('complete_student_academic_profile', {
    p_concentration: input.concentration,
    p_cohort_year: input.cohortYear,
    p_period_id: input.academicPeriodId,
    p_full_name: input.fullName ?? null,
    p_phone: input.phone ?? null,
  })
  if (error) throw error
}

export async function syncGoogleEmailFromIdentity(): Promise<void> {
  const { error } = await supabase.rpc('sync_google_email_from_identity')
  if (error) throw error
}

export async function checkGoogleEmailAvailable(email: string): Promise<boolean> {
  const { data, error } = await supabase
    .rpc('check_google_email_available', { p_email: email })
    .single()
  if (error) throw error
  return Boolean(data)
}

/** Gmail linked to this auth user via Google identity provider. */
export function getLinkedGoogleEmail(
  identities: { provider: string; identity_data?: Record<string, unknown> }[] | undefined,
): string | null {
  const google = identities?.find((i) => i.provider === 'google')
  const email = google?.identity_data?.email
  return typeof email === 'string' ? email.toLowerCase() : null
}

export async function hasGoogleIdentity(): Promise<boolean> {
  const { data, error } = await supabase.auth.getUser()
  if (error) throw error
  return Boolean(data.user?.identities?.some((i) => i.provider === 'google'))
}
