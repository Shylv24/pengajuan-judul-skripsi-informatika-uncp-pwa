import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fetchAdminDashboardStats } from '@/lib/supabase/adminStats'
import type { Proposal, Profile } from '@/lib/supabase/types'

const rpcMock = vi.fn()

vi.mock('@/lib/supabase/client', () => ({
  supabase: { rpc: (...args: unknown[]) => rpcMock(...args) },
  isSupabaseConfigured: true,
}))

vi.mock('@/lib/supabase/profiles', () => ({
  listStudents: vi.fn().mockResolvedValue([]),
}))

vi.mock('@/lib/supabase/proposals', () => ({
  listAllProposals: vi.fn().mockResolvedValue([]),
}))

vi.mock('@/lib/supabase/verification', () => ({
  countPendingVerificationRequests: vi.fn().mockResolvedValue(0),
}))

describe('adminStats', () => {
  beforeEach(() => {
    rpcMock.mockReset()
  })

  it('fetchAdminDashboardStats aggregates client-side counts', async () => {
    const students: Profile[] = [
      {
        id: 's1',
        role: 'student',
        full_name: 'A',
        eligibility_verified_at: '2026-01-01',
      } as Profile,
    ]
    const proposals: Proposal[] = [
      { id: 'p1', student_id: 's1', status: 'submitted', concentration: 'rpl' } as Proposal,
      { id: 'p2', student_id: 's1', status: 'approved', concentration: 'rpl' } as Proposal,
    ]

    const stats = await fetchAdminDashboardStats(students, proposals, 2)
    expect(stats.totalProposals).toBe(2)
    expect(stats.submitted).toBe(2)
    expect(stats.approved).toBe(1)
    expect(stats.pendingVerification).toBe(2)
    expect(stats.concentrations[0]?.key).toBe('rpl')
  })

  it('loadAdminDashboardStats prefers RPC when available', async () => {
    rpcMock.mockResolvedValue({
      data: {
        totalProposals: 5,
        submitted: 4,
        approved: 2,
        rejected: 0,
        pendingReview: 2,
        totalStudents: 10,
        verifiedStudents: 8,
        pendingVerification: 1,
        reviewedPercent: 50,
        pendingPercent: 50,
        concentrations: [{ key: 'rpl', count: 3, percent: 100 }],
        monthlyTrend: [{ key: '2026-01', count: 2 }],
        recentActivity: [
          {
            id: 'p1',
            studentName: 'A',
            title: 'Judul',
            status: 'submitted',
            updatedAt: '2026-01-15T00:00:00Z',
          },
        ],
      },
      error: null,
    })

    const { loadAdminDashboardStats } = await import('@/lib/supabase/adminStats')
    const stats = await loadAdminDashboardStats()
    expect(rpcMock).toHaveBeenCalledWith('admin_dashboard_stats', { p_period_id: null })
    expect(stats.totalProposals).toBe(5)
    expect(stats.monthlyTrend[0]?.label).toMatch(/Jan/i)
    expect(stats.recentActivity[0]?.studentName).toBe('A')
  })

  it('fetchAdminDashboardStats builds a 6-month trend from proposal dates', async () => {
    const now = new Date()
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), 10).toISOString()
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 10).toISOString()
    const proposals: Proposal[] = [
      {
        id: 'p1',
        student_id: 's1',
        status: 'submitted',
        concentration: 'rpl',
        submitted_at: thisMonth,
        created_at: thisMonth,
      } as Proposal,
      {
        id: 'p2',
        student_id: 's1',
        status: 'approved',
        concentration: 'rpl',
        submitted_at: thisMonth,
        created_at: thisMonth,
      } as Proposal,
      {
        id: 'p3',
        student_id: 's1',
        status: 'draft',
        concentration: 'rpl',
        submitted_at: null,
        created_at: lastMonth,
      } as Proposal,
    ]

    const { buildMonthlyTrend, fetchAdminDashboardStats } = await import(
      '@/lib/supabase/adminStats'
    )
    const trend = buildMonthlyTrend(proposals)
    expect(trend).toHaveLength(6)
    expect(trend[5]?.count).toBe(2)
    expect(trend[4]?.count).toBe(1)

    const stats = await fetchAdminDashboardStats([], proposals, 0)
    expect(stats.monthlyTrend).toHaveLength(6)
    expect(stats.monthlyTrend[5]?.count).toBe(2)
  })

  it('loadAdminDashboardStats falls back when RPC is absent (PGRST202)', async () => {
    rpcMock.mockResolvedValue({
      data: null,
      error: Object.assign(new Error('Could not find the function public.admin_dashboard_stats'), {
        code: 'PGRST202',
      }),
    })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const { loadAdminDashboardStats } = await import('@/lib/supabase/adminStats')
    const stats = await loadAdminDashboardStats()
    expect(stats.totalProposals).toBe(0)
    expect(stats.monthlyTrend).toHaveLength(6)
    warn.mockRestore()
  })

  it('loadAdminDashboardStats propagates non-PGRST202 errors', async () => {
    rpcMock.mockResolvedValue({
      data: null,
      error: Object.assign(new Error('Forbidden'), { code: '42501' }),
    })

    const { loadAdminDashboardStats } = await import('@/lib/supabase/adminStats')
    await expect(loadAdminDashboardStats()).rejects.toThrow('Forbidden')
  })
})
