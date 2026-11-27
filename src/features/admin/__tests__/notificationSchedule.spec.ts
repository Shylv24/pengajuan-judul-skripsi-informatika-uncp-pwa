import { describe, expect, it } from 'vitest'
import { isClockTime, parseAnnouncementSchedule } from '../notificationSchedule'

describe('notification schedule fields', () => {
  it('reads a calendar date and a 24-hour time in the device timezone', () => {
    expect(parseAnnouncementSchedule('29/02/2028', '23:45')).toEqual(new Date(2028, 1, 29, 23, 45))
  })

  it.each(['31/04/2028', '29/02/2027', '00/02/2028', '02/13/2028', '2028-01-02', ''])(
    'rejects %j instead of scheduling a different day', (value) => {
      expect(parseAnnouncementSchedule(value, '08:00')).toBeNull()
    },
  )

  it.each(['24:00', '10:60', '8:00', '08:00:00', ''])('rejects %j as a clock time', (value) => {
    expect(isClockTime(value)).toBe(false)
    expect(parseAnnouncementSchedule('01/06/2028', value)).toBeNull()
  })

  it('accepts midnight for automatic rules', () => {
    expect(isClockTime('00:00')).toBe(true)
  })
})
