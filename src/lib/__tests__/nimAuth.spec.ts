import { describe, expect, it } from 'vitest'
import {
  isValidNim,
  isValidPhone,
  isSyntheticStudentEmail,
  nimToAuthEmail,
  normalizeNim,
  normalizePhone,
  resolveAuthEmail,
} from '@/lib/nimAuth'

describe('nimAuth', () => {
  it('normalizes NIM to uppercase trimmed', () => {
    expect(normalizeNim(' 2204411184 ')).toBe('2204411184')
  })

  it('maps NIM to synthetic auth email', () => {
    expect(nimToAuthEmail('2204411184')).toBe('2204411184@student.uncp.ac.id')
  })

  it('resolves legacy email login unchanged', () => {
    expect(resolveAuthEmail('agent.admin@student.uncp.ac.id')).toBe(
      'agent.admin@student.uncp.ac.id',
    )
  })

  it('resolves NIM identifier to synthetic email', () => {
    expect(resolveAuthEmail('2204411184')).toBe('2204411184@student.uncp.ac.id')
  })

  it('validates NIM length', () => {
    expect(isValidNim('12345')).toBe(false)
    expect(isValidNim('2204411184')).toBe(true)
  })

  it('normalizes Indonesian phone numbers', () => {
    expect(normalizePhone('081234567890')).toBe('081234567890')
    expect(normalizePhone('+6281234567890')).toBe('081234567890')
    expect(isValidPhone('081234567890')).toBe(true)
  })

  it('detects synthetic student email', () => {
    expect(isSyntheticStudentEmail('2204411184@student.uncp.ac.id')).toBe(true)
    expect(isSyntheticStudentEmail('user@gmail.com')).toBe(false)
  })
})
