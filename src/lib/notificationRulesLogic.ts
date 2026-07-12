/** Pure helpers for notification automation (unit-testable). */

export const ACTIVE_PROPOSAL_STATUSES = [
  'submitted',
  'under_review',
  'approved',
] as const

export type ActiveProposalStatus = (typeof ACTIVE_PROPOSAL_STATUSES)[number]

/** Match Postgres / JS: 0 = Sunday … 6 = Saturday. */
export function isSubmissionDayOpen(
  dayOfWeek: number,
  activeDays: ReadonlySet<number> | readonly number[],
): boolean {
  const set = activeDays instanceof Set ? activeDays : new Set(activeDays)
  return set.has(dayOfWeek)
}

export function studentNeedsSubmitReminder(input: {
  eligibilityVerified: boolean
  hasActiveProposal: boolean
}): boolean {
  return input.eligibilityVerified && !input.hasActiveProposal
}

/** True when local HH:MM is within [sendTime, sendTime + windowMinutes). */
export function isWithinSendWindow(
  localHm: string,
  sendTime: string,
  windowMinutes = 60,
): boolean {
  const toMinutes = (raw: string) => {
    const parts = raw.split(':').map((p) => Number(p))
    const h = parts[0] ?? 0
    const m = parts[1] ?? 0
    if (!Number.isFinite(h) || !Number.isFinite(m)) return 0
    return h * 60 + m
  }
  const now = toMinutes(localHm)
  const start = toMinutes(sendTime)
  const end = start + windowMinutes
  return now >= start && now < end
}

export function daysSince(isoDate: string | null | undefined, now = new Date()): number | null {
  if (!isoDate) return null
  const then = new Date(isoDate)
  if (Number.isNaN(then.getTime())) return null
  const ms = now.getTime() - then.getTime()
  return Math.floor(ms / (24 * 60 * 60 * 1000))
}

export function shouldRemindAfterInterval(
  lastDeliveryIso: string | null | undefined,
  intervalDays: number,
  now = new Date(),
): boolean {
  if (!lastDeliveryIso) return true
  const elapsed = daysSince(lastDeliveryIso, now)
  if (elapsed === null) return true
  return elapsed >= intervalDays
}
