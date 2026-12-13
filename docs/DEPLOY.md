# Deploy ke Vercel — Portal Skripsi UNCP

Vercel membangun frontend dari branch `main` dan menyajikan isi `dist/`. Database, Auth, Storage, dan Edge Functions berjalan di Supabase. [Aplikasi produksi](https://pengajuskripsiuncp.vercel.app) · [Repositori GitHub](https://github.com/Shylv24/My-Web-Skripsi-PWA)

## 1. Import project di Vercel

Impor `Shylv24/My-Web-Skripsi-PWA` dan pilih `main` sebagai Production Branch. `vercel.json` menetapkan Vite, `bun install`, `bun run build`, output `dist`, header keamanan OWASP (`Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`), `Cache-Control: no-cache` untuk `/push-sw.js`, dan rewrite SPA ke `/index.html`.

## 2. Environment variables

Isi variabel berikut di **Settings → Environment Variables**. Gunakan Supabase staging untuk Preview yang menjalankan pengujian dengan data uji.

| Variabel | Nilai |
| --- | --- |
| `VITE_SUPABASE_URL` | Project URL Supabase untuk lingkungan tujuan |
| `VITE_SUPABASE_ANON_KEY` | Anon/public key Supabase untuk lingkungan yang sama |
| `VITE_STAFF_LOGIN_PATH` | Opsional. Segmen login staf dengan default `portal-staf` |
| `VITE_VAPID_PUBLIC_KEY` | Opsional. Kunci publik Web Push |

Vite menyertakan variabel `VITE_*` dalam bundel browser. Simpan `SUPABASE_SERVICE_ROLE_KEY` untuk Superadmin CLI di `.env.local` dan kunci VAPID privat di Supabase Edge Function Secrets. Jalankan build baru setelah mengubah variabel Vercel.

### Supabase staging

`skripsi-proposal-staging` memakai paket Free di Singapura dengan project ref `evwppajopjpdwiwcfvay`. Migrasi `0001`–`0038` dan kelima Edge Function telah diterapkan. [Dashboard Supabase staging](https://supabase.com/dashboard/project/evwppajopjpdwiwcfvay)

Isi `.env.staging.local` dengan `VITE_SUPABASE_URL=https://evwppajopjpdwiwcfvay.supabase.co` dan `VITE_SUPABASE_ANON_KEY` dari **Settings → API Keys** proyek staging. Git mengabaikan file ini. Gunakan mode staging agar Vite memuat nilai tersebut di atas nilai dari `.env.local`.

```bash
bun --no-env-file run dev --mode staging
```

Untuk menguji instalasi dan service worker, jalankan build dan preview dalam mode yang sama.

```bash
bun --no-env-file run build --mode staging
bun --no-env-file run preview --mode staging
```

Gunakan pasangan URL dan kunci publik staging yang sama di lingkungan **Preview** Vercel. Cocokkan project ref pada setiap operasi CLI. Supabase menyebut cabang utama staging sebagai `production` pada sebagian keluaran CLI.

## 3. Supabase Database

Contoh menggunakan Supabase CLI 3.2.0. Isi `PROJECT_REF` sesuai lingkungan tujuan. Flag `--remote=PROJECT_REF` memilih proyek tersebut tanpa perlu mengganti tautan CLI lokal. Periksa nama target dan daftar migrasi dari dry run sebelum menerapkan perubahan. [Perubahan target default CLI v3](https://supabase.com/changelog/supabase-cli-v3)

```bash
bunx supabase@3.2.0 login
bunx supabase@3.2.0 db push --remote=PROJECT_REF --dry-run
bunx supabase@3.2.0 db push --remote=PROJECT_REF
bunx supabase@3.2.0 migration list --remote=PROJECT_REF
```

Migrasi `0021` dan `0034` mengandalkan fungsi lama `public.rls_auto_enable()`. Migrasi `0034` juga mengandalkan tabel `public.app_settings`. Pada proyek baru, periksa keberadaan keduanya sebelum push. SQL berikut menyiapkan kedua objek pada database baru tempat keduanya belum ada.

<details>
<summary>SQL untuk database Supabase baru</summary>

```sql
begin;
create table public.app_settings (
  setting_key text primary key,
  setting_value text not null,
  updated_at timestamptz default now()
);
alter table public.app_settings enable row level security;
create policy "app_settings: read all authenticated" on public.app_settings
  for select to authenticated using ((select auth.uid()) is not null);

create function public.rls_auto_enable()
returns event_trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  command record;
begin
  for command in
    select object_identity
    from pg_event_trigger_ddl_commands()
    where command_tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      and object_type in ('table', 'partitioned table')
      and schema_name = 'public'
  loop
    execute format('alter table if exists %s enable row level security', command.object_identity);
  end loop;
end;
$$;
revoke all on function public.rls_auto_enable() from public, anon, authenticated, service_role;
commit;
```

</details>

Riwayat migrasi terbaru di repositori mencakup `0001`–`0041`. Pada proyek baru, verifikasi privilege Data API untuk tabel yang dipakai aplikasi. Akses tabel memerlukan grant eksplisit sesuai role, lalu RLS membatasi baris yang dapat dibaca atau diubah. Uji akses menggunakan akun untuk tiap peran di staging. [Akses Data API Supabase](https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically)

Ringkasan migrasi terbaru:
- `0037`–`0038`: pemeriksaan arsip judul (`get_proposal_title_similarity`), penyimpanan URL PDF terverifikasi, dan bucket privat `references` (tautan bertanda tangan 10 menit).
- `0039`–`0040`: pilihan angkatan berbasis kalender & `min_semester` tersimpan, serta onboarding akademik terpadu (`complete_student_academic_profile`) untuk pendaftaran NIM dan Google.
- `0041`: pengerasan audit DB & RLS — guard kolom/status proposal, indeks unik non-rejected per periode, penguncian baris `FOR UPDATE` pada `decide_proposal` & `assign_proposal_supervisors`, RPC atomik `review_eligibility_verification` & `upsert_my_push_subscription`, pengaman `import_payments` & sinkronisasi rollover periode, pencabutan privilege `anon`/`PUBLIC`, batas 10 MB PDF pada bucket `guides`, dan pembersihan indeks.

Buat akun Kaprodi dan Admin dengan `bun run superadmin`. Setelah masuk, Admin mengaktifkan periode akademik serta menetapkan jadwal pengajuan melalui tab **Jadwal**.

## 4. Supabase Auth

Dalam **Authentication → URL Configuration**, gunakan domain aplikasi sebagai **Site URL** dan izinkan callback `/auth/callback` untuk origin yang diuji. Alur penautan akun juga memakai callback tersebut dengan parameter `?link=1`.

Untuk Google OAuth, daftarkan `https://PROJECT_REF.supabase.co/auth/v1/callback` sebagai Authorized redirect URI di Google Cloud Console. Aktifkan provider Google di Supabase lalu isi Client ID dan Client Secret. Untuk reset kata sandi, template email **Reset Password** harus menyertakan kode OTP enam digit dari `{{ .Token }}`. [Template email Auth](https://supabase.com/docs/guides/auth/auth-email-templates)

### Edge Functions

Deploy fungsi berikut setelah migrasi (`_shared/cors.ts` dibagikan untuk CORS ketat, sanitasi error 500, dan perbandingan constant-time cron secret). `delete-ghost-user` menangani pembatalan pendaftaran Google (dan menolak akun dengan permintaan verifikasi aktif). `notification-dispatch` menangani pengumuman dan aturan terjadwal dengan klaim atomik. `push-notify` mengirim Web Push terpaginasi dan `push-diag` menyediakan diagnostik khusus Admin.

```bash
bunx supabase@3.2.0 db push --remote=PROJECT_REF --dry-run
bunx supabase@3.2.0 db push --remote=PROJECT_REF
bunx supabase@3.2.0 functions deploy delete-ghost-user push-notify push-diag --remote=PROJECT_REF --use-api
bunx supabase@3.2.0 functions deploy notification-dispatch --remote=PROJECT_REF --use-api --no-verify-jwt
bunx supabase@3.2.0 functions deploy verify-reference-pdf --remote=PROJECT_REF --use-api
```

Untuk fitur referensi, terapkan migrasi, deploy `verify-reference-pdf`, lalu deploy PWA ke Preview yang terhubung ke proyek staging yang sama. Fungsi memakai JWT mahasiswa dan kredensial bawaan Supabase di server.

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
- [ ] Coba kedua cara menambahkan referensi, buka PDF publik, dan kirim ulang setelah hasil pemeriksaan kedaluwarsa. Pemilik pengajuan dan staf dapat membuka PDF lama melalui URL bertanda tangan.
- [ ] Buka hasil kemiripan dari detail Kaprodi dan dialog Penugasan Pembimbing Admin dengan judul arsip dari periode lain. Verifikasi akses memakai akun uji masing-masing peran.
- [ ] Service worker aktif pada build HTTPS. Instalasi dan Web Push diperiksa pada perangkat fisik Android Chrome serta PWA iOS.

## Troubleshooting

| Gejala | Pemeriksaan |
| --- | --- |
| 404 pada refresh rute | Periksa rewrite SPA di `vercel.json`. |
| Aplikasi menampilkan kesalahan konfigurasi | Cocokkan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` dengan lingkungan Vercel, lalu rebuild. |
| Login Google gagal kembali ke aplikasi | Cocokkan origin dan callback aplikasi pada allowlist Supabase Auth serta callback provider pada Google Cloud Console. |
| Tautan PDF gagal diverifikasi | Periksa akses anonim melalui HTTPS dan pastikan server tujuan merespons dengan `application/pdf`. Periksa log fungsi `verify-reference-pdf` jika layanan gagal merespons. |
| PDF lama gagal dibuka | Periksa objek di bucket `references` dan akses akun. Buka kembali PDF lama untuk meminta URL bertanda tangan baru. |
| Web Push tidak sampai | Periksa izin browser, kecocokan kunci publik dan privat VAPID, serta log fungsi `push-notify`. |
| Build Vercel gagal | Cocokkan install dan build dengan `vercel.json`. Gunakan Bun seperti pada build lokal. |
