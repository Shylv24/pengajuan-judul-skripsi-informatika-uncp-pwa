import { supabase } from './client'
import { listStudents } from '@/lib/supabase/profiles'
import { listAllProposals } from '@/lib/supabase/proposals'
import { countPendingVerificationRequests } from '@/lib/supabase/verification'
import {
  CONCENTRATION_LABELS,
  type Concentration,
  type Proposal,
  type ProposalStatus,
  type Profile,
} from '@/lib/supabase/types'
import { formatDate } from '@/lib/format'

export interface AdminConcentrationStat {
  key: Concentration
  label: string
  count: number
  percent: number
}

export interface AdminMonthlyTrend {
  label: string
  count: number
}

export interface AdminRecentActivity {
  id: string
  studentName: string
  title: string
  status: ProposalStatus
  date: string
}

export interface AdminDashboardStats {
  totalProposals: number
  submitted: number
  approved: number
  rejected: number
  pendingReview: number
  totalStudents: number
  verifiedStudents: number
  pendingVerification: number
  reviewedPercent: number
  pendingPercent: number
  concentrations: AdminConcentrationStat[]
  monthlyTrend: AdminMonthlyTrend[]
  recentActivity: AdminRecentActivity[]
}

export interface LoadAdminStatsOptions {
  /** Scope stats to a specific academic period; omit for current semester. */
  periodId?: string | null
  /** When true, aggregate across all periods (client fallback only). */
  allPeriods?: boolean
}

const REVIEW_STATUSES: ProposalStatus[] = ['submitted', 'under_review', 'revision_required']
const SUBMITTED_STATUSES: ProposalStatus[] = [
  'submitted',
  'under_review',
  'revision_required',
  'approved',
  'rejected',
  'completed',
]

interface RpcAdminStats {
  totalProposals: number
  submitted: number
  approved: number
  rejected: number
  pendingReview: number
  totalStudents: number
  verifiedStudents: number
  pendingVerification: number
  reviewedPercent: number
  pendingPercent: number
  concentrations: { key: string; count: number; percent: number }[]
  monthlyTrend: { key: string; count: number }[]
  recentActivity: {
    id: string
    studentName: string
    title: string
    status: ProposalStatus
    updatedAt: string
  }[]
}

function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number)
  return new Intl.DateTimeFormat('id-ID', { month: 'short', year: '2-digit' }).format(
    new Date(y, m - 1, 1),
  )
}

export function buildMonthlyTrend(proposals: Proposal[]): AdminMonthlyTrend[] {
  const keys: string[] = []
  const now = new Date()
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    keys.push(monthKey(d))
  }
  const counts = new Map(keys.map((k) => [k, 0]))
  for (const p of proposals) {
    const raw = p.submitted_at || p.created_at
    if (!raw) continue
    const k = monthKey(new Date(raw))
    if (counts.has(k)) counts.set(k, (counts.get(k) ?? 0) + 1)
  }
  return keys.map((k) => ({ label: monthLabel(k), count: counts.get(k) ?? 0 }))
}

function buildConcentrations(proposals: Proposal[]): AdminConcentrationStat[] {
  const tallies = new Map<Concentration, number>()
  for (const p of proposals) {
    if (!p.concentration) continue
    tallies.set(p.concentration, (tallies.get(p.concentration) ?? 0) + 1)
  }
  const total = [...tallies.values()].reduce((a, b) => a + b, 0) || 1
  return [...tallies.entries()]
    .map(([key, count]) => ({
      key,
      label: CONCENTRATION_LABELS[key],
      count,
      percent: Math.round((count / total) * 100),
    }))
    .sort((a, b) => b.count - a.count)
}

