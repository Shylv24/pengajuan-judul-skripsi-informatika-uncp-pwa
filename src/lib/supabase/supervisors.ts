import { supabase } from './client'
import { getCurrentAcademicYearId } from './proposals'
import type { Supervisor } from './types'

export interface SupervisorWithLoad extends Supervisor {
  as_pembimbing_1: number
  as_pembimbing_2: number
  total: number
}

export async function listSupervisors(activeOnly = true): Promise<Supervisor[]> {
  let query = supabase.from('supervisors').select('*').order('full_name')
  if (activeOnly) query = query.eq('is_active', true)
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as Supervisor[]
}

/** Prefer server RPC; fall back to lean client aggregation. */
export async function listSupervisorsWithLoad(): Promise<SupervisorWithLoad[]> {
  try {
    const { data, error } = await supabase.rpc('supervisor_load_stats')
    if (!error && data && typeof data === 'object') {
      const rows = (data as { supervisors?: SupervisorWithLoad[] }).supervisors
      if (Array.isArray(rows)) return rows.map(normalizeLoadRow)
    }
  } catch {
    // RPC missing on remote — use client aggregation.
  }
  return listSupervisorsWithLoadFallback()
}

async function listSupervisorsWithLoadFallback(): Promise<SupervisorWithLoad[]> {
  const [supervisors, yearId] = await Promise.all([
    listSupervisors(false),
    getCurrentAcademicYearId(),
  ])

  let query = supabase
    .from('proposals')
    .select('supervisor_1_id, supervisor_2_id')
    .in('status', ['approved', 'completed'])
  if (yearId) query = query.eq('academic_year_id', yearId)
  const { data, error } = await query
  if (error) throw error

  const as1 = new Map<string, number>()
  const as2 = new Map<string, number>()
  for (const row of data ?? []) {
    if (row.supervisor_1_id) {
      as1.set(row.supervisor_1_id, (as1.get(row.supervisor_1_id) ?? 0) + 1)
    }
    if (row.supervisor_2_id) {
      as2.set(row.supervisor_2_id, (as2.get(row.supervisor_2_id) ?? 0) + 1)
    }
  }

  const withLoad = supervisors.map((s) => {
    const a1 = as1.get(s.id) ?? 0
    const a2 = as2.get(s.id) ?? 0
    return {
      ...s,
      as_pembimbing_1: a1,
      as_pembimbing_2: a2,
      total: a1 + a2,
    }
  })

  return withLoad.sort((a, b) => {
    if (a.is_active !== b.is_active) return a.is_active ? -1 : 1
    if (a.total !== b.total) return a.total - b.total
    return a.full_name.localeCompare(b.full_name, 'id')
  })
}

function normalizeLoadRow(row: SupervisorWithLoad): SupervisorWithLoad {
  return {
    id: row.id,
    full_name: row.full_name,
    nidn: row.nidn ?? null,
    is_active: Boolean(row.is_active),
    created_at: row.created_at,
    as_pembimbing_1: Number(row.as_pembimbing_1) || 0,
    as_pembimbing_2: Number(row.as_pembimbing_2) || 0,
    total: Number(row.total) || 0,
  }
}

export async function addSupervisor(input: {
  full_name: string
  nidn?: string | null
}): Promise<Supervisor> {
  const { data, error } = await supabase
    .from('supervisors')
    .insert({ full_name: input.full_name, nidn: input.nidn ?? null })
    .select('*')
    .single()
  if (error) throw error
  return data as Supervisor
}

export async function setSupervisorActive(id: string, isActive: boolean): Promise<void> {
  const { error } = await supabase.from('supervisors').update({ is_active: isActive }).eq('id', id)
  if (error) throw error
}
