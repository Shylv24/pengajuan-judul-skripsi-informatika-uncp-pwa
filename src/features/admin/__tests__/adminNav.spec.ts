import { describe, expect, it } from 'vitest'
import {
  adjacentAdminTab,
  adminTabIndex,
  getAdminTabItem,
  parseAdminTab,
} from '../adminNav'

describe('adminNav helpers', () => {
  it('parses valid tab query', () => {
    expect(parseAdminTab('students')).toBe('students')
    expect(parseAdminTab('invalid')).toBeNull()
  })

  it('returns adjacent tabs', () => {
    expect(adjacentAdminTab('overview', 1)).toBe('verification')
    expect(adjacentAdminTab('overview', -1)).toBeNull()
    expect(adjacentAdminTab('supervisors', 1)).toBeNull()
  })

  it('resolves tab item by id', () => {
    expect(getAdminTabItem('rules').label).toBe('Kriteria')
    expect(getAdminTabItem('form').label).toBe('Formulir')
    expect(adminTabIndex('schedules')).toBe(2)
    expect(parseAdminTab('form')).toBe('form')
  })
})
