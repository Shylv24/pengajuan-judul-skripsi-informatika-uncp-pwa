export function formatSupabaseError(e: unknown): string {
  const raw =
    e instanceof Error
      ? e.message
      : e && typeof e === 'object' && 'message' in e
        ? String((e as { message: unknown }).message)
        : ''

  if (raw.includes('Could not find the function')) {
    return 'Fungsi database Google Auth belum terpasang. Jalankan scripts/fix-google-auth-rpc.sql di Supabase SQL Editor, lalu refresh halaman.'
  }

  if (raw) return raw
  return 'Terjadi kesalahan. Coba lagi.'
}
