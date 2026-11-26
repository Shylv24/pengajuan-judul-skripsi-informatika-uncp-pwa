import { describe, expect, it, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'

const writeDraftMock = vi.hoisted(() => vi.fn())
const listDirtyDraftsMock = vi.hoisted(() => vi.fn())
const recordDraftSyncMock = vi.hoisted(() => vi.fn().mockResolvedValue(undefined))
const getServerDraftMock = vi.hoisted(() => vi.fn())
const { user } = vi.hoisted(() => ({ user: { userId: 's1' } }))

vi.mock('@/stores/auth', () => ({ useAuthStore: () => user }))

vi.mock('@/lib/supabase/proposals', () => ({
  writeProposalDraft: (...args: unknown[]) => writeDraftMock(...args),
  getProposalByClientId: (...args: unknown[]) => getServerDraftMock(...args),
}))

vi.mock('@/lib/db', () => ({
  listDirtyDrafts: () => listDirtyDraftsMock(),
  getLocalDraft: async (clientId: string) => (await listDirtyDraftsMock())
    .find((draft: { client_id: string }) => draft.client_id === clientId),
  recordDraftSync: (...args: unknown[]) => recordDraftSyncMock(...args),
}))

const DRAFT = (n: number, overrides: Record<string, unknown> = {}) => ({
  client_id: `550e8400-e29b-41d4-a716-44665544${String(n).padStart(4, '0')}`,
  student_id: 's1',
  academic_year_id: 'year-1',
  academic_period_id: 'period-1',
  concentration: 'rpl',
  status: 'draft',
  dirty: true,
  updated_at: `2026-08-05T00:0${n}:00.000Z`,
  ...overrides,
})

describe('sync store — batched flush', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    user.userId = 's1'
    writeDraftMock.mockReset().mockResolvedValue({ id: 'proposal', updated_at: '2026-08-05T10:00:00Z' })
    getServerDraftMock.mockReset().mockResolvedValue(null)
    listDirtyDraftsMock.mockReset()
    recordDraftSyncMock.mockClear()
  })

  it('flushes more than CONCURRENCY drafts and marks each synced', async () => {
    const drafts = Array.from({ length: 9 }, (_, i) => DRAFT(i + 1))
    listDirtyDraftsMock.mockResolvedValue(drafts)

    const { useSyncStore } = await import('@/stores/sync')
    const store = useSyncStore()
    await store.flush()

    expect(writeDraftMock).toHaveBeenCalledTimes(9)
    expect(recordDraftSyncMock).toHaveBeenCalledTimes(9)
  })

  it('replays oldest drafts first (bounded concurrency, ordered by updated_at)', async () => {
    const drafts = [DRAFT(2), DRAFT(1), DRAFT(3)]
    listDirtyDraftsMock.mockResolvedValue(drafts)
    // Snapshot expected ids BEFORE flush: flush sorts the array in place.
    const expected = [drafts[1].client_id, drafts[0].client_id, drafts[2].client_id]

    const { useSyncStore } = await import('@/stores/sync')
    const store = useSyncStore()
    await store.flush()

    const order = writeDraftMock.mock.calls.map((c) => c[1]?.client_id)
    expect(order).toEqual(expected)
  })

  it('leaves failing drafts dirty and keeps flushing the rest', async () => {
    const okDraft = DRAFT(1, { client_id: '550e8400-e29b-41d4-a716-44665544aaaa' })
    const badDraft = DRAFT(2, { client_id: '550e8400-e29b-41d4-a716-44665544bbbb' })
    listDirtyDraftsMock.mockResolvedValue([badDraft, okDraft])
    writeDraftMock.mockRejectedValueOnce(new Error('network down'))

    const { useSyncStore } = await import('@/stores/sync')
    const store = useSyncStore()
    await store.flush()

    expect(writeDraftMock).toHaveBeenCalledTimes(2)
    // The first sorted draft (okDraft, 00:01) fails → stays dirty; the
    // second (badDraft) succeeds and is marked synced.
    expect(recordDraftSyncMock.mock.calls.map(([draft]) => draft.client_id)).toEqual([badDraft.client_id])
  })

  it('preserves a stale local draft when the server no longer matches its base version', async () => {
    const draft = { ...DRAFT(1), server_version: '2026-08-04T10:00:00Z' }
    listDirtyDraftsMock.mockResolvedValue([draft])
    writeDraftMock.mockResolvedValue(null)
    getServerDraftMock.mockResolvedValue({ status: 'submitted' })

    const { useSyncStore } = await import('@/stores/sync')
    await useSyncStore().flush()

    expect(writeDraftMock.mock.calls[0]?.[2]).toBe(draft.server_version)
    expect(recordDraftSyncMock).toHaveBeenCalledWith(draft, null)
  })

  it('ignores drafts belonging to a different student and drafts open in the form', async () => {
    const open = DRAFT(1)
    listDirtyDraftsMock.mockResolvedValue([open, DRAFT(2, { student_id: 'another-student' })])

    const { useSyncStore } = await import('@/stores/sync')
    const sync = useSyncStore()
    sync.openDraft(open.client_id)
    await sync.flush()

    expect(writeDraftMock).not.toHaveBeenCalled()
  })
})
