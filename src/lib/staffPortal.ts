/** Non-public staff login path segment (no leading slash). Override via VITE_STAFF_LOGIN_PATH. */
const RAW_SEGMENT = (import.meta.env.VITE_STAFF_LOGIN_PATH || 'portal-staf').replace(/^\/+/, '')

export const STAFF_LOGIN_SEGMENT = RAW_SEGMENT.replace(/\/+$/, '') || 'portal-staf'

export const STAFF_LOGIN_PATH = `/${STAFF_LOGIN_SEGMENT}`

export function isStaffAreaPath(path: string): boolean {
  return path.startsWith('/kaprodi') || path.startsWith('/admin')
}

export function isStaffRole(role: string | null | undefined): boolean {
  return role === 'admin' || role === 'kaprodi'
}

export function loginRouteNameForRole(
  role: string | null | undefined,
): 'staff-login' | 'login' {
  return isStaffRole(role) ? 'staff-login' : 'login'
}
