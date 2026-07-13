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

const REVIEW_STATUSES: ProposalStatus[] = ['submitted', 'under_review', 'revision_required']
const SUBMITTED_STATUSES: ProposalStatus[] = [
  'submitted',
  'under_review',
  'revision_required',
  'approved',
  'rejected',
  'completed',
]

function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number)
  return new Intl.DateTimeFormat('id-ID', { month: 'short', year: '2-digit' }).format(
    new Date(y, m - 1, 1),
  )
}

function buildMonthlyTrend(proposals: Proposal[]): AdminMonthlyTrend[] {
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

function mapRpcStats(raw: Record<string, unknown>): AdminDashboardStats {
  const concentrationsRaw = Array.isArray(raw.concentrations) ? raw.concentrations : []
  const monthlyRaw = Array.isArray(raw.monthlyTrend) ? raw.monthlyTrend : []
  const recentRaw = Array.isArray(raw.recentActivity) ? raw.recentActivity : []

  return {
    totalProposals: Number(raw.totalProposals ?? 0),
    submitted: Number(raw.submitted ?? 0),
    approved: Number(raw.approved ?? 0),
    rejected: Number(raw.rejected ?? 0),
    pendingReview: Number(raw.pendingReview ?? 0),
    totalStudents: Number(raw.totalStudents ?? 0),
    verifiedStudents: Number(raw.verifiedStudents ?? 0),
    pendingVerification: Number(raw.pendingVerification ?? 0),
    reviewedPercent: Number(raw.reviewedPercent ?? 0),
    pendingPercent: Number(raw.pendingPercent ?? 0),
    concentrations: concentrationsRaw.map((c) => {
      const row = c as { key: Concentration; count: number; percent: number }
      return {
        key: row.key,
        label: CONCENTRATION_LABELS[row.key] ?? String(row.key),
        count: Number(row.count ?? 0),
        percent: Number(row.percent ?? 0),
      }
    }),
    monthlyTrend: monthlyRaw.map((m) => {
      const row = m as { key: string; count: number }
      return {
        label: monthLabel(row.key),
        count: Number(row.count ?? 0),
      }
    }),
    recentActivity: recentRaw.map((r) => {
      const row = r as {
        id: string
        studentName: string
        title: string
        status: ProposalStatus
        updatedAt: string
      }
      return {
        id: row.id,
        studentName: row.studentName || 'Mahasiswa',
        title: row.title || 'Tanpa judul',
        status: row.status,
        date: formatDate(row.updatedAt),
      }
    }),
  }
}

export async function loadAdminDashboardStats(): Promise<AdminDashboardStats> {
  // Prefer server-side aggregation (migration 0010). Fall back for pre-migration DBs.
  const { data, error } = await supabase.rpc('admin_dashboard_stats')
  if (!error && data && typeof data === 'object') {
    return mapRpcStats(data as Record<string, unknown>)
  }

  const [students, proposals, pendingVerification] = await Promise.all([
    listStudents(),
    listAllProposals(),
    countPendingVerificationRequests(),
  ])
  return fetchAdminDashboardStats(students, proposals, pendingVerification)
}
