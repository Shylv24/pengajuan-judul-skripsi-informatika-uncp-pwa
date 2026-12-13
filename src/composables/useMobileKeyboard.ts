import { onScopeDispose, readonly, ref, watch } from 'vue'

const keyboardOpen = ref(false)
const inputFocused = ref(false)

let bound = false
let blurTimer: ReturnType<typeof setTimeout> | null = null
let scrollTimer: ReturnType<typeof setTimeout> | null = null

function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(max-width: 1023px)').matches
}

function isTextEntryField(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  if (el.isContentEditable) return true
  const tag = el.tagName
  if (tag === 'TEXTAREA') return true
  if (tag === 'SELECT') return true
  if (tag !== 'INPUT') return false
  const type = (el as HTMLInputElement).type
  return !['button', 'submit', 'reset', 'checkbox', 'radio', 'file', 'hidden', 'range', 'color'].includes(
    type,
  )
}

function activeTextField(): HTMLElement | null {
  const active = document.activeElement
  return active instanceof HTMLElement && isTextEntryField(active) ? active : null
}

function syncKeyboardState() {
  if (!isMobileViewport()) {
    keyboardOpen.value = false
    inputFocused.value = false
    return
  }

  const focused = Boolean(activeTextField())
  inputFocused.value = focused
  keyboardOpen.value = focused
}

function scrollFieldIntoView(el: HTMLElement) {
  if (scrollTimer) clearTimeout(scrollTimer)
  scrollTimer = setTimeout(() => {
    el.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, 280)
}

function onFocusIn(event: FocusEvent) {
  if (!isTextEntryField(event.target)) return
  if (blurTimer) {
    clearTimeout(blurTimer)
    blurTimer = null
  }
  inputFocused.value = true
  syncKeyboardState()
  if (isMobileViewport() && event.target instanceof HTMLElement) {
    scrollFieldIntoView(event.target)
  }
}

function onFocusOut() {
  blurTimer = setTimeout(() => {
    inputFocused.value = Boolean(activeTextField())
    syncKeyboardState()
  }, 120)
}

function onViewportChange() {
  syncKeyboardState()
  const field = activeTextField()
  if (field && keyboardOpen.value) {
    scrollFieldIntoView(field)
  }
}

function onWindowResize() {
  if (!isMobileViewport()) {
    keyboardOpen.value = false
    inputFocused.value = false
    return
  }
  syncKeyboardState()
}

/** Bind once at app root — shared keyboard state for bottom nav / action bars. */
export function initMobileKeyboard() {
  if (bound || typeof window === 'undefined') return
  bound = true

  document.addEventListener('focusin', onFocusIn, true)
  document.addEventListener('focusout', onFocusOut, true)
  window.visualViewport?.addEventListener('resize', onViewportChange)
  window.visualViewport?.addEventListener('scroll', onViewportChange)
  window.addEventListener('resize', onWindowResize)
}

export function useMobileKeyboard() {
  return {
    keyboardOpen: readonly(keyboardOpen),
    inputFocused: readonly(inputFocused),
  }
}

/** Toggle `html.keyboard-open` for global CSS (hide fixed chrome). */
export function useKeyboardRootClass() {
  watch(
    keyboardOpen,
    (open) => {
      document.documentElement.classList.toggle('keyboard-open', open)
    },
    { immediate: true },
  )

  onScopeDispose(() => {
    document.documentElement.classList.remove('keyboard-open')
  })
}
