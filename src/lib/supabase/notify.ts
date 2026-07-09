import { supabase } from './client'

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
