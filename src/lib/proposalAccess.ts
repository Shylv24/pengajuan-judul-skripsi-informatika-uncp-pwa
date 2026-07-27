import type { Proposal } from '@/lib/supabase/types'
import type { UserRole } from '@/lib/supabase/types'

/** Students may only open their own proposals; staff may open any (RLS still applies). */
export function canViewProposal(
  proposal: Pick<Proposal, 'student_id'> | null | undefined,
  userId: string | null | undefined,
  role: UserRole | null | undefined,
): boolean {
  if (!proposal || !userId || !role) return false
  if (role === 'student') return proposal.student_id === userId
  if (role === 'kaprodi' || role === 'admin') return true
  return false
}
