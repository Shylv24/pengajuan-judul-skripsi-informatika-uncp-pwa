import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

/**
 * Appearance theme: 'system' (follow OS), 'light', or 'dark'.
 * Persisted in localStorage so the choice survives reloads (the anti-FOUC
 * script in index.html reads the same key before first paint).
 */
export type ThemePreference = 'system' | 'light' | 'dark'

export const THEME_STORAGE_KEY = 'uncp-theme'

const DARK_QUERY = '(prefers-color-scheme: dark)'

/** Brand green for light mode; matches --color-surface in dark mode. */
const LIGHT_THEME_COLOR = '#283F24'
const DARK_THEME_COLOR = '#201f19'

export function loadThemePreference(): ThemePreference {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY)
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw
  } catch {
    // localStorage unavailable (private mode / disabled) — fall back to light.
  }
  // Default is light; 'system' remains available as an explicit choice.
  return 'light'
}

export function systemPrefersDark(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(DARK_QUERY).matches
}

export const useThemeStore = defineStore('theme', () => {
  const preference = ref<ThemePreference>(loadThemePreference())

  /** Reactive mirror of the OS preference — keeps `resolvedTheme` live. */
  const systemDark = ref(systemPrefersDark())

  const resolvedTheme = computed<'light' | 'dark'>(() =>
    preference.value === 'system' ? (systemDark.value ? 'dark' : 'light') : preference.value,
  )

  const isDark = computed(() => resolvedTheme.value === 'dark')

  /** Toggle the transition class briefly so the swap feels seamless. */
  function withTransition(fn: () => void) {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const html = document.documentElement
    if (prefersReduced) {
      fn()
      return
    }
    html.classList.add('theme-transition')
    fn()
    window.setTimeout(() => html.classList.remove('theme-transition'), 360)
  }

  function apply() {
    const html = document.documentElement
    withTransition(() => {
      html.classList.toggle('dark', isDark.value)
      html.style.colorScheme = isDark.value ? 'dark' : 'light'
    })
    // Keep browser chrome (address bar, status bar) in sync with the theme.
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (meta) meta.content = isDark.value ? DARK_THEME_COLOR : LIGHT_THEME_COLOR
  }

  function setPreference(next: ThemePreference) {
    if (preference.value === next) return
    preference.value = next
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {
      // Persist is best-effort; in-memory state still works for the session.
    }
    apply()
  }

  let mq: MediaQueryList | null = null

  function init() {
    apply()
    if (mq || typeof window === 'undefined' || !('matchMedia' in window)) return
    mq = window.matchMedia(DARK_QUERY)
    mq.addEventListener('change', (e) => {
      systemDark.value = e.matches
      // Only re-apply when following the OS, so an explicit choice is sticky.
      if (preference.value === 'system') apply()
    })
  }

  return { preference, resolvedTheme, isDark, setPreference, init }
})
