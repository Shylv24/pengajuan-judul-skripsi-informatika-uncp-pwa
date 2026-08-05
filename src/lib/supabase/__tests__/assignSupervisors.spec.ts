import { describe, expect, it, vi, beforeEach } from 'vitest'

const rpcMock = vi.hoisted(() => vi.fn())
const fromMock = vi.hoisted(() => vi.fn())

vi.mock('@/lib/supabase/client', () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpcMock(...args),
    from: (...args: unknown[]) => fromMock(...args),
  },
}))

// proposals.ts also imports academicPeriods — provide a no-op module shape.
vi.mock('@/lib/supabase/academicPeriods', () => ({
  getCurrentAcademicPeriodId: vi.fn().mockResolvedValue('period-1'),
  getCurrentAcademicPeriod: vi.fn().mockResolvedValue(null),
  formatPeriodLabel: (y: string, t: string) => `${y} ${t}`,
}))

const ROW = {
  id: 'prop-1',
  client_id: '550e8400-e29b-41d4-a716-446655440000',
  student_id: 's1',
  academic_period_id: 'period-1',
  academic_year_id: 'year-1',
  concentration: 'rpl',
  research_theme: '',
  research_location: '',
  proposed_title: 'Judul',
  problem_statement: '',
  proposed_solution: '',
  status: 'completed',
  revision_notes: null,
  supervisor_1_id: 'sup-1',
  supervisor_2_id: 'sup-2',
  approved_by: null,
  approved_at: null,
  submitted_at: null,
  created_at: '2026-08-05T00:00:00.000Z',
  updated_at: '2026-08-05T00:00:00.000Z',
}

describe('assignProposalSupervisors — RPC-first with legacy fallback', () => {
  beforeEach(() => {
    rpcMock.mockReset()
    fromMock.mockReset()
  })

  it('uses the atomic assign_proposal_supervisors RPC when available', async () => {
    rpcMock.mockResolvedValue({ data: ROW, error: null })
    const { assignProposalSupervisors } = await import('@/lib/supabase/proposals')

    const out = await assignProposalSupervisors({
      id: 'prop-1',
      supervisor1Id: 'sup-1',
      supervisor2Id: 'sup-2',
      actorId: 'admin-1',
    })

    expect(rpcMock).toHaveBeenCalledWith('assign_proposal_supervisors', {
      p_proposal_id: 'prop-1',
      p_supervisor_1_id: 'sup-1',
      p_supervisor_2_id: 'sup-2',
    })
    expect(out.status).toBe('completed')
    expect(fromMock).not.toHaveBeenCalled()
  })

  it('falls back to the legacy update + log when the RPC is missing (PGRST202)', async () => {
    rpcMock.mockRejectedValue(new Error('PGRST202 could not find function assign_proposal_supervisors'))
    // proposals.update(...).eq().in().select().single()
    const singleMock = vi.fn().mockResolvedValue({ data: ROW, error: null })
    const updateChain = {
      update: vi.fn(() => updateChain),
      eq: vi.fn(() => updateChain),
      in: vi.fn(() => updateChain),
      select: vi.fn(() => updateChain),
      single: singleMock,
    }
    // approval_logs.insert
    const insertChain = {
      insert: vi.fn().mockResolvedValue({ data: null, error: null }),
    }
    fromMock.mockReturnValueOnce(updateChain).mockReturnValueOnce(insertChain)

    const { assignProposalSupervisors } = await import('@/lib/supabase/proposals')
    const out = await assignProposalSupervisors({
      id: 'prop-1',
      supervisor1Id: 'sup-1',
      supervisor2Id: 'sup-2',
      actorId: 'admin-1',
    })

    expect(updateChain.update).toHaveBeenCalledWith({
      supervisor_1_id: 'sup-1',
      supervisor_2_id: 'sup-2',
      status: 'completed',
    })
    expect(insertChain.insert).toHaveBeenCalledTimes(1)
    expect(out.status).toBe('completed')
  })

  it('re-throws non-missing errors instead of falling back', async () => {
    rpcMock.mockRejectedValue(new Error('permission denied'))
    const { assignProposalSupervisors } = await import('@/lib/supabase/proposals')

    await expect(
      assignProposalSupervisors({ id: 'prop-1', supervisor1Id: 'sup-1', supervisor2Id: null, actorId: 'admin-1' }),
    ).rejects.toThrow('permission denied')
    expect(fromMock).not.toHaveBeenCalled()
  })
})
