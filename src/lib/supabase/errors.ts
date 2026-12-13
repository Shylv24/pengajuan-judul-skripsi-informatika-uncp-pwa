/**
 * Map raw error messages (Supabase Auth, Postgres, Edge Functions, network)
 * to friendly Bahasa Indonesia copy shown to end users.
 * Order matters — the first matching pattern wins.
 */
const TRANSLATIONS: Array<{ pattern: RegExp; message: string }> = [
  // Auth: login & password
  { pattern: /invalid login credentials/i, message: 'Email atau kata sandi salah. Silakan periksa kembali.' },
  { pattern: /email not confirmed/i, message: 'Email belum dikonfirmasi. Periksa kotak masuk email Anda, lalu klik tautan konfirmasi.' },
  { pattern: /password should be at least \d+ characters/i, message: 'Kata sandi minimal 8 karakter.' },
  { pattern: /new password should be different from the old password/i, message: 'Kata sandi baru harus berbeda dari kata sandi lama.' },
  { pattern: /password.*too short/i, message: 'Kata sandi terlalu pendek. Gunakan minimal 8 karakter.' },
  { pattern: /no user found/i, message: 'Akun tidak ditemukan. Periksa kembali email atau NIM Anda.' },
  { pattern: /user not found/i, message: 'Akun tidak ditemukan. Periksa kembali email atau NIM Anda.' },

  // Auth: registration
  { pattern: /user already registered/i, message: 'Email atau NIM sudah terdaftar. Silakan masuk menggunakan akun yang sudah ada.' },
  { pattern: /signups not allowed/i, message: 'Pendaftaran sedang ditutup. Hubungi admin prodi untuk dibantu.' },
  { pattern: /signup requires a valid password/i, message: 'Kata sandi wajib diisi.' },
  { pattern: /database error saving new user/i, message: 'Terjadi kesalahan saat menyimpan akun. Silakan coba lagi.' },

  // Auth: email validation
  { pattern: /unable to validate email address/i, message: 'Format email tidak valid. Periksa kembali alamat email Anda.' },
  { pattern: /invalid email/i, message: 'Format email tidak valid. Periksa kembali alamat email Anda.' },

  // Auth: rate limits
  { pattern: /rate limit exceeded/i, message: 'Terlalu banyak permintaan. Tunggu beberapa saat, lalu coba lagi.' },
  { pattern: /you can only request this (?:once )?every \d+ seconds/i, message: 'Permintaan terlalu cepat. Tunggu beberapa saat, lalu coba lagi.' },
  { pattern: /too many requests/i, message: 'Terlalu banyak permintaan. Tunggu beberapa saat, lalu coba lagi.' },

  // Auth: OTP / recovery tokens
  { pattern: /token has expired or is invalid/i, message: 'Kode OTP tidak valid atau sudah kedaluwarsa. Silakan kirim ulang.' },
  { pattern: /otp (?:is|has) (?:expired|invalid)/i, message: 'Kode OTP tidak valid atau sudah kedaluwarsa. Silakan kirim ulang.' },
  { pattern: /sending otp to the user['’]s email failed/i, message: 'Gagal mengirim kode OTP ke email Anda. Periksa alamat email, lalu coba lagi.' },
  { pattern: /failed to send (?:email|otp)/i, message: 'Gagal mengirim email. Silakan coba lagi beberapa saat.' },
  { pattern: /forgot password email rate limit/i, message: 'Terlalu banyak permintaan reset kata sandi. Tunggu beberapa saat, lalu coba lagi.' },

  // Auth: sessions
  { pattern: /auth session missing|session expired|jwt expired/i, message: 'Sesi Anda berakhir. Silakan masuk kembali.' },
  { pattern: /refresh_token_not_found|invalid refresh token/i, message: 'Sesi Anda berakhir. Silakan masuk kembali.' },

  // Auth: OAuth / linking
  { pattern: /provider is not enabled/i, message: 'Login Google belum diaktifkan. Gunakan NIM dan kata sandi.' },
  { pattern: /another identity already exists/i, message: 'Akun Google ini sudah terhubung dengan akun lain.' },
  { pattern: /already linked to another identity/i, message: 'Akun Anda sudah terhubung dengan akun Google lain.' },
  { pattern: /identity is already linked/i, message: 'Akun Google sudah terhubung dengan akun ini.' },

  // Postgres: permission & RLS
  { pattern: /row-level security policy/i, message: 'Anda tidak memiliki izin untuk mengubah data ini.' },
  { pattern: /permission denied/i, message: 'Anda tidak memiliki izin untuk melakukan tindakan ini.' },
  { pattern: /violates (?:foreign key|not-null) constraint/i, message: 'Data tidak dapat diubah karena masih dipakai oleh data lain.' },
  { pattern: /duplicate key value violates unique constraint/i, message: 'Data tersebut sudah ada. Gunakan nilai yang berbeda.' },
  { pattern: /(?:relation|table) .* does not exist/i, message: 'Data tabel belum tersedia di database. Hubungi admin untuk mengecek migrasi.' },
  { pattern: /column .* does not exist/i, message: 'Struktur data belum sinkron. Hubungi admin untuk mengecek migrasi.' },
  { pattern: /connection limit exceeded/i, message: 'Server sedang sibuk. Silakan coba lagi beberapa saat.' },
  { pattern: /database is not accepting/i, message: 'Database sedang dalam pemeliharaan. Silakan coba lagi nanti.' },

  // Storage
  { pattern: /resource was not found|object not found|bucket not found/i, message: 'Berkas tidak ditemukan. Mungkin sudah dihapus.' },
  { pattern: /storage (?:permission|access) denied/i, message: 'Anda tidak memiliki izin untuk mengakses berkas ini.' },
  { pattern: /file too large/i, message: 'Ukuran berkas terlalu besar. Gunakan berkas yang lebih kecil.' },

  // Network
  { pattern: /failed to fetch|network request failed|networkerror/i, message: 'Gagal terhubung ke server. Periksa koneksi internet Anda, lalu coba lagi.' },
  { pattern: /load failed/i, message: 'Gagal memuat data. Periksa koneksi internet Anda, lalu coba lagi.' },
  { pattern: /timeout/i, message: 'Waktu permintaan habis. Periksa koneksi internet Anda, lalu coba lagi.' },

  // Generic RPC/edge messages
  { pattern: /invalid input syntax/i, message: 'Data yang dikirim tidak sesuai format. Silakan periksa kembali input Anda.' },
  { pattern: /new row violates/i, message: 'Data tidak dapat disimpan karena melanggar aturan yang berlaku.' },
  { pattern: /function .* does not exist/i, message: 'Fitur belum tersedia di server. Hubungi admin untuk memperbarui database.' },
]

function translateMessage(raw: string): string | null {
  for (const { pattern, message } of TRANSLATIONS) {
    if (pattern.test(raw)) return message
  }
  return null
}

export function formatSupabaseError(e: unknown): string {
  const raw =
    e instanceof Error
      ? e.message
      : e && typeof e === 'object' && 'message' in e
        ? String((e as { message: unknown }).message)
        : ''

  if (raw.includes('Could not find the function')) {
    return 'Fitur database belum tersedia di server. Hubungi admin prodi untuk memperbarui migrasi database.'
  }

  if (raw.includes('Failed to send a request to the Edge Function')) {
    return 'Gagal menghubungi layanan server. Periksa koneksi internet Anda, lalu coba lagi.'
  }

  if (raw.includes('Manual linking is disabled')) {
    return 'Fitur pengaitan akun Google belum diaktifkan oleh administrator sistem.'
  }

  if (raw.includes('Edge Function returned a non-2xx')) {
    return 'Permintaan ditolak oleh server. Pastikan sesi Anda masih aktif lalu coba lagi.'
  }

  if (raw) {
    const translated = translateMessage(raw)
    if (translated) return translated
    // Avoid exposing raw SQL / internal stack messages directly to end users.
    if (/postgres|pgrst|syntax error|stack|typescript|internal server error/i.test(raw)) {
      return 'Terjadi kesalahan pada server. Silakan coba lagi beberapa saat.'
    }
    return raw
  }
  return 'Terjadi kesalahan. Coba lagi.'
}
