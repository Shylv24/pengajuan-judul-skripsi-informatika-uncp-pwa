import { supabase } from './client'

export interface PushServerConfig {
  ok: boolean
  reason?: string
  publicKeyChars?: number
  publicKeyBytes?: number | null
  fingerprint?: string
  hasPrivateKey?: boolean
  hasSubject?: boolean
}

/** Fetch VAPID fingerprint from Supabase secrets (via push-diag Edge Function). */
export async function fetchPushServerConfig(): Promise<PushServerConfig> {
  const { data, error } = await supabase.functions.invoke<PushServerConfig>('push-diag')
  if (error) throw error
  return data ?? { ok: false, reason: 'empty_response' }
}
