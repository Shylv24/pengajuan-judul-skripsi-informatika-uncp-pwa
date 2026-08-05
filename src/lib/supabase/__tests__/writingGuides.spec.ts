import { describe, expect, it, vi, beforeEach } from 'vitest'

// Mock the supabase client. `storage` is mocked as an object exposing `.from()`,
// mirror of the real supabase-js v2 surface.
const rpcMock = vi.hoisted(() => vi.fn())
const fromMock = vi.hoisted(() => vi.fn())
const storageFromMock = vi.hoisted(() => vi.fn())

vi.mock('@/lib/supabase/client', () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpcMock(...args),
    from: (...args: unknown[]) => fromMock(...args),
    storage: {
      from: (...args: unknown[]) => storageFromMock(...args),
    },
  },
}))

import {
  WRITING_GUIDE_CATEGORY_LABELS,
  createWritingGuide,
  deleteWritingGuide,
  guideDownloadUrl,
  listWritingGuides,
} from '../writingGuides'
import type { WritingGuide } from '../types'

const SAMPLE_GUIDE: WritingGuide = {
  id: 'g1',
  title: 'Panduan Proposal',
  description: '',
  category: 'proposal',
  file_path: 'g1/file.pdf',
  file_size_kb: 100,
  visible_after_approval: true,
  is_active: true,
  sort_order: 0,
  created_by: null,
  created_at: '',
  updated_at: '',
}

// ---------- Pure helpers --------------------------------------------

describe('WRITING_GUIDE_CATEGORY_LABELS', () => {
  it('exposes labels for every category', () => {
    expect(WRITING_GUIDE_CATEGORY_LABELS.proposal).toBe('Panduan Proposal')
    expect(WRITING_GUIDE_CATEGORY_LABELS.skripsi).toBe('Panduan Skripsi')
    expect(WRITING_GUIDE_CATEGORY_LABELS.lainnya).toBe('Lainnya')
  })
})

describe('guideDownloadUrl', () => {
  beforeEach(() => storageFromMock.mockReset())

  it('builds a public URL via the supabase storage client', () => {
    storageFromMock.mockImplementation(() => ({
      getPublicUrl: () => ({ data: { publicUrl: 'https://example.com/g.pdf' } }),
    }))
    expect(guideDownloadUrl('path/to/g.pdf')).toBe('https://example.com/g.pdf')
    expect(storageFromMock).toHaveBeenCalledWith('guides')
  })
})

// ---------- listWritingGuides ---------------------------------------

describe('listWritingGuides', () => {
  beforeEach(() => fromMock.mockReset())

  it('filters active & post-approval when requested', async () => {
    const finalResult = { data: [SAMPLE_GUIDE], error: null }
    const chain = {
      select: vi.fn(() => chain),
      eq: vi.fn(() => chain),
      order: vi.fn(() => chain),
      then: (onF: (v: typeof finalResult) => unknown) =>
        Promise.resolve(finalResult).then(onF),
    }
    fromMock.mockImplementation(() => chain)

    const out = await listWritingGuides({ activeOnly: true, postApprovalOnly: true })
    expect(out).toEqual([SAMPLE_GUIDE])
    expect(chain.eq).toHaveBeenCalledWith('is_active', true)
    expect(chain.eq).toHaveBeenCalledWith('visible_after_approval', true)
    expect(chain.order).toHaveBeenCalledWith('sort_order')
    expect(chain.order).toHaveBeenCalledWith('created_at', { ascending: false })
  })

  it('skips filters when neither option is set', async () => {
    const finalResult = { data: [], error: null }
    const chain = {
      select: vi.fn(() => chain),
      eq: vi.fn(() => chain),
      order: vi.fn(() => chain),
      then: (onF: (v: typeof finalResult) => unknown) =>
        Promise.resolve(finalResult).then(onF),
    }
    fromMock.mockImplementation(() => chain)

    const out = await listWritingGuides({ activeOnly: false, postApprovalOnly: false })
    expect(out).toEqual([])
    // When activeOnly is false, we never call .eq('is_active', ...).
    expect(chain.eq).not.toHaveBeenCalled()
  })

  it('throws on query error', async () => {
    const finalResult = { data: null, error: { message: 'oops' } }
    const chain = {
      select: vi.fn(() => chain),
      eq: vi.fn(() => chain),
      order: vi.fn(() => chain),
      then: (onF: (v: typeof finalResult) => unknown) =>
        Promise.resolve(finalResult).then(onF),
    }
    fromMock.mockImplementation(() => chain)

    await expect(listWritingGuides()).rejects.toMatchObject({ message: 'oops' })
  })
})

