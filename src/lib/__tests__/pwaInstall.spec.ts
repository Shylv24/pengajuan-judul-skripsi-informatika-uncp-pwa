import { describe, expect, it, vi } from 'vitest'
import {
  isAuthFlowRoute,
  isInstallSnoozed,
  isIosInstallable,
  isStandaloneMode,
  readVisitCount,
  snoozeInstallPrompt,
} from '@/lib/pwaInstall'

describe('pwaInstall', () => {
  it('detects auth flow routes', () => {
    expect(isAuthFlowRoute('login')).toBe(true)
    expect(isAuthFlowRoute('student-login')).toBe(true)
    expect(isAuthFlowRoute('register')).toBe(true)
    expect(isAuthFlowRoute('auth-callback')).toBe(true)
    expect(isAuthFlowRoute('complete-google-profile')).toBe(true)
    expect(isAuthFlowRoute('student-dashboard')).toBe(false)
  })

  it('tracks visit count in localStorage', () => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v)
      },
      removeItem: (k: string) => {
        store.delete(k)
      },
      clear: () => store.clear(),
    })
    expect(readVisitCount()).toBe(0)
  })

  it('snoozes install prompt until deadline', () => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v)
      },
      removeItem: (k: string) => {
        store.delete(k)
      },
      clear: () => store.clear(),
    })
    const now = 1_700_000_000_000
    expect(isInstallSnoozed(now)).toBe(false)
    snoozeInstallPrompt('later', now)
    expect(isInstallSnoozed(now)).toBe(true)
    expect(isInstallSnoozed(now + 4 * 24 * 60 * 60 * 1000)).toBe(false)
  })

  it('reports standalone helpers without throwing', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0', standalone: false })
    expect(typeof isStandaloneMode()).toBe('boolean')
    expect(typeof isIosInstallable()).toBe('boolean')
  })
})
