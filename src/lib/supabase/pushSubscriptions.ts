import { supabase } from './client'

/** Upsert a Web Push subscription for the current user (idempotent by endpoint). */
export async function savePushSubscription(input: {
  userId: string
  endpoint: string
  p256dh: string
  authKey: string
}): Promise<void> {
  const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 200) : null
  const { error: rpcError } = await supabase.rpc('upsert_my_push_subscription', {
    p_endpoint: input.endpoint,
    p_p256dh: input.p256dh,
    p_auth_key: input.authKey,
    p_user_agent: userAgent,
  })
  if (!rpcError) return
  if (!/PGRST202|could not find|function .* does not exist/i.test(rpcError.message ?? '')) {
    throw rpcError
  }

  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: input.userId,
      endpoint: input.endpoint,
      p256dh: input.p256dh,
      auth_key: input.authKey,
      user_agent: userAgent,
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
