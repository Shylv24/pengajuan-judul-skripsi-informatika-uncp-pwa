/** Synthetic email domain for NIM-based Supabase Auth (no campus email required). */
export const NIM_AUTH_EMAIL_DOMAIN = 'student.uncp.ac.id'

/** Normalize NIM for storage and lookup (trim + uppercase). */
export function normalizeNim(nim: string): string {
  return nim.trim().toUpperCase()
}

/**
 * Convert a student NIM to the internal Supabase Auth email.
 * Note: normalizeNim() uppercases for DB storage consistency, but the email
 * is lowercased here because SMTP addresses are case-insensitive by spec.
 * For digit-only NIMs (the current validation rule) this is a no-op.
 */
export function nimToAuthEmail(nim: string): string {
  return `${normalizeNim(nim).toLowerCase()}@${NIM_AUTH_EMAIL_DOMAIN}`
}

/**
 * Login identifier: NIM (digits) or legacy email for staff / test accounts.
 */
export function resolveAuthEmail(identifier: string): string {
  const trimmed = identifier.trim()
  if (trimmed.includes('@')) return trimmed.toLowerCase()
  return nimToAuthEmail(trimmed)
}

/** Typical UNCP NIM: 6–14 digits. */
export function isValidNim(nim: string): boolean {
  return /^\d{6,14}$/.test(normalizeNim(nim))
}

/** Indonesian mobile: 10–13 digits, optional leading 0 or +62. */
export function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '')
  return digits.length >= 10 && digits.length <= 13
}

export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  if (digits.startsWith('62')) return `0${digits.slice(2)}`
  if (digits.startsWith('8')) return `0${digits}`
  return digits
}

/** True for `{nim}@student.uncp.ac.id` accounts (NIM + password login). */
export function isSyntheticStudentEmail(email: string): boolean {
  return email.trim().toLowerCase().endsWith(`@${NIM_AUTH_EMAIL_DOMAIN}`)
}

/** Staff accounts use a real registered email, not synthetic NIM email. */
export function isStaffLoginEmail(email: string): boolean {
  const lower = email.trim().toLowerCase()
  return lower.includes('@') && !isSyntheticStudentEmail(lower)
}
