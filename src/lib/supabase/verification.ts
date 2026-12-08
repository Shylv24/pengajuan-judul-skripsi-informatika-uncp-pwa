import { supabase } from './client'
import type { EligibilityVerificationRequest, Profile, VerificationRequestStatus } from './types'

export async function checkNimAvailable(nim: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('check_nim_available', { p_nim: nim }).single()
  if (error) throw error
  return Boolean(data)
}

export async function requestEligibilityVerification(note?: string): Promise<string> {
  const { data, error } = await supabase
    .rpc('request_eligibility_verification', { p_note: note ?? null })
    .single()
  if (error) throw error
  return data as string
}

export async function getMyLatestVerificationRequest(): Promise<EligibilityVerificationRequest | null> {
  const { data, error } = await supabase
    .from('eligibility_verification_requests')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return (data as EligibilityVerificationRequest | null) ?? null
}

export type VerificationRequestWithStudent = EligibilityVerificationRequest & {
  student: Pick<Profile,
    | 'id' | 'full_name' | 'nim' | 'phone' | 'email' | 'cohort_year' | 'concentration'
    | 'total_sks' | 'current_semester' | 'pdk_completed' | 'is_registered_current_semester'
  > | null
}

export async function listPendingVerificationRequests(page?: {
  offset: number
  limit: number
}): Promise<VerificationRequestWithStudent[]> {
  let query = supabase
    .from('eligibility_verification_requests')
    .select(
      `
      *,
      student:profiles!eligibility_verification_requests_student_id_fkey (
        id, full_name, nim, phone, email, cohort_year, concentration,
        total_sks, current_semester, pdk_completed, is_registered_current_semester
      )
    `,
    )
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
  if (page) {
    query = query.order('id').range(page.offset, page.offset + page.limit - 1)
  }
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as VerificationRequestWithStudent[]
}

export async function countPendingVerificationRequests(): Promise<number> {
  const { count, error } = await supabase
    .from('eligibility_verification_requests')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'pending')
  if (error) throw error
  return count ?? 0
}

export async function reviewVerificationRequest(input: {
  requestId: string
  status: Extract<VerificationRequestStatus, 'approved' | 'rejected'>
  adminNote?: string
  profilePatch: Partial<
    Pick<
      Profile,
      | 'nim'
      | 'phone'
      | 'concentration'
      | 'cohort_year'
      | 'total_sks'
      | 'current_semester'
      | 'pdk_completed'
      | 'is_registered_current_semester'
    >
  >
  studentId: string
  reviewerId: string
}): Promise<void> {
  const now = new Date().toISOString()

  if (input.status === 'approved') {
    const { error: profileErr } = await supabase
      .from('profiles')
      .update({ ...input.profilePatch, eligibility_verified_at: now })
      .eq('id', input.studentId)
    if (profileErr) throw profileErr
  }

  const { error: reqErr } = await supabase
    .from('eligibility_verification_requests')
    .update({
      status: input.status,
      admin_note: input.adminNote?.trim() || null,
      reviewed_by: input.reviewerId,
      reviewed_at: now,
      updated_at: now,
    })
    .eq('id', input.requestId)
  if (reqErr) throw reqErr
}
