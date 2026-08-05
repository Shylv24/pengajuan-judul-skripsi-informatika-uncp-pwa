import { describe, expect, it, vi, beforeEach } from 'vitest'

const rpcMock = vi.hoisted(() => vi.fn())
const fromMock = vi.hoisted(() => vi.fn())

vi.mock('@/lib/supabase/client', () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpcMock(...args),
    from: (...args: unknown[]) => fromMock(...args),
  },
}))

const ROWS = [
  { id: 'u1', full_name: 'AUDIT Mahasiswa 0001', role: 'student', nim: 'AUDIT000001' },
  { id: 'u2', full_name: 'AUDIT Mahasiswa 0002', role: 'student', nim: 'AUDIT000002' },
]

describe('searchStudents — RPC-first with legacy fallback', () => {
  beforeEach(() => {
    rpcMock.mockReset()
    fromMock.mockReset()
  })

  it('uses the search_students RPC when available', async () => {
    rpcMock.mockResolvedValue({ data: ROWS, error: null })
    const { searchStudents } = await import('@/lib/supabase/profiles')

    const out = await searchStudents('a', { limit: 50, periodId: 'period-1' })

    expect(rpcMock).toHaveBeenCalledWith('search_students', {
      p_q: 'a',
      p_period_id: 'period-1',
      p_limit: 50,
      p_offset: 0,
    })
    expect(out).toEqual(ROWS)
    expect(fromMock).not.toHaveBeenCalled()
  })

  it('falls back to the legacy two-step query when the RPC is missing (PGRST202)', async () => {
    rpcMock.mockRejectedValue(new Error('PGRST202 could not find function search_students'))
    // Phase 1: proposals.student_id lookup (period filter).
    const proposalChain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({ data: [{ student_id: 'u1' }, { student_id: 'u2' }], error: null }),
    }
    // Phase 2: profiles search filtered by the student id list. The code
    // chains select→eq→in→order→range→or; only the final `.or()` result is
    // awaited, so every earlier method returns the chain itself.
    const profileChain = {
      select: vi.fn(() => profileChain),
      eq: vi.fn(() => profileChain),
      in: vi.fn(() => profileChain),
      order: vi.fn(() => profileChain),
      range: vi.fn(() => profileChain),
      or: vi.fn().mockResolvedValue({ data: ROWS, error: null }),
    }
    fromMock.mockReturnValueOnce(proposalChain).mockReturnValueOnce(profileChain)

    const { searchStudents } = await import('@/lib/supabase/profiles')
    const out = await searchStudents('a', { limit: 50, periodId: 'period-1' })

    expect(proposalChain.select).toHaveBeenCalledWith('student_id')
    expect(proposalChain.limit).toHaveBeenCalledWith(500)
    expect(profileChain.range).toHaveBeenCalledWith(0, 49)
    expect(out).toEqual(ROWS)
  })

  it('re-throws non-missing errors instead of falling back', async () => {
    rpcMock.mockRejectedValue(new Error('permission denied'))
    const { searchStudents } = await import('@/lib/supabase/profiles')

    await expect(searchStudents('a', {})).rejects.toThrow('permission denied')
    expect(fromMock).not.toHaveBeenCalled()
  })
})
