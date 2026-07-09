import { supabase } from './client'
import type { Supervisor } from './types'

export async function listSupervisors(activeOnly = true): Promise<Supervisor[]> {
  let query = supabase.from('supervisors').select('*').order('full_name')
  if (activeOnly) query = query.eq('is_active', true)
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as Supervisor[]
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
