import { describe, expect, it } from 'vitest'
import { decodeVapidPublicKey, normalizeVapidPublicKey } from '../vapid'

const VALID_PUBLIC =
  'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U'

describe('normalizeVapidPublicKey', () => {
  it('strips surrounding quotes', () => {
    expect(normalizeVapidPublicKey(`"${VALID_PUBLIC}"`)).toBe(VALID_PUBLIC)
  })
})

describe('decodeVapidPublicKey', () => {
  it('accepts a valid 65-byte P-256 public key', () => {
    const bytes = decodeVapidPublicKey(VALID_PUBLIC)
    expect(bytes.length).toBe(65)
    expect(bytes[0]).toBe(0x04)
  })

  it('rejects a truncated key', () => {
    expect(() => decodeVapidPublicKey(VALID_PUBLIC.slice(0, -1))).toThrow(/65/)
  })
})
