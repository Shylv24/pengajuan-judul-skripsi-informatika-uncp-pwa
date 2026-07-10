import { supabase } from './client'

/** Upsert a Web Push subscription for the current user (idempotent by endpoint). */
export async function savePushSubscription(input: {
  userId: string
  endpoint: string
  p256dh: string
  authKey: string
}): Promise<void> {
  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: input.userId,
      endpoint: input.endpoint,
      p256dh: input.p256dh,
      auth_key: input.authKey,
    },
    { onConflict: 'endpoint' },
  )
  if (error) throw error
}

/** Remove a subscription by endpoint (RLS scopes deletion to the owner). */
export async function removePushSubscription(endpoint: string): Promise<void> {
  const { error } = await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint)
  if (error) throw error
}