function mapRpcStats(raw: RpcAdminStats): AdminDashboardStats {
  const trend =
    raw.monthlyTrend?.length
      ? raw.monthlyTrend.map((m) => ({
          label: monthLabel(m.key),
          count: m.count,
        }))
      : buildMonthlyTrend([])

  return {
    totalProposals: raw.totalProposals,
    submitted: raw.submitted,
    approved: raw.approved,
    rejected: raw.rejected,
    pendingReview: raw.pendingReview,
    totalStudents: raw.totalStudents,
    verifiedStudents: raw.verifiedStudents,
    pendingVerification: raw.pendingVerification,
    reviewedPercent: raw.reviewedPercent,
    pendingPercent: raw.pendingPercent,
    concentrations: (raw.concentrations ?? []).map((c) => ({
      key: c.key as Concentration,
      label: CONCENTRATION_LABELS[c.key as Concentration] ?? c.key,
      count: c.count,
      percent: c.percent,
    })),
    monthlyTrend: trend,
    recentActivity: (raw.recentActivity ?? []).map((r) => ({
      id: r.id,
      studentName: r.studentName,
      title: r.title,
      status: r.status,
      date: formatDate(r.updatedAt),
    })),
  }
}

async function fetchAdminDashboardStatsFromRpc(
  periodId: string | null | undefined,
): Promise<AdminDashboardStats> {
  const { data, error } = await supabase.rpc('admin_dashboard_stats', {
    p_period_id: periodId ?? null,
  })
  if (error) throw error
  if (!data) throw new Error('admin_dashboard_stats returned empty')
  return mapRpcStats(data as RpcAdminStats)
}

export async function fetchAdminDashboardStats(
  students: Profile[],
  proposals: Proposal[],
  pendingVerification: number,
): Promise<AdminDashboardStats> {
  const submitted = proposals.filter((p) => SUBMITTED_STATUSES.includes(p.status)).length
  const approved = proposals.filter((p) => p.status === 'approved' || p.status === 'completed').length
  const rejected = proposals.filter((p) => p.status === 'rejected').length
  const pendingReview = proposals.filter((p) => REVIEW_STATUSES.includes(p.status)).length
  const reviewed = submitted - pendingReview
  const reviewedPercent = submitted > 0 ? Math.round((reviewed / submitted) * 100) : 0
  const pendingPercent = submitted > 0 ? 100 - reviewedPercent : 0

  const studentMap = new Map(students.map((s) => [s.id, s]))
  const recentActivity = proposals
    .filter((p) => p.status !== 'draft')
    .slice(0, 8)
    .map((p) => ({
      id: p.id,
      studentName: studentMap.get(p.student_id)?.full_name || 'Mahasiswa',
      title: p.proposed_title || 'Tanpa judul',
      status: p.status,
      date: formatDate(p.updated_at),
    }))

  return {
    totalProposals: proposals.length,
    submitted,
    approved,
    rejected,
    pendingReview,
    totalStudents: students.length,
    verifiedStudents: students.filter((s) => s.eligibility_verified_at).length,
    pendingVerification,
    reviewedPercent,
    pendingPercent,
    concentrations: buildConcentrations(proposals),
    monthlyTrend: buildMonthlyTrend(proposals),
    recentActivity,
  }
}

async function loadAdminDashboardStatsClient(
  options?: LoadAdminStatsOptions,
): Promise<AdminDashboardStats> {
  const [students, proposals, pendingVerification] = await Promise.all([
    listStudents(),
    listAllProposals(
      options?.allPeriods
        ? { allPeriods: true }
        : options?.periodId
          ? { periodId: options.periodId }
          : {},
    ),
    countPendingVerificationRequests(),
  ])
  return fetchAdminDashboardStats(students, proposals, pendingVerification)
}

/** Prefer server RPC; fall back only when the RPC is absent (PGRST202) or allPeriods is requested. */
export async function loadAdminDashboardStats(
  options?: LoadAdminStatsOptions,
): Promise<AdminDashboardStats> {
  if (!options?.allPeriods) {
    try {
      return await fetchAdminDashboardStatsFromRpc(options?.periodId ?? null)
    } catch (err) {
      const code = (err as { code?: string })?.code ?? ''
      const msg = err instanceof Error ? err.message : String(err)
      if (code !== 'PGRST202' && !/PGRST202|could not find|does not exist/i.test(msg)) throw err
      console.warn('admin_dashboard_stats RPC unavailable, using client fallback:', err)
    }
  }
  return loadAdminDashboardStatsClient(options)
}
