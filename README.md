# Sistem Pengajuan Judul Skripsi — Universitas Cokroaminoto Palopo

Progressive Web App (PWA) untuk pengajuan judul skripsi mahasiswa Program Studi Informatika Universitas Cokroaminoto Palopo. Menggantikan alur cetak-isi-serahkan manual dengan formulir digital yang cepat, hemat kuota, dan mendukung offline-first.

> **Dokumentasi** (semua di folder `docs/`): Cetak biru teknis: [`docs/dokumentasi.md`](docs/dokumentasi.md) · Blueprint & keputusan arsitektur: [`docs/PLANNING.md`](docs/PLANNING.md) · Sistem desain UI: [`docs/DESIGN.md`](docs/DESIGN.md) · Panduan deploy: [`docs/DEPLOY.md`](docs/DEPLOY.md) · Log audit: [`docs/REVIEW.md`](docs/REVIEW.md) · Diagram: [`docs/diagrams/`](docs/diagrams/) · Aturan agen AI: [`AGENTS.md`](AGENTS.md)

## Fitur utama

| Area | Kemampuan |
|------|-----------|
| **Mahasiswa** | Dashboard kelayakan, formulir pengajuan (Lampiran 1), daftar pengajuan, draft offline, login NIM / Google, unduh panduan penulisan (setelah judul disetujui) |
| **Kaprodi** | Antrian review, approve / revisi / tolak judul |
| **Admin** | Jadwal & semester berjalan, kelayakan (Kriteria), verifikasi, mahasiswa (cari/urut), dosen + penugasan pembimbing & beban, statistik, form fields, notifikasi, import pembayaran CSV (auto-sync registrasi), unggah panduan PDF |
| **Bersama** | Notifikasi in-app + Web Push, profil & ganti kata sandi, PWA install prompt, sinkronisasi offline |

## Tech stack

- **Runtime & package manager:** Bun
- **Build:** Vite 6
- **Frontend:** Vue 3 (`<script setup lang="ts">`) + TypeScript + Vue Router + Pinia
- **CSS:** Tailwind CSS 4 (`@tailwindcss/forms`, `@tailwindcss/typography`)
- **UI:** `@headlessui/vue`, `lucide-vue-next`
- **Backend:** Supabase (PostgreSQL + Auth + Storage + Edge Functions)
- **Offline:** `vite-plugin-pwa` (Workbox) + Dexie (IndexedDB)
- **Validasi:** VeeValidate + Zod

---

## Prasyarat

