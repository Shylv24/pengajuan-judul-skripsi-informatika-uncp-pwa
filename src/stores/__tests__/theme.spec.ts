import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { THEME_STORAGE_KEY, useThemeStore } from '@/stores/theme'

/** Mutable OS dark preference — the matchMedia mock reads it live. */
let systemDark = false
let darkQueryHandler: ((e: { matches: boolean }) => void) | null = null

function stubLocalStorage() {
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
  return store
}

function stubMatchMedia() {
  vi.stubGlobal('matchMedia', (query: string) => {
    if (query === '(prefers-color-scheme: dark)') {
      return {
        get matches() {
          return systemDark
        },
        addEventListener: vi.fn((_type: string, cb: (e: { matches: boolean }) => void) => {
          darkQueryHandler = cb
        }),
        removeEventListener: vi.fn(),
      }
    }
    // prefers-reduced-motion → always no-preference so transitions run in tests
    return { matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }
  })
}

function setSystemDark(next: boolean) {
  systemDark = next
  darkQueryHandler?.({ matches: next })
}

describe('useThemeStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    stubLocalStorage()
    stubMatchMedia()
    systemDark = false
    darkQueryHandler = null
    document.documentElement.classList.remove('dark')
    document.documentElement.style.colorScheme = ''
    vi.useRealTimers()
  })

  it('defaults to light and stays light regardless of OS', () => {
    const theme = useThemeStore()
    theme.init()
    expect(theme.preference).toBe('light')
    expect(theme.resolvedTheme).toBe('light')
    expect(theme.isDark).toBe(false)

    setSystemDark(true)
    expect(theme.resolvedTheme).toBe('light')
    expect(theme.isDark).toBe(false)
  })

  it('loads a persisted explicit preference', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    const theme = useThemeStore()
    expect(theme.preference).toBe('dark')
    expect(theme.isDark).toBe(true)
  })

  it('ignores unknown stored values and falls back to light', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'neon')
    const theme = useThemeStore()
    expect(theme.preference).toBe('light')
  })

  it('applies the .dark class, color-scheme and theme-color on init', () => {
    systemDark = true
    localStorage.setItem(THEME_STORAGE_KEY, 'system')
    const meta = document.createElement('meta')
    meta.name = 'theme-color'
    meta.content = '#283F24'
    document.head.appendChild(meta)

    const theme = useThemeStore()
    theme.init()

    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.style.colorScheme).toBe('dark')
    expect(meta.content).toBe('#201f19')
  })

  it('setPreference persists the choice and applies the class', () => {
    const theme = useThemeStore()
    theme.setPreference('dark')

    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.style.colorScheme).toBe('dark')

    theme.setPreference('light')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })

  it('keeps an explicit choice sticky when the OS theme changes', () => {
    const theme = useThemeStore()
    theme.setPreference('light')
    theme.init()

    setSystemDark(true)
    expect(theme.resolvedTheme).toBe('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })

  it('follows live OS changes while in system mode', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'system')
    const theme = useThemeStore()
    theme.init()
    expect(theme.isDark).toBe(false)

    setSystemDark(true)
    expect(theme.isDark).toBe(true)
    expect(document.documentElement.classList.contains('dark')).toBe(true)

    setSystemDark(false)
    expect(theme.isDark).toBe(false)
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })
})
