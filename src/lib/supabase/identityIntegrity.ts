import { supabase } from './client'

export type NimRegistrationInfo = {
  registered: boolean
  maskedEmail: string | null
}

/**
 * Pre-auth check: is this NIM already registered? Returns the linked email
 * MASKED server-side (e.g. jo***oe@gmail.com) — raw emails never leave the DB.
 */
export async function getNimRegistrationInfo(nim: string): Promise<NimRegistrationInfo> {
  const { data, error } = await supabase
    .rpc('get_nim_registration_info', { p_nim: nim.trim() })
    .single()
  if (error) throw error
  const row = data as { registered?: boolean; masked_email?: string | null } | null
  return {
    registered: Boolean(row?.registered),
    maskedEmail: row?.masked_email ?? null,
  }
}

/**
 * Deletes the current Google "ghost" account (student without NIM) via the
 * delete-ghost-user Edge Function. Called when the user declines registration.
 */
export async function deleteGhostAccount(userId: string): Promise<void> {
  const { error } = await supabase.functions.invoke('delete-ghost-user', {
    body: { user_id: userId },
  })
  if (error) throw error
}

export type GoogleAuthMode = 'link' | 'sign-in' | 'ghost'

/**
 * Classifies the post-OAuth session:
 * - 'ghost'  → Google identity present but no NIM assigned yet (onboarding pending)
 * - 'link'   → explicit "link Google to my NIM account" flow
 * - 'sign-in'→ returning student with NIM + linked Google
 */
export function classifyGoogleAuthMode(input: {
  isLink: boolean
  hasNim: boolean
  hasGoogleIdentity: boolean
}): GoogleAuthMode {
  if (input.isLink) return 'link'
  if (!input.hasNim && input.hasGoogleIdentity) return 'ghost'
  return 'sign-in'
}