| Kebutuhan | Versi | Catatan |
|-----------|-------|---------|
| [Git](https://git-scm.com) | ≥ 2.x | Untuk clone & push |
| [Bun](https://bun.sh) | ≥ 1.1 | Runtime & package manager |
| Akun [Supabase](https://supabase.com) | gratis | Project database + auth + storage |
| Akun [Vercel](https://vercel.com) | gratis | Hosting produksi (langkah 10) |
| (Opsional) Google Cloud / Google OAuth | — | Login mahasiswa via Google |

---

## Setup langkah demi langkah

> Panduan ini untuk setup **dari nol** di perangkat baru, server baru, atau akun baru. Setiap langkah berdiri sendiri — lewati yang tidak berlaku untuk situasi Anda.

### Langkah 1 — Clone repositori

```bash
git clone https://github.com/Shylv24/My-Web-Skripsi-PWA.git
cd My-Web-Skripsi-PWA
```

Sudah punya folder? Cukup `git pull origin main` (lakukan **sebelum** mulai bekerja di perangkat mana pun).

### Langkah 2 — Install dependensi

```bash
bun install
```

> **Troubleshooting Windows:** Jika muncul `bun is not recognized`, tutup terminal/VS Code lalu buka kembali agar variabel PATH dimuat ulang.

### Langkah 3 — Siapkan `.env.local`

Buat file `.env.local` dari contoh (jangan di-commit — sudah di `.gitignore`):

```bash
cp .env.example .env.local
```

Isi minimal (kredensial dari **Supabase Dashboard → Settings → API**):

```bash
VITE_SUPABASE_URL=https://xxxx.supabase.co      # Project URL
VITE_SUPABASE_ANON_KEY=eyJ...                   # anon/public key
```

Variabel opsional:

| Variabel | Fungsi |
|----------|--------|
| `VITE_STAFF_LOGIN_PATH` | Segmen URL login staf (default `portal-staf` → `/portal-staf`) |
| `VITE_VAPID_PUBLIC_KEY` | Kunci publik Web Push — kosong = toggle push disembunyikan, notifikasi tetap in-app |
| `SUPABASE_SERVICE_ROLE_KEY` | Hanya untuk CLI manajemen (`bun run superadmin`, `bun run db:clean`) — **tidak** dipakai aplikasi |

### Langkah 4 — Terapkan skema database (Supabase)

Aplikasi butuh 26 migrasi SQL (`supabase/migrations/0001–0026`). Ada dua cara:

**Cara A — Supabase CLI (disarankan):**

```bash
bunx supabase login            # sekali saja
bunx supabase link --project-ref <PROJECT_REF>   # PROJECT_REF dari URL dashboard: https://supabase.com/dashboard/project/<PROJECT_REF>
bunx supabase db push          # terapkan 0001–0026
```

**Cara B — SQL Editor (tanpa CLI):** buka **Supabase Dashboard → SQL Editor**, tempel isi setiap file `supabase/migrations/*.sql` secara **berurutan** (0001 → 0026), jalankan satu per satu.

Yang dibuat migrasi secara otomatis: tabel + RLS, aturan kelayakan default, jadwal hari pengajuan, RPC statistik/pencarian/import, **bucket Storage `guides`** untuk panduan PDF, dan normalisasi aturan boolean.

Verifikasi:

```bash
bunx supabase migration list   # semua status "Applied" / remote ✓
```

### Langkah 5 — Buat akun staf (Admin & Kaprodi)

```bash
bun run superadmin
```

Ikuti menu interaktif (masukkan `SUPABASE_SERVICE_ROLE_KEY` bila diminta) → **Tambah Admin / Kaprodi** → masukkan nama, email, password. CLI membuat akun di `auth.users` + `public.profiles` sekaligus, dan bisa mengelola maintenance mode serta reset DB.

### Langkah 6 — Konfigurasi Supabase Auth

Di **Supabase Dashboard → Authentication → URL Configuration**:

| Field | Nilai |
|-------|-------|
| **Site URL** | `https://pengajuskripsiuncp.vercel.app` (atau URL lokal `http://localhost:5173` saat dev) |
| **Redirect URLs** | `https://pengajuskripsiuncp.vercel.app/**` (tambahkan `http://localhost:5173/**` untuk dev) |

**Google OAuth (opsional, untuk login mahasiswa via Google):**

1. Dashboard → **Authentication → Providers → Google** → aktifkan.
2. Buat OAuth Client ID di [Google Cloud Console](https://console.cloud.google.com) (Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`).
3. Tempel Client ID & Secret di halaman provider Google.
4. Redirect URL `/auth/callback` sudah terdaftar di Langkah 6 di atas.

### Langkah 7 — Web Push (opsional, notifikasi status pengajuan)

```bash
npx web-push generate-vapid-keys     # menghasilkan pasangan public + private
```

- **Public key** → `.env.local` (`VITE_VAPID_PUBLIC_KEY=`) dan Vercel (langkah 10).
- **Private key** → secret Edge Function Supabase:

```bash
bunx supabase secrets set VAPID_PUBLIC_KEY=… VAPID_PRIVATE_KEY=… VAPID_SUBJECT=mailto:admin@uncp.ac.id
bunx supabase functions deploy push-notify
bunx supabase functions deploy notification-dispatch
```

> Ada skrip bantu: `bun run setup:push` — generate kunci + mencetak langkah deploy.

### Langkah 8 — Jalankan di lokal

```bash
bun run dev        # http://localhost:5173
```

Coba: registrasi mahasiswa (NIM), login di `/portal-staf` (akun Langkah 5), lalu verifikasi kelayakan di tab admin.

### Langkah 9 — Uji PWA (build + preview)

Service Worker **mati di `bun run dev`** — untuk menguji install/offline penuh:

```bash
bun run build
bun run preview    # http://localhost:4173
```

### Langkah 10 — Deploy ke Vercel

1. Import repo di [vercel.com/new](https://vercel.com/new) → Project name: `pengajuskripsiuncp`.
2. **Settings → Environment Variables** (Production + Preview): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, opsional `VITE_STAFF_LOGIN_PATH`, `VITE_VAPID_PUBLIC_KEY`.
3. Push ke `main` → deploy otomatis (build: `bun install` + `bun run build`, output `dist` — sudah di `vercel.json`).
4. Ulangi Langkah 6: Site URL & Redirect URLs di Supabase → URL produksi.

Panduan lengkap (domain kustom, troubleshooting, verifikasi pasca-deploy): [`docs/DEPLOY.md`](docs/DEPLOY.md).

---

## Skenario migrasi (pindah device / server / akun)

### A. Device baru (PC/laptop baru — pengembangan)

1. `git clone https://github.com/Shylv24/My-Web-Skripsi-PWA.git` (atau pull di folder lama sebelum pindah).
2. `bun install`.
3. Salin nilai `.env.local` dari perangkat lama → buat `.env.local` baru di perangkat baru (jangan commit).
4. Selesai — database & produksi tidak terpengaruh; tidak perlu migrasi ulang.

### B. Project Supabase baru (pindah server / akun / DB baru)

Perlu disiapkan **ulang** di project baru:

1. Buat project Supabase baru → salin `Project URL` + `anon key` ke `.env.local` dan Vercel.
2. Terapkan migrasi: `bunx supabase link --project-ref <REF_BARU>` lalu `bunx supabase db push` (Langkah 4).
3. Konfigurasi Auth: Site URL, Redirect URLs, Google OAuth (Langkah 6).
4. Buat ulang akun staf via `bun run superadmin` (Langkah 5) — data auth tidak ikut pindah.
5. Deploy ulang Edge Functions + set secrets VAPID / `NOTIFICATION_CRON_SECRET` (Langkah 7).
6. **(Opsional) Migrasi data:** export data lama via Dashboard (tabel `public.*`: profiles, proposals, dll.) → import ke project baru **setelah** migrasi SQL; hapus baris terkait `auth.users`/`profiles` yang bentrok. Untuk data besar gunakan [Supabase Migration Tool](https://supabase.com/docs/guides/platform/migrate) atau `pg_dump`.

### C. Project Vercel baru (pindah akun Vercel / ganti nama project)

1. Import ulang repo di akun Vercel baru (Langkah 10) → set semua env `VITE_*`.
2. **Update Supabase Auth** (Langkah 6): Site URL & Redirect URLs → URL Vercel baru.
3. Google OAuth: tambahkan domain baru ke Authorized redirect (jika memakai OAuth Google).
4. Deploy ulang; verifikasi checklist di [`docs/DEPLOY.md`](docs/DEPLOY.md).

### Checklist sebelum pindah (wajib)

- [ ] `git status` bersih dan `git push origin main` sudah dijalankan dari perangkat lama.
- [ ] Nilai rahasia tersimpan aman (bukan di repo): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (opsional), `VITE_VAPID_PUBLIC_KEY`, VAPID **private** key, `NOTIFICATION_CRON_SECRET`.
- [ ] `.env.example` sudah memuat semua kunci variabel (supaya `.env.local` tidak lupa diisi).

---

## Database (Supabase)

Skema & RLS di `supabase/migrations/0001–0026`. Penerapan & cara manual: **Langkah 4** di atas. Migrasi seed mengisi aturan kelayakan default (SKS ≥ 130, semester ≥ 7, PDK lulus, registrasi aktif, `use_payment_import` aktif) dan jadwal hari pengajuan contoh.

**Mengelola akun staf:** `bun run superadmin` (CLI interaktif — tambah/hapus Admin & Kaprodi, maintenance mode, reset DB).

## Autentikasi

| Peran | Cara masuk | Catatan |
|-------|------------|---------|
| Mahasiswa | NIM + kata sandi di `/login` | Email sintetis `{nim}@student.uncp.ac.id` di Supabase Auth |
| Mahasiswa | Google OAuth (opsional) | Satu NIM ↔ satu Gmail; lengkapi profil di `/lengkapi-profil` bila perlu |
| Kaprodi / Admin | Email + kata sandi di `/portal-staf` | Portal terpisah (`noindex`); bukan halaman login mahasiswa |

Setelah login, `/beranda` mengarahkan ke dashboard sesuai role.

## Rute utama

| Path | Peran | Fungsi |
|------|-------|--------|
| `/login` | Publik | Login mahasiswa |
| `/portal-staf` | Publik | Login Kaprodi / Admin |
| `/register` | Publik | Pendaftaran mahasiswa |
| `/mahasiswa` | Mahasiswa | Beranda & status kelayakan |
| `/mahasiswa/pengajuan` | Mahasiswa | Daftar pengajuan |
| `/mahasiswa/proposal/:clientId` | Mahasiswa | Formulir pengajuan (mode fokus, tanpa bottom nav) |
| `/kaprodi` | Kaprodi | Antrian review (bukan Admin) |
| `/admin` | Admin | Panel pengaturan (`?tab=` termasuk `payments` Pembayaran, `guides` Panduan, `rules` Kriteria, `form` Formulir, `notifications` Notifikasi mahasiswa) |
| `/notifikasi` | Semua (auth) | Pusat notifikasi |
| `/profil` | Semua (auth) | Profil & pengaturan akun |
| `/lampiran-1/:id` | Auth | Cetak Lampiran 1 (setelah diajukan) |
| `/lampiran/:id` | Auth | Cetak Lampiran 2 Form Judul (setelah disetujui) |

## Perintah

| Perintah | Fungsi |
|----------|--------|
| `bun run dev` | Dev server Vite |
| `bun run build` | Typecheck + build produksi |
| `bun run preview` | Preview hasil build (uji PWA install di sini) |
| `bun run test` | Unit test Vitest |
| `bun run lint` | ESLint |
| `bun run typecheck` | `vue-tsc --noEmit` |
| `bun run test:smoke` | Smoke test API dasar |
| `bun run test:db` | Uji koneksi database |
| `bun run setup:push` | Generate VAPID keys + cetak langkah deploy |
| `bun run db:clean` | Skrip interaktif pembersihan database (proposal/mahasiswa/reset) |
| `bun run superadmin` | Superadmin CLI Control Center (kelola Admin, Kaprodi, & reset DB) |

## Struktur proyek

```
src/
├── features/
│   ├── auth/           # login, register, callback Google, role redirect
│   ├── proposals/      # dashboard, form, daftar, studentNav, Lampiran cetak
│   ├── kaprodi/        # antrian & detail review
│   ├── admin/          # panel admin, tab, statistik, payments, guides, rules
│   ├── notifications/  # pusat notifikasi
│   └── profile/        # profil & akun
├── layouts/            # TabShellLayout (shell + keep-alive)
├── components/         # AppShell, BottomNav, sidebars, SidebarAccountNav, PwaPrompt, …
├── composables/        # useEligibility, useOfflineSync, usePwaInstallPrompt, useShellChrome, useMobileKeyboard, …
├── stores/             # auth, pwa, sync, notifications, studentNav, studentProposals, adminNav
├── lib/
│   ├── supabase/       # satu-satunya pintu ke Supabase dari UI
│   ├── db.ts           # Dexie (draft offline)
│   ├── proposalAccess.ts
│   └── pwaInstall.ts   # logika snooze & deteksi platform install
└── router/             # Vue Router + role guards
supabase/
├── migrations/         # skema + RLS + indeks/RPC (0001–0026)
└── functions/          # Edge Functions (push-notify, notification-dispatch)
docs/                   # seluruh dokumentasi markdown (+ docs/diagrams/)
scripts/                # smoke test, e2e, provisioning agent
```

**Navigasi desktop:** sidebar sticky in-flow (rail ~76px → 240px saat hover, **mendorong** konten) untuk mahasiswa / Kaprodi / admin; Notifikasi · Profil · Keluar di footer (`SidebarAccountNav`). Header atas sticky — hanya judul (dan tombol kembali di halaman detail).

**Skala data staf:** statistik admin memakai RPC `admin_dashboard_stats(p_period_id)`; daftar proposal/mahasiswa memakai select kolom lean + pagination. Setelah pull migration baru, jalankan `bunx supabase db push` agar indeks + RPC hingga `0026` aktif di remote.

**Notifikasi in-app:** membuka `/notifikasi` menandai semua item terbaca sehingga badge merah hilang.

## PWA & offline

### Draft offline

- Draft proposal disimpan di IndexedDB (Dexie) dan otomatis tersinkron saat online.
- Sinkronisasi memakai event `online` / `visibilitychange` (semua browser, termasuk iOS). Background Sync **tidak** didaftarkan (lihat `docs/PLANNING.md` ADR-002).

### Instalasi aplikasi

Popup **Pasang Aplikasi** dikelola oleh `PwaPrompt.vue` + `usePwaInstallPrompt`:

| Kondisi | Perilaku |
|---------|----------|
| Sudah terpasang (standalone) | Tidak tampil |
| Halaman login / auth | Ditunda sampai masuk dashboard |
| Buka app (non-login) | Muncul ~4 detik setelah splash |
| Setelah login berhasil | Muncul ~2 detik (momen engagement) |
| Tombol **Nanti** | Snooze 3 hari |
| Tombol **✕** | Snooze 7 hari |
| **Android / Chrome** | Tombol Pasang memicu native install prompt |
| **iOS Safari** | Panduan Share → Tambahkan ke Layar Utama |

> **Catatan dev:** Service Worker dimatikan di `bun run dev` (`vite.config.ts` → `devOptions.enabled: false`). Untuk uji install PWA penuh, jalankan `bun run build && bun run preview`.

### Pembaruan versi

Saat Service Worker mendeteksi build baru, banner **Versi baru tersedia** muncul dengan tombol Muat Ulang (prioritas di atas banner install).

## Pengujian

```bash
bun run typecheck && bun run lint && bun run test
```

Unit test mencakup antara lain: kelayakan (`useEligibility`), validasi NIM, word count, logika PWA install (`pwaInstall.spec.ts`), import pembayaran (`payments.spec.ts`), panduan (`writingGuides.spec.ts`).

> **Windows:** `bun run test` kadang gagal (`EUNKNOWN, uv_spawn` — masalah tinypool di Bun+Windows). Gunakan `bun run test:smoke` untuk validasi utama, atau jalankan Vitest via Node (`npm run test`).

Skrip e2e manual (butuh `.env.local`):

```bash
bun run scripts/e2e-post-migration.ts
bun run scripts/e2e-nim-verification-flow.ts
```

## Deploy (Vercel)

| | |
|---|---|
| **URL produksi** | https://pengajuskripsiuncp.vercel.app |
| **Project name** | `pengajuskripsiuncp` |
| **Panduan lengkap** | [`docs/DEPLOY.md`](docs/DEPLOY.md) |

Ringkas: langkah 10 di atas — import repo, set env `VITE_*`, update Supabase Auth URL, push ke `main`. Konfigurasi build & SPA rewrite ada di [`vercel.json`](vercel.json).

## Lisensi

Proyek skripsi — penggunaan akademik.
