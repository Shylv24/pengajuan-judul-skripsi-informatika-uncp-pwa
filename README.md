# Sistem Pengajuan Judul Skripsi — Universitas Cokroaminoto Palopo

Progressive Web App (PWA) untuk pengajuan judul skripsi mahasiswa Program Studi Informatika Universitas Cokroaminoto Palopo. Menggantikan alur cetak-isi-serahkan manual dengan formulir digital yang cepat, hemat kuota, dan mendukung offline-first.

> Dokumentasi teknis lengkap (cetak biru): [`dokumentasi.md`](dokumentasi.md) · Dokumen agen: [`AGENTS.md`](AGENTS.md) · Blueprint: [`PLANNING.md`](PLANNING.md) · Desain UI: [`DESIGN.md`](DESIGN.md)

## Fitur utama

| Area | Kemampuan |
|------|-----------|
| **Mahasiswa** | Dashboard kelayakan, formulir pengajuan (Lampiran 1), daftar pengajuan, draft offline, login NIM / Google |
| **Kaprodi** | Antrian review, approve / revisi / tolak judul |
| **Admin** | Jadwal, kelayakan, verifikasi, mahasiswa (cari/urut), dosen + penugasan pembimbing & beban, statistik, import pembayaran CSV (auto-sync registrasi), unggah panduan PDF |
| **Bersama** | Notifikasi in-app, profil & ganti kata sandi, PWA install prompt, sinkronisasi offline |

## Tech stack

- **Runtime & package manager:** Bun
- **Build:** Vite 6
- **Frontend:** Vue 3 (`<script setup lang="ts">`) + TypeScript + Vue Router + Pinia
- **CSS:** Tailwind CSS 4 (`@tailwindcss/forms`, `@tailwindcss/typography`)
- **UI:** `@headlessui/vue`, `lucide-vue-next`
- **Backend:** Supabase (PostgreSQL + Auth + Storage + Edge Functions)
- **Offline:** `vite-plugin-pwa` (Workbox) + Dexie (IndexedDB)
- **Validasi:** VeeValidate + Zod

## Prasyarat

- [Bun](https://bun.sh) ≥ 1.1
- Akun & project [Supabase](https://supabase.com) (atau Supabase CLI untuk lokal)

## Setup

```bash
bun install
cp .env.example .env.local   # isi kredensial Supabase
bun run dev                  # http://localhost:5173 (atau port berikutnya jika 5173 dipakai)
```

> **Troubleshooting Windows:** Jika muncul peringatan `bun is not recognized` setelah instalasi, tutup terminal/VS Code Anda lalu buka kembali untuk memuat ulang variabel PATH.

Isi `.env.local`:

```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
```

### Pengembangan Multi-Device (PC ↔ Laptop & Sinkronisasi `.env`)

1. **Sebelum mulai bekerja:** Jalankan `git pull origin main` di PC/Laptop untuk mendapatkan kode terbaru.
2. **Saat ada variabel `.env` baru:**
   - Tambahkan kunci variabel baru ke `.env.example` dengan nilai placeholder dan commit ke Git.
   - Salin nilai rahasia asli ke `.env.local` pada PC dan Laptop secara manual (jangan commit `.env.local`).
   - Jika variabel tersebut dibutuhkan di produksi, tambahkan juga di Dashboard Vercel (**Settings** → **Environment Variables**).
3. **Sebelum berpindah perangkat:** Jalankan `git add .`, `git commit -m "..."`, dan `git push origin main`.


## Database (Supabase)

Terapkan skema & RLS dari folder `supabase/migrations/` melalui Supabase SQL editor atau CLI:

```bash
supabase db push
```

Migrasi seed mengisi aturan kelayakan default (SKS ≥ 130, semester ≥ 7, PDK lulus, registrasi aktif) dan jadwal hari pengajuan contoh. Terapkan semua migrasi hingga `0026_boolean_rules_by_is_active.sql`.

### Mengelola Akun Staf (Admin & Kaprodi)

1. Jalankan CLI Superadmin: `bun run superadmin`
2. Masukkan `SERVICE_ROLE_KEY` dari dashboard Supabase jika diminta.
3. Gunakan menu interaktif untuk **Menambahkan Admin / Kaprodi**. Sistem akan otomatis membuat akun di `auth.users` dan menghubungkannya dengan profil di `public.profiles`.
4. Anda juga bisa mengelola mode pemeliharaan (Maintenance Mode) untuk portal staf melalui CLI ini.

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
| `/admin` | Admin | Panel pengaturan (`?tab=` termasuk `payments` Pembayaran, `guides` Panduan, `form` Formulir, `notifications` Notifikasi mahasiswa) |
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
| `bun run db:clean` | Skrip interaktif pembersihan database (proposal/mahasiswa/reset) |
| `bun run superadmin` | Superadmin CLI Control Center (kelola Admin, Kaprodi, & reset DB) |

## Struktur proyek

```
src/
├── features/
│   ├── auth/           # login, register, callback Google, role redirect
│   ├── proposals/      # dashboard, form, daftar, studentNav, Lampiran cetak
│   ├── kaprodi/        # antrian & detail review
│   ├── admin/          # panel admin, tab, statistik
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
├── migrations/         # skema + RLS + indeks/RPC (0010–0026)
└── functions/          # Edge Functions (push-notify, notification-dispatch)
scripts/                # smoke test, e2e, provisioning agent
```

**Navigasi desktop:** sidebar sticky in-flow (rail ~76px → 240px saat hover, **mendorong** konten) untuk mahasiswa / Kaprodi / admin; Notifikasi · Profil · Keluar di footer (`SidebarAccountNav`). Header atas sticky — hanya judul (dan tombol kembali di halaman detail).

**Skala data staf:** statistik admin memakai RPC `admin_dashboard_stats(p_period_id)`; daftar proposal/mahasiswa memakai select kolom lean + pagination. Setelah pull migration baru, jalankan `bunx supabase db push` agar indeks + RPC hingga `0026` aktif di remote.

**Notifikasi in-app:** membuka `/notifikasi` menandai semua item terbaca sehingga badge merah hilang.

## PWA & offline

### Draft offline

- Draft proposal disimpan di IndexedDB (Dexie) dan otomatis tersinkron saat online.
- Sinkronisasi memakai event `online` / `visibilitychange` (semua browser, termasuk iOS). Background Sync **tidak** didaftarkan (lihat `PLANNING.md` ADR-002).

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

Unit test mencakup antara lain: kelayakan (`useEligibility`), validasi NIM, word count, logika PWA install (`pwaInstall.spec.ts`).

Skrip e2e manual (butuh `.env.local`):

```bash
bun run scripts/e2e-post-migration.ts
bun run scripts/e2e-nim-verification-flow.ts
```

## Deploy (Vercel)

Frontend di-host di Vercel; Supabase tetap backend.

| | |
|---|---|
| **URL produksi** | https://pengajuskripsiuncp.vercel.app |
| **Project name** | `pengajuskripsiuncp` |
| **Panduan lengkap** | [`DEPLOY.md`](DEPLOY.md) |

Ringkas:

1. Import repo GitHub di [vercel.com/new](https://vercel.com/new) → nama project **`pengajuskripsiuncp`**.
2. Set env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (+ opsional `VITE_STAFF_LOGIN_PATH`).
3. Di Supabase Auth → URL Configuration: Site URL & Redirect URLs ke `https://pengajuskripsiuncp.vercel.app/**`.
4. Push ke `main` → deploy otomatis.

Konfigurasi build & SPA rewrite ada di [`vercel.json`](vercel.json).

## Lisensi

Proyek skripsi — penggunaan akademik.
