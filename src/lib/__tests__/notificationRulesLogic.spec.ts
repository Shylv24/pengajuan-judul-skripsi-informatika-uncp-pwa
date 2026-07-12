import { describe, expect, it } from 'vitest'
import {
  isSubmissionDayOpen,
  isWithinSendWindow,
  shouldRemindAfterInterval,
  studentNeedsSubmitReminder,
} from '@/lib/notificationRulesLogic'

describe('notificationRulesLogic', () => {
  it('detects open submission days', () => {
    expect(isSubmissionDayOpen(1, [1, 3, 5])).toBe(true)
    expect(isSubmissionDayOpen(2, [1, 3, 5])).toBe(false)
    expect(isSubmissionDayOpen(0, new Set([0, 6]))).toBe(true)
  })

  it('flags verified students without active proposal', () => {
    expect(
      studentNeedsSubmitReminder({ eligibilityVerified: true, hasActiveProposal: false }),
    ).toBe(true)
    expect(
      studentNeedsSubmitReminder({ eligibilityVerified: true, hasActiveProposal: true }),
    ).toBe(false)
    expect(
      studentNeedsSubmitReminder({ eligibilityVerified: false, hasActiveProposal: false }),
    ).toBe(false)
  })

  it('checks send time window', () => {
    expect(isWithinSendWindow('08:15', '08:00', 60)).toBe(true)
    expect(isWithinSendWindow('09:00', '08:00', 60)).toBe(false)
    expect(isWithinSendWindow('07:59', '08:00', 60)).toBe(false)
  })

  it('respects reminder interval', () => {
    const now = new Date('2026-07-12T00:00:00Z')
    expect(shouldRemindAfterInterval(null, 3, now)).toBe(true)
    expect(shouldRemindAfterInterval('2026-07-10T00:00:00Z', 3, now)).toBe(false)
    expect(shouldRemindAfterInterval('2026-07-09T00:00:00Z', 3, now)).toBe(true)
  })
})
