import { describe, expect, it, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'

const upsertMock = vi.hoisted(() => vi.fn().mockResolvedValue({}))
const listDirtyDraftsMock = vi.hoisted(() => vi.fn())
const markSyncedMock = vi.hoisted(() => vi.fn().mockResolvedValue(undefined))

vi.mock('@/lib/supabase/proposals', () => ({
  upsertProposal: (...args: unknown[]) => upsertMock(...args),
}))

vi.mock('@/lib/db', () => ({
  listDirtyDrafts: () => listDirtyDraftsMock(),
  markSynced: (...args: unknown[]) => markSyncedMock(...args),
  removeInvalidDrafts: vi.fn().mockResolvedValue(undefined),
}))

const DRAFT = (n: number, overrides: Record<string, unknown> = {}) => ({
  client_id: `550e8400-e29b-41d4-a716-44665544${String(n).padStart(4, '0')}`,
  student_id: 's1',
  academic_period_id: 'period-1',
  concentration: 'rpl',
  status: 'draft',
  updated_at: `2026-08-05T00:0${n}:00.000Z`,
  ...overrides,
})

describe('sync store — batched flush', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    upsertMock.mockClear()
    listDirtyDraftsMock.mockReset()
    markSyncedMock.mockClear()
  })

  it('flushes more than CONCURRENCY drafts and marks each synced', async () => {
    const drafts = Array.from({ length: 9 }, (_, i) => DRAFT(i + 1))
    listDirtyDraftsMock.mockResolvedValue(drafts)

    const { useSyncStore } = await import('@/stores/sync')
    const store = useSyncStore()
    await store.flush()

    expect(upsertMock).toHaveBeenCalledTimes(9)
    expect(markSyncedMock).toHaveBeenCalledTimes(9)
  })

  it('replays oldest drafts first (bounded concurrency, ordered by updated_at)', async () => {
    const drafts = [DRAFT(2), DRAFT(1), DRAFT(3)]
    listDirtyDraftsMock.mockResolvedValue(drafts)
    // Snapshot expected ids BEFORE flush: flush sorts the array in place.
    const expected = [drafts[1].client_id, drafts[0].client_id, drafts[2].client_id]

    const { useSyncStore } = await import('@/stores/sync')
    const store = useSyncStore()
    await store.flush()

    const order = upsertMock.mock.calls.map((c) => c[0]?.client_id)
    expect(order).toEqual(expected)
  })

  it('leaves failing drafts dirty and keeps flushing the rest', async () => {
    const okDraft = DRAFT(1, { client_id: '550e8400-e29b-41d4-a716-44665544aaaa' })
    const badDraft = DRAFT(2, { client_id: '550e8400-e29b-41d4-a716-44665544bbbb' })
    listDirtyDraftsMock.mockResolvedValue([badDraft, okDraft])
    upsertMock.mockRejectedValueOnce(new Error('network down'))

    const { useSyncStore } = await import('@/stores/sync')
    const store = useSyncStore()
    await store.flush()

    expect(upsertMock).toHaveBeenCalledTimes(2)
    // The first sorted draft (okDraft, 00:01) fails → stays dirty; the
    // second (badDraft) succeeds and is marked synced.
    expect(markSyncedMock).toHaveBeenCalledWith(badDraft.client_id)
    expect(markSyncedMock).not.toHaveBeenCalledWith(okDraft.client_id)
  })
})
