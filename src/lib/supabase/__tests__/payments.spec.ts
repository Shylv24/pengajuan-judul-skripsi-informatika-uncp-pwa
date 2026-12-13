import { describe, expect, it, vi, beforeEach } from 'vitest'

const rpcMock = vi.hoisted(() => vi.fn())

vi.mock('@/lib/supabase/client', () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpcMock(...args),
  },
}))

import { importPayments, parsePaymentCsv } from '../payments'
import type { PaymentImportResult } from '../types'

// ---------- parsePaymentCsv (pure, no mocks) -------------------------

describe('parsePaymentCsv', () => {
  it('parses a single NIM column without header', () => {
    const { rows, invalidRows, detectedHeader } = parsePaymentCsv('2204411001\n2204411002\n2204411003')
    expect(detectedHeader).toBe(false)
    expect(rows).toHaveLength(3)
    expect(rows[0]).toEqual({ nim: '2204411001', paid_at: null })
    expect(rows[2].nim).toBe('2204411003')
    expect(invalidRows).toHaveLength(0)
  })

  it('detects and skips a header row containing "nim"', () => {
    const { rows, detectedHeader } = parsePaymentCsv('nim,paid_at\n2204411001,2025-08-01\n2204411002,')
    expect(detectedHeader).toBe(true)
    expect(rows).toHaveLength(2)
    expect(rows[0]).toEqual({ nim: '2204411001', paid_at: '2025-08-01T00:00:00.000Z' })
    expect(rows[1]).toEqual({ nim: '2204411002', paid_at: null })
  })

  it('uppercases and trims NIMs', () => {
    const { rows } = parsePaymentCsv('  2204411001  \n2204411002')
    expect(rows[0].nim).toBe('2204411001')
    expect(rows[1].nim).toBe('2204411002')
  })

  it('flags NIMs with non-alphanumeric characters', () => {
    const { rows, invalidRows } = parsePaymentCsv('22044/11001\n22044-11002\n2204411003')
    expect(rows).toEqual([{ nim: '2204411003', paid_at: null }])
    expect(invalidRows).toHaveLength(2)
    expect(invalidRows[0].reason).toContain('non-alfanumerik')
    expect(invalidRows[0].lineNumber).toBe(1)
    expect(invalidRows[1].lineNumber).toBe(2)
  })

  it('skips empty lines', () => {
    const { rows, invalidRows } = parsePaymentCsv('2204411001\n\n\n2204411002')
    expect(rows).toHaveLength(2)
    expect(invalidRows).toHaveLength(0)
  })

  it('flags empty NIM cells', () => {
    const { rows, invalidRows } = parsePaymentCsv('2204411001\n,2025-08-01\n2204411002')
    expect(rows.map((r) => r.nim)).toEqual(['2204411001', '2204411002'])
    expect(invalidRows).toHaveLength(1)
    expect(invalidRows[0].reason).toBe('NIM kosong')
  })

  it('parses paid_at as ISO date string', () => {
    const { rows } = parsePaymentCsv(
      'nim,paid_at\n2204411001,2025-08-05T10:30:00Z\n2204411002,2025-08-06',
    )
    expect(rows[0].paid_at).toBe('2025-08-05T10:30:00.000Z')
    expect(rows[1].paid_at).toBe('2025-08-06T00:00:00.000Z')
  })

  it('handles quoted fields with embedded commas', () => {
    const { rows } = parsePaymentCsv('"2204411001","2025-08-01"\n"2204411002","2025-08-02"')
    expect(rows).toEqual([
      { nim: '2204411001', paid_at: '2025-08-01T00:00:00.000Z' },
      { nim: '2204411002', paid_at: '2025-08-02T00:00:00.000Z' },
    ])
  })

  it('handles CRLF line endings', () => {
    const { rows } = parsePaymentCsv('2204411001\r\n2204411002\r\n')
    expect(rows.map((r) => r.nim)).toEqual(['2204411001', '2204411002'])
  })

  it('handles escaped double quotes inside quoted fields', () => {
    const { rows } = parsePaymentCsv('"22""04411001"\n2204411002')
    // "22""04411001" → 22"04411001 (non-alphanumeric → invalid)
    expect(rows).toEqual([{ nim: '2204411002', paid_at: null }])
  })

  it('returns empty arrays for blank input', () => {
    const result = parsePaymentCsv('')
    expect(result.rows).toEqual([])
    expect(result.invalidRows).toEqual([])
    expect(result.detectedHeader).toBe(false)
  })

  it('strips UTF-8 BOM and parses DD/MM/YYYY dates', () => {
    const { rows, invalidRows, detectedHeader } = parsePaymentCsv(
      '\uFEFFnim,paid_at\n2204411001,15/08/2025\n2204411002,31/02/2025',
    )
    expect(detectedHeader).toBe(true)
    expect(invalidRows).toHaveLength(0)
    expect(rows).toEqual([
      { nim: '2204411001', paid_at: '2025-08-15T00:00:00.000Z' },
      { nim: '2204411002', paid_at: null },
    ])
  })
})

// ---------- importPayments (mocked RPC) ------------------------------

describe('importPayments', () => {
  beforeEach(() => rpcMock.mockReset())

  it('calls import_payments RPC and returns the result', async () => {
    const expected: PaymentImportResult = {
      importId: 'imp-1',
      rowCount: 2,
      inserted: 2,
      updated: 0,
      matched: 2,
      unmatchedCount: 0,
      unmatchedNims: [],
      autoApproved: 1,
    }
    rpcMock.mockResolvedValue({ data: expected, error: null })

    const out = await importPayments(
      [{ nim: '2204411001', paid_at: null }, { nim: '2204411002', paid_at: null }],
      'period-1',
      'test.csv',
    )

    expect(rpcMock).toHaveBeenCalledWith('import_payments', {
      p_records: [
        { nim: '2204411001', paid_at: null },
        { nim: '2204411002', paid_at: null },
      ],
      p_period_id: 'period-1',
      p_file_name: 'test.csv',
    })
    expect(out).toEqual(expected)
  })

  it('throws on RPC error', async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: 'forbidden' } })
    await expect(
      importPayments([{ nim: '2204411001', paid_at: null }], 'period-1', ''),
    ).rejects.toThrow('forbidden')
  })
})