import { supabase } from './client'
import type { Concentration, ResearchTheme } from './types'

export async function listResearchThemes(filters?: {
  academicYearId?: string
  concentration?: Concentration | null
  activeOnly?: boolean
}): Promise<ResearchTheme[]> {
  let query = supabase
    .from('research_themes')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('title', { ascending: true })

  if (filters?.academicYearId) query = query.eq('academic_year_id', filters.academicYearId)
  if (filters?.concentration) query = query.eq('concentration', filters.concentration)
  if (filters?.activeOnly !== false) query = query.eq('is_active', true)

  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as ResearchTheme[]
}

export async function createResearchTheme(input: {
  academic_year_id: string
  concentration: Concentration
  title: string
  description?: string
  sort_order?: number
}): Promise<ResearchTheme> {
  const { data, error } = await supabase
    .from('research_themes')
    .insert({
      academic_year_id: input.academic_year_id,
      concentration: input.concentration,
      title: input.title.trim(),
      description: input.description?.trim() ?? '',
      sort_order: input.sort_order ?? 100,
      is_active: true,
    })
    .select('*')
    .single()
  if (error) throw error
  return data as ResearchTheme
}

export async function updateResearchTheme(
  id: string,
  patch: Partial<Pick<ResearchTheme, 'title' | 'description' | 'is_active' | 'sort_order' | 'concentration'>>,
): Promise<ResearchTheme> {
  const { data, error } = await supabase
    .from('research_themes')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw error
  return data as ResearchTheme
}

export async function deleteResearchTheme(id: string): Promise<void> {
  const { error } = await supabase.from('research_themes').delete().eq('id', id)
  if (error) throw error
}

export async function reorderResearchThemes(orderedIds: string[]): Promise<void> {
  const { error } = await supabase.rpc('reorder_research_themes', {
    p_ordered_ids: orderedIds,
  })
  if (!error) return
  if (!/PGRST202|could not find|function .* does not exist/i.test(error.message ?? '')) {
    throw error
  }
  const results = await Promise.all(
    orderedIds.map((id, index) =>
      supabase
        .from('research_themes')
        .update({ sort_order: (index + 1) * 10, updated_at: new Date().toISOString() })
        .eq('id', id),
    ),
  )
  const failed = results.find((r) => r.error)
  if (failed?.error) throw failed.error
}
