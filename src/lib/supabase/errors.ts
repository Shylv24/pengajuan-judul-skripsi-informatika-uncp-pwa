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

  if (raw.includes('Failed to send a request to the Edge Function')) {
    return 'Gagal menghubungi Edge Function (sering karena CORS/preflight). Pastikan notification-dispatch sudah di-deploy ulang, lalu coba lagi.'
  }

  if (raw.includes('Manual linking is disabled')) {
    return 'Fitur pengaitan akun (Manual Linking) belum diaktifkan di Supabase Dashboard. Buka Supabase Dashboard -> Authentication -> Settings, lalu aktifkan "Allow manual linking".'
  }

  if (raw.includes('Edge Function returned a non-2xx')) {
    return 'Edge Function menolak permintaan. Pastikan Anda login sebagai admin dan function sudah ter-deploy.'
  }

  if (raw) return raw
  return 'Terjadi kesalahan. Coba lagi.'
}
