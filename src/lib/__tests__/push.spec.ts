import { describe, expect, it } from 'vitest'
import { urlBase64ToUint8Array } from '../vapid'

describe('urlBase64ToUint8Array', () => {
  it('decodes a base64url VAPID key to bytes', () => {
    // "hello" in base64url is "aGVsbG8"
    const bytes = urlBase64ToUint8Array('aGVsbG8')
    expect(Array.from(bytes)).toEqual([104, 101, 108, 108, 111])
  })

  it('handles base64url -_ substitutions and missing padding', () => {
    // 0xFB 0xEF 0xBE -> standard base64 "++++" style bytes; base64url "----"
    const standard = urlBase64ToUint8Array('++/+')
    const urlSafe = urlBase64ToUint8Array('--_-')
    expect(Array.from(urlSafe)).toEqual(Array.from(standard))
  })

  it('decodes a realistic VAPID public key to 65 bytes', () => {
    const key =
      'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U'
    const bytes = urlBase64ToUint8Array(key)
    expect(bytes.length).toBe(65)
    expect(bytes[0]).toBe(0x04) // uncompressed EC point
  })
})
