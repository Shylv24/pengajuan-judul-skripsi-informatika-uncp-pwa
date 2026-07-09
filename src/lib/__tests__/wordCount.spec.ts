import { describe, expect, it } from 'vitest'
import { wordCount } from '../wordCount'

describe('wordCount', () => {
  it('returns 0 for empty or whitespace', () => {
    expect(wordCount('')).toBe(0)
    expect(wordCount('   \n  ')).toBe(0)
  })

  it('counts words separated by any whitespace', () => {
    expect(wordCount('satu dua tiga')).toBe(3)
    expect(wordCount('  satu   dua\n tiga\t empat ')).toBe(4)
  })

  it('counts a single word', () => {
    expect(wordCount('kata')).toBe(1)
  })
})
