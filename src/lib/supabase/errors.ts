export function formatSupabaseError(e: unknown): string {
  if (e instanceof Error && e.message) return e.message
  if (e && typeof e === 'object' && 'message' in e) {
    const msg = (e as { message: unknown }).message
    if (typeof msg === 'string' && msg.length > 0) return msg
  }
  return 'Terjadi kesalahan. Coba lagi.'
}
