import { describe, expect, it, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'

const upsertMock = vi.hoisted(() => vi.fn().mockResolvedValue({}))
const listDirtyDraftsMock = vi.hoisted(() => vi.fn())

vi.mock('@/lib/supabase/proposals', () => ({
  upsertProposal: (...args: unknown[]) => upsertMock(...args),
}))

vi.mock('@/lib/db', () => ({
  listDirtyDrafts: () => listDirtyDraftsMock(),
  markSynced: vi.fn().mockResolvedValue(undefined),
  removeInvalidDrafts: vi.fn().mockResolvedValue(undefined),
}))

describe('sync store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    upsertMock.mockClear()
    listDirtyDraftsMock.mockReset()
  })

  it('skips drafts without academic_period_id during flush', async () => {
    listDirtyDraftsMock.mockResolvedValue([
      {
        client_id: '550e8400-e29b-41d4-a716-446655440001',
        student_id: 's1',
        academic_period_id: null,
        concentration: 'rpl',
        status: 'draft',
      },
      {
        client_id: '550e8400-e29b-41d4-a716-446655440002',
        student_id: 's1',
        academic_period_id: 'period-1',
        concentration: 'rpl',
        status: 'draft',
        proposed_title: 'Judul',
      },
    ])

    const { useSyncStore } = await import('@/stores/sync')
    const store = useSyncStore()
    store.setOnline(true)
    await store.flush()

    expect(upsertMock).toHaveBeenCalledTimes(1)
    expect(upsertMock.mock.calls[0]?.[0]?.academic_period_id).toBe('period-1')
  })
})
