import { supabase } from './client'
import type { UserRole } from './types'

/**
 * Trigger the `push-notify` Edge Function for a single recipient. Best-effort:
 * callers should not block critical flows on delivery. Kept here so `.vue`
 * files never import the Supabase client directly (see AGENTS.md boundaries).
 */
export async function sendPushNotification(input: {
  userId: string
  title: string
  body: string
  url?: string
}): Promise<void> {
  const { error } = await supabase.functions.invoke('push-notify', {
    body: {
      user_id: input.userId,
      title: input.title,
      body: input.body,
      url: input.url ?? '/mahasiswa',
    },
  })
  if (error) throw error
}

/**
 * Notify every user of a given role (e.g. all Kaprodi when a proposal is
 * submitted). Recipient lookup happens server-side with the service role,
 * so students never need read access to staff profiles (RLS-safe).
 */
export async function sendPushToRole(input: {
  role: UserRole
  title: string
  body: string
  url?: string
  event?: 'proposal_submitted'
  proposalId?: string
}): Promise<void> {
  const { error } = await supabase.functions.invoke('push-notify', {
    body: {
      role: input.role,
      title: input.title,
      body: input.body,
      url: input.url ?? '/kaprodi',
      ...(input.event ? { event: input.event } : {}),
      ...(input.proposalId ? { proposal_id: input.proposalId } : {}),
    },
  })
  if (error) throw error
}
