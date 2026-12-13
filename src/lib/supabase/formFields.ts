import { supabase } from './client'
import type { FormField } from './types'

export async function listFormFields(includeInactive = false): Promise<FormField[]> {
  let query = supabase.from('form_fields').select('*').order('sort_order', { ascending: true })
  if (!includeInactive) query = query.eq('is_active', true)
  const { data, error } = await query
  if (error) throw error
  return ((data ?? []) as FormField[]).map((row) => ({
    ...row,
    help_text: row.help_text ?? '',
    options: Array.isArray(row.options) ? row.options : [],
  }))
}

export async function listActiveFormFields(): Promise<FormField[]> {
  return listFormFields(false)
}

export async function updateFormField(
  id: string,
  patch: Partial<FormField>,
): Promise<FormField> {
  const { data, error } = await supabase
    .from('form_fields')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw error
  return data as FormField
}

export async function reorderFormFields(orderedIds: string[]): Promise<void> {
  const { error } = await supabase.rpc('reorder_form_fields', {
    p_ordered_ids: orderedIds,
  })
  if (!error) return
  if (!/PGRST202|could not find|function .* does not exist/i.test(error.message ?? '')) {
    throw error
  }
  const results = await Promise.all(
    orderedIds.map((id, index) =>
      supabase
        .from('form_fields')
        .update({ sort_order: (index + 1) * 10, updated_at: new Date().toISOString() })
        .eq('id', id),
    ),
  )
  const failed = results.find((r) => r.error)
  if (failed?.error) throw failed.error
}

export async function createCustomFormField(input: {
  field_key: string
  label: string
  help_text?: string
  field_type: Exclude<FormField['field_type'], 'references' | 'theme_select'>
  min_words?: number | null
  required?: boolean
  sort_order?: number
}): Promise<FormField> {
  const { data, error } = await supabase
    .from('form_fields')
    .insert({
      field_key: input.field_key,
      label: input.label,
      help_text: input.help_text ?? '',
      field_type: input.field_type,
      storage_kind: 'extra',
      proposal_column: null,
      min_words: input.min_words ?? null,
      min_count: null,
      required: input.required ?? true,
      sort_order: input.sort_order ?? 100,
      is_active: true,
      is_system: false,
      print_on_cover: false,
      print_on_attachment: true,
      options: [],
    })
    .select('*')
    .single()
  if (error) throw error
  return data as FormField
}
