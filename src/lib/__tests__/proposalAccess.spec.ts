import { describe, expect, it } from 'vitest'
import { canViewProposal } from '@/lib/proposalAccess'

describe('canViewProposal', () => {
  const proposal = { student_id: 'student-1' }

  it('allows students to view their own proposal', () => {
    expect(canViewProposal(proposal, 'student-1', 'student')).toBe(true)
  })

  it('denies students viewing another student proposal', () => {
    expect(canViewProposal(proposal, 'student-2', 'student')).toBe(false)
  })

  it('allows kaprodi and admin to view any proposal', () => {
    expect(canViewProposal(proposal, 'staff-1', 'kaprodi')).toBe(true)
    expect(canViewProposal(proposal, 'staff-2', 'admin')).toBe(true)
  })

  it('denies when proposal or auth is missing', () => {
    expect(canViewProposal(null, 'student-1', 'student')).toBe(false)
    expect(canViewProposal(proposal, null, 'student')).toBe(false)
    expect(canViewProposal(proposal, 'student-1', null)).toBe(false)
  })
})
