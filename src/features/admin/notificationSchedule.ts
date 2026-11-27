export function isClockTime(value: string): boolean {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)
}

export function parseAnnouncementSchedule(dateText: string, time: string): Date | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dateText.trim())
  if (!match || !isClockTime(time)) return null

  const [, day, month, year] = match
  if (year === '0000') return null
  const date = new Date(`${year}-${month}-${day}T${time}`)
  if (date.getFullYear() !== Number(year) || date.getMonth() + 1 !== Number(month)
    || date.getDate() !== Number(day) || date.getHours() !== Number(time.slice(0, 2))
    || date.getMinutes() !== Number(time.slice(3))) return null
  return date
}
