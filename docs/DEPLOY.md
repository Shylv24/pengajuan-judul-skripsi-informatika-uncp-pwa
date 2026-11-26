# Deploy ke Vercel — Portal Skripsi UNCP

Vercel membangun frontend dari branch `main` dan menyajikan isi `dist/`. Database, Auth, Storage, dan Edge Functions berjalan di Supabase. [Aplikasi produksi](https://pengajuskripsiuncp.vercel.app) · [Repositori GitHub](https://github.com/Shylv24/My-Web-Skripsi-PWA)

## 1. Import project di Vercel

Impor `Shylv24/My-Web-Skripsi-PWA` dan pilih `main` sebagai Production Branch. `vercel.json` menetapkan Vite, `bun install`, `bun run build`, output `dist`, dan rewrite SPA ke `/index.html`.

## 2. Environment variables

Isi variabel berikut di **Settings → Environment Variables**. Gunakan Supabase staging untuk Preview yang menjalankan pengujian dengan data uji.

| Variabel | Nilai |
| --- | --- |
| `VITE_SUPABASE_URL` | Project URL Supabase untuk lingkungan tujuan |
| `VITE_SUPABASE_ANON_KEY` | Anon/public key Supabase untuk lingkungan yang sama |
| `VITE_STAFF_LOGIN_PATH` | Opsional. Segmen login staf dengan default `portal-staf` |
| `VITE_VAPID_PUBLIC_KEY` | Opsional. Kunci publik Web Push |

Vite menyertakan variabel `VITE_*` dalam bundel browser. Simpan `SUPABASE_SERVICE_ROLE_KEY` untuk Superadmin CLI di `.env.local` dan kunci VAPID privat di Supabase Edge Function Secrets. Jalankan build baru setelah mengubah variabel Vercel.

## 3. Supabase Database

Contoh menggunakan Supabase CLI 3.2.0. Flag `--remote` memilih proyek yang ditautkan. Periksa nama target dan daftar migrasi dari dry run sebelum menerapkan perubahan. [Perubahan target default CLI v3](https://supabase.com/changelog/supabase-cli-v3)

```bash
bunx supabase@3.2.0 login
bunx supabase@3.2.0 link --project-ref PROJECT_REF
bunx supabase@3.2.0 db push --remote --dry-run
bunx supabase@3.2.0 db push --remote
bunx supabase@3.2.0 migration list --remote
```

Riwayat remote harus mencakup `0001`–`0036`. Pada proyek baru, verifikasi privilege Data API untuk tabel yang dipakai aplikasi. Akses tabel memerlukan grant eksplisit sesuai role, lalu RLS membatasi baris yang dapat dibaca atau diubah. Uji akses menggunakan akun untuk tiap peran di staging. [Akses Data API Supabase](https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically)

Migrasi [`0036_security_hardening.sql`](../supabase/migrations/0036_security_hardening.sql) membuat folder referensi pengajuan di bucket privat `references`. Bucket menerima PDF sampai 10 MiB dan aplikasi meminta tautan bertanda tangan yang berlaku 10 menit. Bucket `guides` menyajikan panduan penulisan publik.

Buat akun Kaprodi dan Admin dengan `bun run superadmin`. Setelah masuk, Admin mengaktifkan periode akademik serta menetapkan jadwal pengajuan melalui tab **Jadwal**.

## 4. Supabase Auth

Dalam **Authentication → URL Configuration**, gunakan domain aplikasi sebagai **Site URL** dan izinkan callback `/auth/callback` untuk origin yang diuji. Alur penautan akun juga memakai callback tersebut dengan parameter `?link=1`.

Untuk Google OAuth, daftarkan `https://PROJECT_REF.supabase.co/auth/v1/callback` sebagai Authorized redirect URI di Google Cloud Console. Aktifkan provider Google di Supabase lalu isi Client ID dan Client Secret. Untuk reset kata sandi, template email **Reset Password** harus menyertakan kode OTP enam digit dari `{{ .Token }}`. [Template email Auth](https://supabase.com/docs/guides/auth/auth-email-templates)

### Edge Functions

Deploy fungsi berikut setelah migrasi. `delete-ghost-user` menangani pembatalan pendaftaran Google. `notification-dispatch` menangani pengumuman dan aturan terjadwal. `push-notify` mengirim Web Push dan `push-diag` menyediakan diagnostik yang dibatasi untuk Admin.

```bash
bunx supabase@3.2.0 functions deploy delete-ghost-user push-notify push-diag
bunx supabase@3.2.0 functions deploy notification-dispatch --no-verify-jwt
```

`notification-dispatch` memeriksa JWT Admin atau header `x-cron-secret` di dalam fungsi. Set `NOTIFICATION_CRON_SECRET` di Supabase Secrets sebelum menjadwalkan permintaan cron. Admin dapat menjalankan pengiriman dari `/admin?tab=notifications`. [Konfigurasi fungsi](https://supabase.com/docs/guides/functions/function-configuration)

```bash
curl -X POST "$SUPABASE_URL/functions/v1/notification-dispatch" \
  -H "Content-Type: application/json" \
  -H "x-cron-secret: $NOTIFICATION_CRON_SECRET" \
  -d '{"mode":"cron"}'
```

Untuk Web Push, gunakan pasangan VAPID proyek. Pada pemasangan baru, buat pasangan dengan `bunx web-push generate-vapid-keys`. Simpan `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, dan `VAPID_SUBJECT` di Supabase Secrets, lalu isi `VITE_VAPID_PUBLIC_KEY` di Vercel dengan kunci publik yang sama. Jika Web Push belum dikonfigurasi, pengguna tetap dapat membaca status dari pusat notifikasi.

## 5. Deploy frontend

Push ke `main` memicu build melalui integrasi Git Vercel. Setelah deployment siap, buka URL produksi dan cocokkan commit di dashboard Vercel dengan commit GitHub.

Untuk deploy manual dari perangkat yang sudah mengakses proyek, gunakan `bunx vercel login`, `bunx vercel link`, dan `bunx vercel --prod`. Setelah menambah domain kustom, perbarui **Site URL** dan **Redirect URLs** Supabase Auth.

## 6. Verifikasi setelah deploy

- [ ] Halaman masuk mahasiswa dan portal staf dapat dibuka. Refresh pada rute dalam aplikasi tetap menampilkan halaman yang sesuai.
- [ ] Login NIM, Google OAuth, dan pemulihan kata sandi dengan OTP dapat diselesaikan di staging.
- [ ] Kelayakan, simpan draf luring, pemulihan konflik, pengiriman, tinjauan Kaprodi, penetapan pembimbing oleh Admin, dan cetak Lampiran bekerja pada data uji.
- [ ] Pemilik pengajuan dan staf dapat membuka PDF referensi melalui URL bertanda tangan.
- [ ] Service worker aktif pada build HTTPS. Instalasi dan Web Push diperiksa pada perangkat fisik Android Chrome serta PWA iOS.

## Troubleshooting

| Gejala | Pemeriksaan |
| --- | --- |
| 404 pada refresh rute | Periksa rewrite SPA di `vercel.json`. |
| Aplikasi menampilkan kesalahan konfigurasi | Cocokkan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` dengan lingkungan Vercel, lalu rebuild. |
| Login Google gagal kembali ke aplikasi | Cocokkan origin dan callback aplikasi pada allowlist Supabase Auth serta callback provider pada Google Cloud Console. |
| PDF referensi gagal dibuka | Pastikan migrasi `0036` terpasang, file ada di bucket `references`, dan akun memiliki akses. Buka kembali file untuk meminta URL baru. |
| Web Push tidak sampai | Periksa izin browser, kecocokan kunci publik dan privat VAPID, serta log fungsi `push-notify`. |
| Build Vercel gagal | Cocokkan install dan build dengan `vercel.json`. Gunakan Bun seperti pada build lokal. |
