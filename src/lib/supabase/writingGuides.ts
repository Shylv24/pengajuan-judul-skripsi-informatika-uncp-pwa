import { supabase } from './client'
import type { WritingGuide, WritingGuideCategory } from './types'

const BUCKET = 'guides'

export const WRITING_GUIDE_CATEGORY_LABELS: Record<WritingGuideCategory, string> = {
  proposal: 'Panduan Proposal',
  skripsi: 'Panduan Skripsi',
  lainnya: 'Lainnya',
}

export interface ListWritingGuidesOptions {
  activeOnly?: boolean
  postApprovalOnly?: boolean
}

export async function listWritingGuides(
  opts?: ListWritingGuidesOptions,
): Promise<WritingGuide[]> {
  let builder = supabase.from('writing_guides').select('*')
  if (opts?.activeOnly !== false) builder = builder.eq('is_active', true)
  if (opts?.postApprovalOnly) builder = builder.eq('visible_after_approval', true)
  const { data, error } = await builder
    .order('sort_order')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as WritingGuide[]
}

function sanitizePdfFilename(rawName: string): string {
  const cleaned = rawName
    .normalize('NFKD')
    .replace(/[^\w.-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80)
  const base = cleaned || 'panduan.pdf'
  return /\.pdf$/i.test(base) ? base : `${base}.pdf`
}

export async function createWritingGuide(input: {
  title: string
  description: string
  category: WritingGuideCategory
  file: File
  visibleAfterApproval?: boolean
  createdBy: string
  sortOrder?: number
}): Promise<WritingGuide> {
  const trimmedTitle = input.title.trim()
  if (!trimmedTitle) throw new Error('Judul panduan wajib diisi.')
  if (input.file.size > 10 * 1024 * 1024) {
    throw new Error('Ukuran file maksimal 10 MB.')
  }
  if (input.file.type !== 'application/pdf' && !/\.pdf$/i.test(input.file.name)) {
    throw new Error('File panduan harus berformat PDF.')
  }

  // Upload first under a pre-generated ID so we never expose an active row with an empty file_path.
  const guideId = crypto.randomUUID()
  const safeName = sanitizePdfFilename(input.file.name)
  const path = `${guideId}/${crypto.randomUUID()}-${safeName}`
  const { error: upErr } = await supabase.storage
    .from(BUCKET)
    .upload(path, input.file, { upsert: false, contentType: 'application/pdf' })
  if (upErr) throw upErr

  const { data: row, error: rowErr } = await supabase
    .from('writing_guides')
    .insert({
      id: guideId,
      title: trimmedTitle,
      description: input.description.trim(),
      category: input.category,
      file_path: path,
      file_size_kb: Math.round(input.file.size / 1024),
      visible_after_approval: input.visibleAfterApproval ?? true,
      is_active: true,
      sort_order: input.sortOrder ?? 0,
      created_by: input.createdBy,
    })
    .select('*')
    .single()
  if (rowErr) {
    await supabase.storage.from(BUCKET).remove([path]).catch(() => {})
    throw rowErr
  }
  return row as WritingGuide
}

export async function updateWritingGuide(
  id: string,
  patch: Partial<Pick<WritingGuide, 'title' | 'description' | 'category' | 'is_active' | 'visible_after_approval' | 'sort_order'>>,
): Promise<WritingGuide> {
  const { data, error } = await supabase
    .from('writing_guides')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw error
  return data as WritingGuide
}

export async function deleteWritingGuide(id: string, filePath: string): Promise<void> {
  // Delete storage object first; the row deletion is the committed state.
  if (filePath) {
    const { error: delErr } = await supabase.storage.from(BUCKET).remove([filePath])
    if (delErr) {
      // Log but continue — row will still be removed; dangling files are recoverable later.
      console.warn('Failed to delete guide file (continuing):', delErr.message)
    }
  }
  const { error: rowErr } = await supabase.from('writing_guides').delete().eq('id', id)
  if (rowErr) throw rowErr
}

export function guideDownloadUrl(filePath: string): string {
  return supabase.storage.from(BUCKET).getPublicUrl(filePath).data.publicUrl
}