import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  listMyAnnouncementReadIds,
  listMyAnnouncements,
  markAnnouncementRead,
  markAnnouncementsRead,
} from '@/lib/supabase/announcements'
import { listApprovedNeedingSupervisors, listReviewQueue } from '@/lib/supabase/proposals'
import { listPendingVerificationRequests } from '@/lib/supabase/verification'
import { useStudentProposalsStore } from '@/stores/studentProposals'
import { STATUS_LABELS, type Proposal, type UserRole } from '@/lib/supabase/types'

export type NotificationKind = 'success' | 'revision' | 'error' | 'info'

export interface NotificationItem {
  id: string
  kind: NotificationKind
  title: string
  body: string
  time: string
  read: boolean
  routeName?: string
  routeParams?: Record<string, string>
  routeQuery?: Record<string, string>
  /** When set, mark-read also writes announcement_reads. */
  announcementId?: string
}

const READ_KEY = 'uncp-notif-read'

function loadReadIds(): Set<string> {
  try {
    const raw = localStorage.getItem(READ_KEY)
    return new Set(raw ? (JSON.parse(raw) as string[]) : [])
  } catch {
    return new Set()
  }
}

const MAX_READ_IDS = 500

function persistReadIds(ids: Set<string>) {
  try {
    // Prune to the most recent MAX_READ_IDS entries to prevent unbounded
    // localStorage growth over many semesters.
    const arr = [...ids]
    const pruned = arr.length > MAX_READ_IDS ? arr.slice(arr.length - MAX_READ_IDS) : arr
    localStorage.setItem(READ_KEY, JSON.stringify(pruned))
  } catch {
    // Ignore quota / privacy-mode failures — read state is best-effort.
  }
}

function studentNotification(p: Proposal): NotificationItem | null {
  const base = { time: p.updated_at, read: false, routeName: 'student-dashboard' as const }
  switch (p.status) {
    case 'approved':
      return {
        ...base,
        id: `prop-${p.id}-approved`,
        kind: 'success',
        title: 'Proposal Disetujui',
        body: `Judul "${p.proposed_title}" telah disetujui. Menunggu penetapan pembimbing oleh Admin.`,
      }
    case 'completed':
      return {
        ...base,
        id: `prop-${p.id}-completed`,
        kind: 'success',
        title: 'Pembimbing Ditetapkan',
        body: `Judul "${p.proposed_title}" sudah lengkap dengan pembimbing. Lampiran 2 siap dicetak.`,
      }
    case 'revision_required':
      return {
        ...base,
        id: `prop-${p.id}-revision`,
        kind: 'revision',
        title: 'Perlu Revisi',
        body: p.revision_notes
          ? `Catatan revisi: ${p.revision_notes}`
          : `Terdapat catatan revisi pada judul "${p.proposed_title}".`,
      }
    case 'rejected':
      return {
        ...base,
        id: `prop-${p.id}-rejected`,
        kind: 'error',
        title: 'Proposal Ditolak',
        body: p.revision_notes
          ? `Alasan: ${p.revision_notes}`
          : `Judul "${p.proposed_title}" ditolak. Anda dapat mengajukan judul baru.`,
      }
    case 'submitted':
    case 'under_review':
      return {
        ...base,
        id: `prop-${p.id}-${p.status}`,
        kind: 'info',
        title: 'Proposal Sedang Ditinjau',
        body: `Judul "${p.proposed_title}" berstatus ${STATUS_LABELS[p.status]}. Mohon tunggu keputusan Kaprodi.`,
      }
    default:
      return null
  }
}

