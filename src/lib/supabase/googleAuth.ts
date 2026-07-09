import { supabase } from './client'

const OAUTH_CALLBACK_PATH = '/auth/callback'

export function getOAuthRedirectUrl(): string {
  return `${window.location.origin}${OAUTH_CALLBACK_PATH}`
}

export async function signInWithGoogle(): Promise<void> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: getOAuthRedirectUrl(),
      queryParams: { prompt: 'select_account' },
    },
  })
  if (error) throw error
}

export async function linkGoogleIdentity(): Promise<void> {
  const { error } = await supabase.auth.linkIdentity({
    provider: 'google',
    options: {
      redirectTo: `${getOAuthRedirectUrl()}?link=1`,
      queryParams: { prompt: 'select_account' },
    },
  })
  if (error) throw error
}

export async function completeGoogleStudentProfile(input: {
  nim: string
  phone: string
  fullName: string
}): Promise<void> {
  const { error } = await supabase.rpc('complete_google_student_profile', {
    p_nim: input.nim,
    p_phone: input.phone,
    p_full_name: input.fullName,
  })
  if (error) throw error
}

export async function syncGoogleEmailFromIdentity(): Promise<void> {
  const { error } = await supabase.rpc('sync_google_email_from_identity')
  if (error) throw error
}

export async function checkGoogleEmailAvailable(email: string): Promise<boolean> {
  const { data, error } = await supabase
    .rpc('check_google_email_available', { p_email: email })
    .single()
  if (error) throw error
  return Boolean(data)
}

/** Gmail linked to this auth user via Google identity provider. */
export function getLinkedGoogleEmail(
  identities: { provider: string; identity_data?: Record<string, unknown> }[] | undefined,
): string | null {
  const google = identities?.find((i) => i.provider === 'google')
  const email = google?.identity_data?.email
  return typeof email === 'string' ? email.toLowerCase() : null
}

export async function hasGoogleIdentity(): Promise<boolean> {
  const { data, error } = await supabase.auth.getUser()
  if (error) throw error
  return Boolean(data.user?.identities?.some((i) => i.provider === 'google'))
}
