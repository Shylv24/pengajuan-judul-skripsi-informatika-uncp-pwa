// Mirrors the server-side word_count() SQL function so client feedback
// matches the validation enforced by the database trigger.
export function wordCount(text: string): number {
  const trimmed = text.trim()
  if (trimmed.length === 0) return 0
  return trimmed.split(/\s+/).length
}

export const MIN_PROBLEM_WORDS = 300
export const MIN_SOLUTION_WORDS = 200