export const useNotificationStore = defineStore('notifications', () => {
  const items = ref<NotificationItem[]>([])
  const loading = ref(false)
  const error = ref(false)
  const readIds = ref<Set<string>>(loadReadIds())
  const currentUserId = ref<string | null>(null)
  let refreshRequest = 0

  const unreadCount = computed(() => items.value.filter((n) => !n.read).length)

  function applyLocalReadState(list: NotificationItem[]): NotificationItem[] {
    return list
      .map((n) => ({
        ...n,
        read: n.read || readIds.value.has(n.id),
      }))
      .sort((a, b) => (a.time < b.time ? 1 : -1))
  }

  async function refresh(role: UserRole | null, userId: string | null) {
    const request = ++refreshRequest
    if (currentUserId.value !== userId) items.value = []
    currentUserId.value = userId
    error.value = false
    if (!role || !userId) {
      items.value = []
      loading.value = false
      return
    }
    loading.value = true
    try {
      let built: NotificationItem[] = []
      if (role === 'student') {
        const studentProposals = useStudentProposalsStore()
        const [proposals, announcements, announcementReads] = await Promise.all([
          studentProposals.load(userId, { force: true }),
          listMyAnnouncements(),
          listMyAnnouncementReadIds(),
        ])

        const fromProposals = proposals
          .map(studentNotification)
          .filter((n): n is NotificationItem => n !== null)

        const fromAnnouncements: NotificationItem[] = announcements.map((a) => ({
          id: `ann-${a.id}`,
          kind: 'info' as const,
          title: a.title,
          body: a.body,
          time: a.sent_at ?? a.created_at,
          read: announcementReads.has(a.id),
          routeName: 'notifications',
          announcementId: a.id,
        }))

        built = [...fromProposals, ...fromAnnouncements]
      } else if (role === 'kaprodi') {
        const queue = await listReviewQueue()
        built = queue.map((p) => ({
          id: `queue-${p.id}-${p.status}`,
          kind: 'info' as const,
          title: 'Proposal Menunggu Tinjauan',
          body: `"${p.proposed_title}" siap untuk ditinjau.`,
          time: p.submitted_at ?? p.updated_at,
          read: false,
          routeName: 'kaprodi-review',
          routeParams: { id: p.id },
        }))
      } else if (role === 'admin') {
        const [pendingVerif, awaitingAssign] = await Promise.all([
          listPendingVerificationRequests(),
          listApprovedNeedingSupervisors(),
        ])

        const fromVerif: NotificationItem[] = pendingVerif.map((r) => ({
          id: `verif-${r.id}`,
          kind: 'info' as const,
          title: 'Verifikasi Kelayakan',
          body: `${r.student?.full_name || 'Mahasiswa'} menunggu verifikasi kelayakan.`,
          time: r.created_at,
          read: false,
          routeName: 'admin-dashboard',
          routeQuery: { tab: 'verification' },
        }))

        // Server-side filter already ensures only proposals missing
        // at least one supervisor are returned (see H-4 fix).
        const fromAssign: NotificationItem[] = awaitingAssign
          .map((p) => ({
            id: `assign-${p.id}`,
            kind: 'info' as const,
            title: 'Penugasan Pembimbing',
            body: `Judul "${p.proposed_title}" disetujui — tetapkan Pembimbing I & II.`,
            time: p.approved_at ?? p.updated_at,
            read: false,
            routeName: 'admin-dashboard',
            routeQuery: { tab: 'supervisors' },
          }))

        built = [...fromVerif, ...fromAssign]
      }
      if (request === refreshRequest) items.value = applyLocalReadState(built)
    } catch (err) {
      if (request === refreshRequest) error.value = true
      console.warn('Notification refresh failed:', err)
    } finally {
      if (request === refreshRequest) loading.value = false
    }
  }

  function markAllRead() {
    const announcementIds: string[] = []
    for (const n of items.value) {
      readIds.value.add(n.id)
      if (!n.read && n.announcementId) announcementIds.push(n.announcementId)
    }
    persistReadIds(readIds.value)
    items.value = items.value.map((n) => ({ ...n, read: true }))
    if (currentUserId.value && announcementIds.length) {
      void markAnnouncementsRead(announcementIds, currentUserId.value).catch(() => {})
    }
  }

  function markRead(id: string) {
    readIds.value.add(id)
    persistReadIds(readIds.value)
    const target = items.value.find((n) => n.id === id)
    if (target) {
      target.read = true
      if (target.announcementId && currentUserId.value) {
        void markAnnouncementRead(target.announcementId, currentUserId.value).catch(() => {})
      }
    }
  }

  return { items, loading, error, unreadCount, refresh, markAllRead, markRead }
})
