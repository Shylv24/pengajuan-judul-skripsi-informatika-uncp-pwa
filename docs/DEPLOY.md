# Deploy ke Vercel — `pengajuskripsiuncp`

Frontend PWA ini di-host di **Vercel**; backend tetap di **Supabase**.

| Item | Nilai |
|------|--------|
| **Project name (Vercel)** | `pengajuskripsiuncp` |
| **URL produksi** | https://pengajuskripsiuncp.vercel.app |
| **Repo GitHub** | https://github.com/Shylv24/My-Web-Skripsi-PWA |
| **Build output** | `dist/` |

## 1. Import project di Vercel

1. Buka [vercel.com/new](https://vercel.com/new) → **Import Git Repository**.
2. Pilih `Shylv24/My-Web-Skripsi-PWA`.
3. **Project Name:** `pengajuskripsiuncp` (menentukan subdomain `.vercel.app`).
4. Framework Preset: **Vite** (otomatis dari `vercel.json`).
5. Jangan ubah Build / Output — sudah di `vercel.json`:
   - Install: `bun install`
   - Build: `bun run build`
   - Output: `dist`

## 2. Environment variables

Di **Project → Settings → Environment Variables**, tambahkan untuk **Production** (dan Preview jika perlu):

| Name | Value |
|------|--------|
| `VITE_SUPABASE_URL` | URL project Supabase (`https://xxxx.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | Anon/public key Supabase |
| `VITE_STAFF_LOGIN_PATH` | `portal-staf` (opsional) |
| `VITE_VAPID_PUBLIC_KEY` | VAPID public key untuk Web Push (opsional — kosong = notifikasi in-app saja) |

> Variabel harus diawali `VITE_` agar ter-bundle saat build. Setelah mengubah env, **Redeploy** project.

### Web Push (opsional, Phase 5)

1. Generate pasangan VAPID: `npx web-push generate-vapid-keys`.
2. **Public key** → env `VITE_VAPID_PUBLIC_KEY` di Vercel (rebuild).
3. **Private key** → secret Edge Function Supabase:

```bash
supabase secrets set VAPID_PUBLIC_KEY=… VAPID_PRIVATE_KEY=… VAPID_SUBJECT=mailto:admin@uncp.ac.id
supabase functions deploy push-notify
supabase functions deploy notification-dispatch
```

Tanpa VAPID, toggle **Notifikasi Push** disembunyikan dan status pengajuan tetap tampil di Notifikasi in-app.

### Pengumuman & notifikasi otomatis

1. Migrasi `0009_announcements.sql` sudah termasuk dalam `supabase db push` — pastikan dijalankan.
2. Deploy `notification-dispatch` (lihat di atas).
3. Set secret cron (opsional tapi disarankan untuk jadwal server):

```bash
supabase secrets set NOTIFICATION_CRON_SECRET=…  # string acak panjang
```

4. Jadwalkan pemanggilan berkala (tiap 15–60 menit), misalnya lewat [Supabase Cron](https://supabase.com/docs/guides/functions/schedule-functions) atau cron eksternal:

```bash
curl -X POST "$SUPABASE_URL/functions/v1/notification-dispatch" \
  -H "Content-Type: application/json" \
  -H "x-cron-secret: $NOTIFICATION_CRON_SECRET" \
  -d '{"mode":"cron"}'
```

Admin juga bisa **Kirim sekarang** / **Jalankan sekarang** dari `/admin?tab=notifications` tanpa menunggu cron. Pengumuman terjadwal diproses saat cron (atau tombol jalankan) berjalan.

### Performa dashboard staf & fitur lanjutan (migration `0001`–`0035`)

Jalankan `bunx supabase db push` (atau SQL Editor) agar:

- Indeks pada `proposals` / `profiles` / `push_subscriptions` aktif (`0010`)
- RPC `supervisor_load_stats()` + indeks FK pembimbing (`0011`) — beban bimbingan di tab Admin Dosen
- Kolom `supervisors.nuptk` + `bidang` wajib (`0012`)
- Tabel `academic_periods` + kolom `academic_period_id` pada `proposals` dan `submission_schedules` (`0013`)
- Perbaikan `set_current_academic_period()` — tombol **Aktifkan** semester (`0014`)
- Hapus overload `admin_dashboard_stats()` tanpa argumen; gunakan `admin_dashboard_stats(uuid default null)` saja (`0015`)
- Bypass `guard_role_change` untuk `service_role` — CLI Superadmin bisa mengubah role (`0016`–`0017`)
- Seed pengaturan portal staf + policy baca publik (`0018`) — mode maintenance & custom path portal staf
- FK pembimbing `ON DELETE SET NULL` saat dosen dihapus (`0019`)
- Perbaikan trigger `handle_new_user` (NIM/phone dari metadata) + backfill profil (`0020`)
- Pencarian mahasiswa: pg_trgm GIN index + RPC `search_students` satu roundtrip (`0021`)
- Keamanan: fix eskalasi role signup publik (staf hanya via service_role), revoke anon RPC internal, search_path hardening (`0021`)
- Guard kolom staf (kaprodi hanya kolom keputusan) + RPC `decide_proposal` atomik (`0022`)
- RPC `assign_proposal_supervisors` atomik (admin-only; update + audit log satu transaksi) (`0023`)
- Import pembayaran CSV: tabel `payment_imports` + `payment_records`, RPC `import_payments`, rule `use_payment_import` (`0024`) — tab **Pembayaran** admin
- Panduan penulisan: tabel `writing_guides` + **bucket Storage publik `guides`** + RLS `storage.objects` (`0025`) — dibuat otomatis oleh migrasi; jika role DB tidak bisa insert ke `storage.buckets`, jalankan blok bucket-nya manual di SQL Editor (catatan ada di dalam file migrasi) — tab **Panduan** admin
- Penyederhanaan rule boolean via `is_active` saja + normalisasi `rule_value` (`0026`) — tab **Kriteria** admin

### Semester berjalan ganjil/genap

Setelah migrasi `0013`–`0014`:

- Admin set semester berjalan dari tab **Jadwal** (`set_current_academic_period`)
- Pipeline pengajuan: satu mahasiswa satu pengajuan aktif **per periode akademik** (bukan per tahun)
- Jadwal hari pengajuan (`submission_schedules`) di-scope per `academic_period_id`

Tanpa migrasi ini, UI tetap jalan lewat fallback client-side, tetapi lebih lambat pada data besar dan beberapa fitur (aktifkan semester, statistik scoped) bisa gagal.

## 3. Supabase Auth (wajib)

Di [Supabase Dashboard](https://supabase.com/dashboard) → project Anda → **Authentication → URL Configuration**:

| Field | Nilai |
|-------|--------|
| **Site URL** | `https://pengajuskripsiuncp.vercel.app` |
| **Redirect URLs** | `https://pengajuskripsiuncp.vercel.app/**` |

Redirect OAuth Google memakai origin dinamis (`/auth/callback`), jadi domain produksi harus terdaftar.

**Preview deployments** (opsional): tambahkan juga `https://*.vercel.app/**` jika ingin uji OAuth di branch preview.

## 4. Deploy

- **Otomatis:** setiap push ke `main` di GitHub → Vercel build & deploy.
- **Manual (CLI):** setelah `vercel login`:

```bash
bunx vercel link          # pilih team, project name: pengajuskripsiuncp
bunx vercel --prod
```

## 5. Domain kustom (opsional)

Jika Anda punya domain sendiri (mis. `pengajuskripsiuncp.ac.id`):

1. Vercel → Project `pengajuskripsiuncp` → **Settings → Domains**.
2. Tambahkan domain → ikuti instruksi DNS (CNAME ke `cname.vercel-dns.com`).
3. Update **Site URL** dan **Redirect URLs** di Supabase ke domain baru.

Subdomain Vercel `pengajuskripsiuncp.vercel.app` tidak perlu DNS tambahan.

## 6. Verifikasi setelah deploy

- [ ] `https://pengajuskripsiuncp.vercel.app/login` — halaman masuk mahasiswa
- [ ] `https://pengajuskripsiuncp.vercel.app/portal-staf` — login staf
- [ ] Refresh deep link: `/mahasiswa/pengajuan` (tidak 404)
- [ ] Login NIM + Google OAuth (callback ke `/auth/callback`)
- [ ] PWA: banner install / Add to Home Screen (HTTPS sudah dari Vercel)
- [ ] Service Worker: DevTools → Application → Service Workers aktif

## 7. Yang tidak di-deploy Vercel

| Tetap di Supabase / lokal | Alasan |
|---------------------------|--------|
| `supabase/migrations/` | Jalankan via `supabase db push` atau SQL Editor |
| `supabase/functions/` | Edge Functions di Supabase |
| `scripts/*.ts` | Dev / smoke test saja |
| `.env.local` | Rahasia — hanya di Vercel Environment Variables |

## 8. Operasional Superadmin CLI

`bun run superadmin` (butuh `SUPABASE_SERVICE_ROLE_KEY` di `.env.local`; kunci ini tidak boleh pernah masuk ke klien):

- `[5]` kelola/hapus akun staf · `[6]` portal staf & path login · `[7]` diagnosa/self-heal Auth ↔ Profiles.
- `[8]` **Integritas Akun** — diagnosa akun ghost, gmail tidak sinkron, NIM ganda; perbaiki/resolve (ADR-10). Ini jalur remediasi utama saat popup "Akun belum terdaftar" meninggalkan ghost atau `profiles.google_email` tidak cocok dengan identitas Google.
- `[9]` **RESET TOTAL** — menghapus semua proposal + mahasiswa + staf. CLI menampilkan preview dampak dan mewajibkan frasa konfirmasi (mis. `HAPUS PROPOSAL`); hanya untuk reset pabrik, bukan operasi rutin.

## Troubleshooting

| Gejala | Solusi |
|--------|--------|
| 404 saat refresh route | Pastikan `vercel.json` `rewrites` ke `/index.html` ada di repo |
| Blank / env error | Cek `VITE_*` di Vercel; redeploy setelah menambah env |
| Stuck di splash animasi | Build tanpa `VITE_SUPABASE_ANON_KEY` → JS crash `supabaseKey is required`. Pastikan nama env **persis** `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY`, centang **Production**, lalu **Redeploy** (bukan hanya Retry tanpa rebuild) |
| Notifikasi push: `push service error` | Kunci VAPID salah/terpotong/tidak cocok. Jalankan `bun run setup:push`, paste **public key** ke Vercel `VITE_VAPID_PUBLIC_KEY` (tanpa tanda kutip), **private key** ke `supabase secrets set`, pastikan keduanya **pasangan yang sama**, lalu Redeploy + `bunx supabase functions deploy push-notify`. Brave: aktifkan Google push di `brave://settings/privacy`. |
| Google login gagal | Tambahkan URL produksi di Supabase Redirect URLs |
| Build gagal di Vercel | Pastikan Bun terdeteksi; atau ganti install ke `npm install` + build `npm run build` |