// ---------- createWritingGuide --------------------------------------

describe('createWritingGuide', () => {
  beforeEach(() => {
    fromMock.mockReset()
    storageFromMock.mockReset()
  })

  it('rejects empty titles', async () => {
    await expect(
      createWritingGuide({
        title: '   ',
        description: '',
        category: 'proposal',
        file: new File(['x'], 'a.pdf', { type: 'application/pdf' }),
        createdBy: 'admin-1',
      }),
    ).rejects.toThrow('Judul panduan wajib diisi.')
  })

  it('rejects oversized files', async () => {
    const big = new File(['x'], 'a.pdf', { type: 'application/pdf' })
    Object.defineProperty(big, 'size', { value: 11 * 1024 * 1024 })
    await expect(
      createWritingGuide({
        title: 'T',
        description: '',
        category: 'proposal',
        file: big,
        createdBy: 'admin-1',
      }),
    ).rejects.toThrow('Ukuran file maksimal 10 MB.')
  })

  it('rejects non-PDF files', async () => {
    await expect(
      createWritingGuide({
        title: 'T',
        description: '',
        category: 'proposal',
        file: new File(['x'], 'a.docx', {
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        }),
        createdBy: 'admin-1',
      }),
    ).rejects.toThrow('File panduan harus berformat PDF.')
  })
})

// ---------- deleteWritingGuide (best-effort file delete) -----------

describe('deleteWritingGuide', () => {
  beforeEach(() => {
    fromMock.mockReset()
    storageFromMock.mockReset()
  })

  it('removes the file then deletes the row', async () => {
    storageFromMock.mockImplementation(() => ({ remove: () => ({ error: null }) }))
    const eqMock = vi.fn(() => ({ error: null }))
    const deleteMock = vi.fn(() => ({ eq: eqMock }))
    fromMock.mockImplementation(() => ({ delete: deleteMock }))

    await deleteWritingGuide('g1', 'g1/file.pdf')
    expect(storageFromMock).toHaveBeenCalledWith('guides')
    expect(deleteMock).toHaveBeenCalled()
    expect(eqMock).toHaveBeenCalledWith('id', 'g1')
  })

  it('proceeds even when storage.delete fails (best-effort)', async () => {
    storageFromMock.mockImplementation(() => ({ remove: () => ({ error: { message: 'not found' } }) }))
    const eqMock = vi.fn(() => ({ error: null }))
    const deleteMock = vi.fn(() => ({ eq: eqMock }))
    fromMock.mockImplementation(() => ({ delete: deleteMock }))

    await expect(deleteWritingGuide('g1', 'g1/file.pdf')).resolves.toBeUndefined()
    expect(deleteMock).toHaveBeenCalled()
  })

  it('throws when row deletion fails', async () => {
    storageFromMock.mockImplementation(() => ({ remove: () => ({ error: null }) }))
    const eqMock = vi.fn(() => ({ error: { message: 'forbidden' } }))
    const deleteMock = vi.fn(() => ({ eq: eqMock }))
    fromMock.mockImplementation(() => ({ delete: deleteMock }))

    await expect(deleteWritingGuide('g1', 'g1/file.pdf')).rejects.toMatchObject({
      message: 'forbidden',
    })
  })

  it('skips storage call when filePath is empty', async () => {
    const eqMock = vi.fn(() => ({ error: null }))
    const deleteMock = vi.fn(() => ({ eq: eqMock }))
    fromMock.mockImplementation(() => ({ delete: deleteMock }))

    await deleteWritingGuide('g1', '')
    expect(storageFromMock).not.toHaveBeenCalled()
    expect(deleteMock).toHaveBeenCalled()
  })
})