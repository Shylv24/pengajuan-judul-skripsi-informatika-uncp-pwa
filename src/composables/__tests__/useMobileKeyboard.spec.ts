import { describe, expect, it } from 'vitest'
import { initMobileKeyboard, useMobileKeyboard } from '../useMobileKeyboard'

describe('useMobileKeyboard', () => {
  it('exports readonly keyboard state', () => {
    initMobileKeyboard()
    const { keyboardOpen, inputFocused } = useMobileKeyboard()
    expect(keyboardOpen.value).toBe(false)
    expect(inputFocused.value).toBe(false)
  })
})
