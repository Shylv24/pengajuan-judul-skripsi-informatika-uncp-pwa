import { supabase } from './client'
import { formatPeriodLabel, TERM_LABELS } from './academicPeriods'
import type { AcademicTerm, PaymentImport, PaymentImportResult, PaymentRecord } from './types'

// ---------- CSV parsing ----------------------------------------------

export interface ParsedPaymentRow {
  nim: string
  paid_at: string | null
}

export interface PaymentCsvParseResult {
  rows: ParsedPaymentRow[]
  invalidRows: { lineNumber: number; raw: string; reason: string }[]
  detectedHeader: boolean
}

/**
 * Minimal RFC-4180-ish CSV parser that supports quoted fields, embedded
 * newlines inside quotes, and escaped double quotes (""). No external deps.
 * Mirrors the spreadsheet format exported by bagian keuangan — typically
 * one column or a header row `nim[,paid_at]`.
 */
export function parsePaymentCsv(text: string): PaymentCsvParseResult {
  // Strip UTF-8 BOM (Excel CSV UTF-8 export) and normalise line endings.
  const source = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const rows: string[][] = []
  let field = ''
  let row: string[] = []
  let inQuotes = false

  for (let i = 0; i < source.length; i++) {
    const ch = source[i]
    if (inQuotes) {
      if (ch === '"') {
        if (source[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        field += ch
      }
    } else {
      if (ch === '"') {
        inQuotes = true
      } else if (ch === ',') {
        row.push(field)
        field = ''
      } else if (ch === '\n') {
        row.push(field)
        rows.push(row)
        row = []
        field = ''
      } else {
        field += ch
      }
    }
  }
  // Flush trailing field/row (file without final newline).
  if (field.length > 0 || row.length > 0) {
    row.push(field)
    rows.push(row)
  }

  // Detect a header row by looking for `nim` (case-insensitive) in row 0.
  let detectedHeader = false
  let dataRows = rows
  if (rows.length > 0) {
    const first = rows[0]
    const loweredFirst = first.map((c) => c.trim().toLowerCase())
    if (loweredFirst.includes('nim')) {
      detectedHeader = true
      dataRows = rows.slice(1)
    }
  }

  // Determine column index for nim and paid_at.
  // If header was detected trust it; otherwise assume the first column is nim,
  // optional second column is paid_at.
  let nimIndex = 0
  let paidAtIndex = -1
  if (detectedHeader) {
    const header = rows[0].map((c) => c.trim().toLowerCase())
    nimIndex = header.findIndex((h) => h === 'nim' || h === 'no_nim' || h === 'no. nim')
    if (nimIndex === -1) nimIndex = 0
    paidAtIndex = header.findIndex(
      (h) => h === 'paid_at' || h === 'tanggal' || h === 'tanggal_bayar' || h === 'tanggal_pembayaran',
    )
  } else if (dataRows.length > 0 && dataRows[0].length >= 2) {
    paidAtIndex = 1
  }

  const parsedRows: ParsedPaymentRow[] = []
  const invalidRows: PaymentCsvParseResult['invalidRows'] = []

  dataRows.forEach((cols, idx) => {
    const trimmedAll = cols.map((c) => c.trim()).join('')
    if (!trimmedAll) return // skip empty lines

    const rawNim = (cols[nimIndex] ?? '').trim()
    const nim = rawNim.toUpperCase().replace(/\s+/g, '')
    const lineNumber = idx + (detectedHeader ? 2 : 1)

    if (!nim) {
      invalidRows.push({ lineNumber, raw: cols.join(','), reason: 'NIM kosong' })
      return
    }
    if (!/^[A-Z0-9]+$/.test(nim)) {
      invalidRows.push({ lineNumber, raw: cols.join(','), reason: 'NIM mengandung karakter non-alfanumerik' })
      return
    }

    let paidAt: string | null = null
    if (paidAtIndex >= 0) {
      const rawPaid = (cols[paidAtIndex] ?? '').trim()
      if (rawPaid) {
        const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(rawPaid)
        if (dmy) {
          const day = Number(dmy[1])
          const month = Number(dmy[2])
          const year = Number(dmy[3])
          if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
            const dt = new Date(Date.UTC(year, month - 1, day))
            if (dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day) {
              paidAt = dt.toISOString()
            }
          }
        } else {
          const parsed = Date.parse(rawPaid)
          if (!Number.isNaN(parsed)) {
            paidAt = new Date(parsed).toISOString()
          }
        }
      }
    }

    parsedRows.push({ nim, paid_at: paidAt })
  })

  return { rows: parsedRows, invalidRows, detectedHeader }
}

// ---------- Supabase calls -------------------------------------------

export async function importPayments(
  rows: ParsedPaymentRow[],
  periodId: string,
  fileName: string,
): Promise<PaymentImportResult> {
  const payload = rows.map((r) => ({
    nim: r.nim,
    paid_at: r.paid_at,
  }))
  const { data, error } = await supabase.rpc('import_payments', {
    p_records: payload,
    p_period_id: periodId,
    p_file_name: fileName,
  })
  if (error) throw error
  const result = data as Partial<PaymentImportResult> | null
  if (!result || !result.importId) {
    throw new Error('Hasil import pembayaran tidak valid.')
  }
  return result as PaymentImportResult
}

export type PaymentImportWithRelations = PaymentImport & {
  academic_period?: PaymentImport['academic_period']
  importer?: PaymentImport['importer']
}

export async function listPaymentImports(limit = 20): Promise<PaymentImportWithRelations[]> {
  const { data, error } = await supabase
    .from('payment_imports')
    .select(
      `
      *,
      academic_period:academic_periods (
        id, academic_year_id, term, is_current, created_at,
        academic_year:academic_years ( id, label, is_current, created_at )
      ),
      importer:profiles!payment_imports_imported_by_fkey ( id, full_name, email )
      `,
    )
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return ((data ?? []) as PaymentImportWithRelations[]).map((item) => {
    if (!item.academic_period) return item
    const yearLabel = item.academic_period.academic_year?.label ?? ''
    const term = item.academic_period.term as AcademicTerm
    return {
      ...item,
      academic_period: {
        ...item.academic_period,
        label: yearLabel ? formatPeriodLabel(yearLabel, term) : TERM_LABELS[term],
      },
    }
  })
}

export async function listPaymentRecordsByImport(importId: string): Promise<PaymentRecord[]> {
  const { data, error } = await supabase
    .from('payment_records')
    .select('*')
    .eq('import_id', importId)
    .order('nim')
  if (error) throw error
  return (data ?? []) as PaymentRecord[]
}

export async function listMyPaymentRecords(): Promise<PaymentRecord[]> {
  const { data, error } = await supabase
    .from('payment_records')
    .select('*, academic_period:academic_periods!inner ( id, is_current )')
    .eq('academic_period.is_current' as string, true)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as PaymentRecord[]
}