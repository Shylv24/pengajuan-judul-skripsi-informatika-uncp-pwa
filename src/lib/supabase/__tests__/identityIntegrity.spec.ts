import { describe, expect, it } from 'vitest'
import { classifyGoogleAuthMode } from '../identityIntegrity'

describe('classifyGoogleAuthMode', () => {
  it('returns ghost when Google identity exists but no NIM assigned', () => {
    expect(
      classifyGoogleAuthMode({ isLink: false, hasNim: false, hasGoogleIdentity: true }),
    ).toBe('ghost')
  })

  it('returns sign-in for a returning NIM student with linked Google', () => {
    expect(
      classifyGoogleAuthMode({ isLink: false, hasNim: true, hasGoogleIdentity: true }),
    ).toBe('sign-in')
  })

  it('returns sign-in for a password-only student without Google', () => {
    expect(
      classifyGoogleAuthMode({ isLink: false, hasNim: true, hasGoogleIdentity: false }),
    ).toBe('sign-in')
  })

  it('returns link when the callback carries the link=1 flag', () => {
    expect(
      classifyGoogleAuthMode({ isLink: true, hasNim: false, hasGoogleIdentity: false }),
    ).toBe('link')
    expect(
      classifyGoogleAuthMode({ isLink: true, hasNim: true, hasGoogleIdentity: true }),
    ).toBe('link')
  })
})
