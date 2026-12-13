const VISIT_COUNT_KEY = 'uncp-pwa-visit-count'
const SNOOZE_UNTIL_KEY = 'uncp-install-snooze-until'

const SNOOZE_LATER_MS = 3 * 24 * 60 * 60 * 1000 // 3 days
const SNOOZE_DISMISS_MS = 7 * 24 * 60 * 60 * 1000 // 7 days

export const PWA_PROMPT_DELAY_MS = 4_000
export const PWA_PROMPT_AFTER_LOGIN_MS = 2_000

export function isStandaloneMode(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
  )
}

/** iOS Safari — no beforeinstallprompt; user adds via Share sheet. */
export function isIosInstallable(): boolean {
  const ua = window.navigator.userAgent
  const isIos = /iPad|iPhone|iPod/.test(ua)
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)
  return isIos && isSafari && !isStandaloneMode()
}

export function isAndroidInstallable(): boolean {
  return /Android/i.test(window.navigator.userAgent) && !isStandaloneMode()
}

export function readVisitCount(): number {
  try {
    const raw = localStorage.getItem(VISIT_COUNT_KEY)
    const n = raw ? Number.parseInt(raw, 10) : 0
    return Number.isFinite(n) && n >= 0 ? n : 0
  } catch {
    return 0
  }
}

export function incrementVisitCount(): number {
  const next = readVisitCount() + 1
  try {
    localStorage.setItem(VISIT_COUNT_KEY, String(next))
  } catch {
    // best-effort
  }
  return next
}

export function getSnoozeUntil(): number {
  try {
    const raw = localStorage.getItem(SNOOZE_UNTIL_KEY)
    const n = raw ? Number.parseInt(raw, 10) : 0
    return Number.isFinite(n) ? n : 0
  } catch {
    return 0
  }
}

export function isInstallSnoozed(now = Date.now()): boolean {
  return getSnoozeUntil() > now
}

export function snoozeInstallPrompt(kind: 'later' | 'dismiss', now = Date.now()): void {
  const duration = kind === 'later' ? SNOOZE_LATER_MS : SNOOZE_DISMISS_MS
  try {
    localStorage.setItem(SNOOZE_UNTIL_KEY, String(now + duration))
  } catch {
    // best-effort
  }
}

export function clearInstallSnooze(): void {
  try {
    localStorage.removeItem(SNOOZE_UNTIL_KEY)
  } catch {
    // best-effort
  }
}

/** Routes where an install popup would interrupt auth flows. */
export function isAuthFlowRoute(routeName: string | null | undefined): boolean {
  if (!routeName) return false
  return [
    'login',
    'student-login',
    'register',
    'auth-callback',
    'staff-login',
    'complete-google-profile',
    'home-redirect',
  ].includes(routeName)
}
