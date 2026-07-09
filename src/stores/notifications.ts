import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { listMyProposals, listReviewQueue } from '@/lib/supabase/proposals'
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

function persistReadIds(ids: Set<string>) {
  try {
    localStorage.setItem(READ_KEY, JSON.stringify([...ids]))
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
        body: `Judul "${p.proposed_title}" telah disetujui. Silakan cek detail untuk langkah berikutnya.`,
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
  const readIds = ref<Set<string>>(loadReadIds())

  const unreadCount = computed(() => items.value.filter((n) => !n.read).length)

  function applyReadState(list: NotificationItem[]): NotificationItem[] {
    return list
      .map((n) => ({ ...n, read: readIds.value.has(n.id) }))
      .sort((a, b) => (a.time < b.time ? 1 : -1))
  }

  async function refresh(role: UserRole | null, userId: string | null) {
    if (!role || !userId) {
      items.value = []
      return
    }
    loading.value = true
    try {
      let built: NotificationItem[] = []
      if (role === 'student') {
        const proposals = await listMyProposals(userId)
        built = proposals
          .map(studentNotification)
          .filter((n): n is NotificationItem => n !== null)
      } else {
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
      }
      items.value = applyReadState(built)
    } catch (err) {
      // Offline or RLS error — keep whatever we already have.
      console.warn('Notification refresh failed:', err)
    } finally {
      loading.value = false
    }
  }

  function markAllRead() {
    for (const n of items.value) readIds.value.add(n.id)
    persistReadIds(readIds.value)
    items.value = items.value.map((n) => ({ ...n, read: true }))
  }

  function markRead(id: string) {
    readIds.value.add(id)
    persistReadIds(readIds.value)
    const target = items.value.find((n) => n.id === id)
    if (target) target.read = true
  }

  return { items, loading, unreadCount, refresh, markAllRead, markRead }
})
