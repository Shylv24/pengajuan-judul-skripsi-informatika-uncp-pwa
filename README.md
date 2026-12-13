<div align="center">

# 🎓 Portal Pengajuan Judul Skripsi PWA
### Universitas Cokroaminoto Palopo (UNCP)

*Progressive Web App (PWA) modern berbasis Bun, Vite, Vue 3, Tailwind CSS, dan Supabase.*

[![Vue 3](https://img.shields.io/badge/Vue-3.x-4fc08d?logo=vuedotjs)](https://vuejs.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4.x-38bdf8?logo=tailwindcss)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Database%20%26%20Auth-3ecf8e?logo=supabase)](https://supabase.com/)
[![Bun](https://img.shields.io/badge/Bun-1.x-fbf0df?logo=bun)](https://bun.sh/)
[![Deploy Status](https://img.shields.io/badge/Vercel-Deployed-000000?logo=vercel)](https://pengajuskripsiuncp.vercel.app)

</div>

---

## Daftar Isi

- [✨ Fitur Utama](#fitur-utama)
- [🏗️ Arsitektur](#arsitektur)
- [🧭 Alur Pengajuan](#alur-pengajuan)
- [🛠️ Tech Stack](#tech-stack)
- [🚀 Quick Start](#quick-start)
- [🧰 Prasyarat](#prasyarat)
- [🛠️ Setup Langkah Demi Langkah](#setup-langkah-demi-langkah)
- [🔄 Skenario Migrasi](#skenario-migrasi)
- [🗄️ Database](#database-supabase)
- [🔐 Autentikasi](#autentikasi)
- [🧭 Rute Utama](#rute-utama)
- [⚙️ Perintah](#perintah)
- [📁 Struktur Proyek](#struktur-proyek)
- [📱 PWA &amp; Offline](#pwa--offline)
- [🧪 Pengujian](#pengujian)
- [🚀 Deploy](#deploy-vercel)
- [📚 Dokumentasi](#dokumentasi)
- [📜 Lisensi](#lisensi)

---

## Fitur Utama

| 👤   | Untuk               | Kemampuan                                                                                                                                                                                                                                                 |
| ---- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🎓   | **Mahasiswa** | Dasbor kelayakan, draf luring, sitasi atau tautan PDF terverifikasi, pemeriksaan sebelum kirim, dan cetak Lampiran 1 dan 2 |
| 📋   | **Kaprodi**   | Antrian tinjauan, skor kemiripan dengan arsip judul, keputusan yang tercatat di log audit, dan cetak formulir |
| ⚙️ | **Admin**     | Jadwal, kelayakan, verifikasi, mahasiswa, dosen, hasil kemiripan saat penugasan pembimbing, formulir, notifikasi, impor pembayaran CSV, dan unggah panduan PDF |
| 🔔   | **Semua**     | Notifikasi in-app + Web Push, profil & ganti kata sandi (OTP email untuk akun email/Google, kata sandi lama untuk akun NIM), PWA install prompt, sinkronisasi offline, **mode tampilan Terang / Gelap / Sistem** (di Profil) |

---

## Arsitektur

```mermaid
flowchart LR
    subgraph PWA["📱 PWA Client — Vue 3"]
        V["Views per role"]
        P["Pinia — auth · sync · state"]
        D["Dexie — draft offline"]
        SW["Service Worker — Workbox"]
    end

    subgraph SUP["☁️ Supabase"]
        A["Auth — NIM + Google OAuth"]
        DB[("PostgreSQL + RLS")]
        ST["Storage — referensi privat dan panduan"]
        EF["Edge Functions — push notify"]
    end

    V --> P
    V --> D
    V --> SW
    PWA <-->|"HTTPS"| A
    PWA <-->|"HTTPS"| DB
    PWA --> ST
    PWA --> EF
    EF -->|"Web Push"| PWA
```

> **Pola kunci:** *thin client, fat RLS* — seluruh aturan bisnis (kelayakan, transisi status, keamanan) ditegakkan di PostgreSQL, klien diperlakukan tak-tepercaya.

---

## Alur Pengajuan

```mermaid
stateDiagram-v2
    direction LR
    [*] --> draft: "Mengisi formulir (draft offline)"
    draft --> submitted: "Submit — lolos kelayakan + hari pengajuan"
    submitted --> approved: "Kaprodi setujui judul"
    submitted --> revision_required: "Kaprodi minta revisi"
    submitted --> rejected: "Kaprodi tolak judul"
    revision_required --> submitted: "Mahasiswa kirim revisi pada pengajuan yang sama"
    approved --> completed: "Admin tetapkan Pembimbing I & II"
    completed --> approved: "Admin kosongkan salah satu pembimbing"
    rejected --> [*]
```

---

## Tech Stack

| Lapisan                             | Pilihan                                                              |                                     |
| ----------------------------------- | -------------------------------------------------------------------- | ----------------------------------- |
| **Runtime & package manager** | [Bun](https://bun.sh) ≥ 1.1                                          | ⚡ skrip & install cepat            |
| **Build**                     | Vite 6                                                               | HMR cepat, bundel teroptimasi       |
| **Frontend**                  | Vue 3`<script setup lang="ts">` + TypeScript + Vue Router + Pinia  |                                     |
| **CSS**                       | Tailwind CSS 4 (`@tailwindcss/forms`, `@tailwindcss/typography`) |                                     |
| **UI**                        | `@headlessui/vue`, `lucide-vue-next`                             | aksesibel + ikon SVG tree-shakeable |
| **Backend**                   | Supabase — PostgreSQL + Auth + Storage + Edge Functions             |                                     |
| **Offline**                   | `vite-plugin-pwa` (Workbox) + Dexie (IndexedDB)                    | draft anti-hilang                   |
| **Validasi**                  | VeeValidate + Zod                                                    | hitung kata, field wajib            |
| **Hosting**                   | Vercel                                                               | deploy otomatis dari`main`        |

---

## Quick Start

```bash
git clone https://github.com/Shylv24/My-Web-Skripsi-PWA.git
cd My-Web-Skripsi-PWA
cp .env.example .env.local      # isi VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY
bun install
bun run dev                     # http://localhost:5173
```

> Setup **lengkap** dari nol (termasuk database & deploy) → [Setup langkah demi langkah](#setup-langkah-demi-langkah) di bawah.

---

## Prasyarat

| Kebutuhan                              | Versi  | Catatan                       |
| -------------------------------------- | ------ | ----------------------------- |
| [Git](https://git-scm.com)              | ≥ 2.x | clone & push                  |
| [Bun](https://bun.sh)                   | ≥ 1.1 | runtime & package manager     |
| Akun[Supabase](https://supabase.com)    | gratis | database + auth + storage     |
| Akun[Vercel](https://vercel.com)        | gratis | hosting produksi (langkah 10) |
| (Opsional) Google Cloud / Google OAuth | —     | login mahasiswa via Google    |

---

## Setup Langkah Demi Langkah

> Panduan **dari nol** — berlaku untuk perangkat baru, server baru, atau akun baru. Setiap langkah berdiri sendiri; lewati yang tidak berlaku.

### 1️⃣ Clone repositori

```bash
git clone https://github.com/Shylv24/My-Web-Skripsi-PWA.git
cd My-Web-Skripsi-PWA
```

Sudah punya folder? Cukup `git pull origin main` (**sebelum** mulai bekerja di perangkat mana pun).

### 2️⃣ Install dependensi

```bash
bun install
```

> **Windows:** jika `bun is not recognized` — tutup terminal/VS Code lalu buka kembali agar PATH dimuat ulang.

### 3️⃣ Siapkan `.env.local`

```bash
cp .env.example .env.local
```

Isi minimal (kredensial dari **Supabase Dashboard → Settings → API**):

```bash
VITE_SUPABASE_URL=https://xxxx.supabase.co      # Project URL
VITE_SUPABASE_ANON_KEY=eyJ...                   # anon/public key
```

Opsional:

| Variabel                      | Fungsi                                                                                                       |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `VITE_STAFF_LOGIN_PATH`     | Segmen URL login staf (default`portal-staf` → `/portal-staf`)                                           |
| `VITE_VAPID_PUBLIC_KEY`     | Kunci publik Web Push — kosong = toggle push disembunyikan, notifikasi tetap in-app                         |
| `SUPABASE_SERVICE_ROLE_KEY` | Hanya untuk CLI manajemen (`bun run superadmin`, `bun run db:clean`) — **tidak** dipakai aplikasi |

> ⚠️ `.env.local` jangan pernah di-commit — sudah di `.gitignore`.

### 4️⃣ Terapkan skema database (41 migrasi)

**Cara A — Supabase CLI (disarankan):**

```bash
bunx supabase@3.2.0 login
bunx supabase@3.2.0 link --project-ref PROJECT_REF
bunx supabase@3.2.0 db push --remote --dry-run
bunx supabase@3.2.0 db push --remote
bunx supabase@3.2.0 migration list --remote
```

Ganti `PROJECT_REF` dengan referensi proyek di Supabase Dashboard. Periksa target dan daftar migrasi dari dry run sebelum menerapkan perubahan. Riwayat migrasi lengkap mencakup `0001` sampai `0041`. Untuk pemasangan baru, periksa juga hak akses tabel Data API. [Panduan deploy](docs/DEPLOY.md#3-supabase-database)

### 5️⃣ Buat akun staf (Admin & Kaprodi)

```bash
bun run superadmin
```

Menu interaktif → **Tambah Admin / Kaprodi** → nama, email, password. CLI membuat akun di `auth.users` + `public.profiles` sekaligus, dan bisa mengelola maintenance mode serta reset DB.

### 6️⃣ Konfigurasi Supabase Auth

**Supabase Dashboard → Authentication → URL Configuration:**

| Field                   | Nilai                                                                                        |
| ----------------------- | -------------------------------------------------------------------------------------------- |
| **Site URL**      | `https://pengajuskripsiuncp.vercel.app` (atau `http://localhost:5173` saat dev)          |
| **Redirect URLs** | `https://pengajuskripsiuncp.vercel.app/**` (tambah `http://localhost:5173/**` untuk dev) |

**Google OAuth (opsional):** Dashboard → **Providers → Google** → aktifkan → buat OAuth Client ID di [Google Cloud Console](https://console.cloud.google.com) (Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`) → tempel Client ID & Secret.

### 7️⃣ Deploy Edge Functions dan siapkan Web Push

Deploy fungsi pengumuman dan pembersihan akun sementara sesuai [panduan Edge Functions](docs/DEPLOY.md#edge-functions). Untuk mengaktifkan Web Push, simpan kunci publik di `VITE_VAPID_PUBLIC_KEY` dan pasangan kunci di Supabase Edge Function Secrets. `bun run setup:push` dapat membuat pasangan kunci untuk instalasi baru.

### 8️⃣ Jalankan di lokal

```bash
bun run dev        # http://localhost:5173
```

Coba: registrasi mahasiswa (NIM), login `/portal-staf` (akun langkah 5), verifikasi kelayakan di tab admin.

### 9️⃣ Uji PWA (build + preview)

Service Worker **mati di `bun run dev`** — untuk menguji install/offline penuh:

```bash
bun run build
bun run preview    # http://localhost:4173
```

### 🔟 Deploy ke Vercel

1. Import repo di [vercel.com/new](https://vercel.com/new) → Project name: `pengajuskripsiuncp`.
2. **Settings → Environment Variables** (Production + Preview): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, opsional `VITE_STAFF_LOGIN_PATH`, `VITE_VAPID_PUBLIC_KEY`.
3. Push ke `main` → deploy otomatis (build `bun install` + `bun run build`, output `dist` — sudah di `vercel.json`).
4. Ulangi langkah 6: Site URL & Redirect URLs → URL produksi.

---

## Skenario Migrasi

> Pindah device / server / akun tanpa pusing — pilih sesuai situasi:

```mermaid
flowchart TD
    START{"🗺️ Mau pindah ke mana?"} --> A["💻 Device baru"]
    START --> B["🆕 Project Supabase baru"]
    START --> C["🌐 Project Vercel baru"]
    A --> A1["Clone + bun install"]
    A1 --> A2["Salin nilai .env.local lama"]
    A2 --> DONE["✅ Selesai — DB & produksi tak terpengaruh"]
    B --> B1["db push --remote · migrasi 0001–0041"]
    B1 --> B2["Auth: Site URL + Redirect + Google OAuth"]
    B2 --> B3["superadmin: buat ulang akun staf"]
    B3 --> B4["Secrets VAPID/cron + deploy Edge Functions"]
    B4 --> B5["(Opsional) Export-import data lama"]
    B5 --> DONE
    C --> C1["Import repo + set env VITE_*"]
    C1 --> C2["Update Supabase Auth URL ke domain baru"]
    C2 --> DONE
```

**A. 💻 Device baru (pengembangan):**

1. `git clone https://github.com/Shylv24/My-Web-Skripsi-PWA.git` (atau `git pull` di folder lama sebelum pindah).
2. `bun install`.
3. Salin nilai `.env.local` dari perangkat lama → buat baru (jangan commit).
4. Selesai — tidak perlu migrasi ulang.

**B. 🆕 Project Supabase baru (pindah server / akun / DB):**

1. Buat project baru → salin `Project URL` + `anon key` ke `.env.local` dan Vercel.
2. Tautkan CLI ke proyek baru dan jalankan dry run serta migrasi sesuai langkah 4.
3. Konfigurasi Auth: Site URL, Redirect URLs, Google OAuth (langkah 6).
4. Buat ulang akun staf via `bun run superadmin` (langkah 5) — data auth tidak ikut pindah.
5. Deploy ulang Edge Functions + set secrets VAPID / `NOTIFICATION_CRON_SECRET` (langkah 7).
6. Untuk memindahkan data lama, uji prosedur pemulihan di staging dengan mempertahankan relasi akun, profil, pengajuan, dan berkas Storage. [Panduan migrasi Supabase](https://supabase.com/docs/guides/platform/migrate)

**C. 🌐 Project Vercel baru (pindah akun / ganti nama project):**

1. Import ulang repo di akun Vercel baru (langkah 10) → set semua env `VITE_*`.
2. **Update Supabase Auth** (langkah 6): Site URL & Redirect URLs → URL Vercel baru.
3. Google OAuth: tambahkan domain baru ke Authorized redirect (jika memakai OAuth Google).
4. Deploy ulang; verifikasi checklist di [`docs/DEPLOY.md`](docs/DEPLOY.md).

### ✅ Checklist sebelum pindah

- [ ] `git status` bersih & `git push origin main` sudah dijalankan dari perangkat lama
- [ ] Nilai rahasia tersimpan aman (bukan di repo): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (opsional), `VITE_VAPID_PUBLIC_KEY`, VAPID **private** key, `NOTIFICATION_CRON_SECRET`
- [ ] `.env.example` memuat semua kunci variabel (agar `.env.local` baru tidak ada yang terlewat)

---

## Database (Supabase)

Skema dan RLS tercatat di [migrasi Supabase](supabase/migrations/) (`0001`–`0041`). Migrasi `0037`–`0038` menambahkan kemiripan judul dan validasi PDF publik, `0039`–`0040` mewajibkan onboarding **Konsentrasi & Angkatan** untuk semua metode pendaftaran mahasiswa (Google & NIM), dan `0041` mengeraskan RLS/trigger/RPC atomik (`review_eligibility_verification`, `upsert_my_push_subscription`) serta batas ukuran bucket `guides`. Pemilik pengajuan dan staf membuka unggahan lama melalui tautan bertanda tangan yang berlaku 10 menit. Panduan penulisan disimpan di bucket `guides`.

**Mengelola akun staf:** `bun run superadmin` — tambah/hapus Admin & Kaprodi, maintenance mode, `[8]` integritas akun (ghost/mismatch), `[9]` reset total dengan frasa konfirmasi.

---

## Autentikasi

| Peran                  | Cara masuk                            | Catatan                                                             |
| ---------------------- | ------------------------------------- | ------------------------------------------------------------------- |
| 🎓 Mahasiswa           | Google OAuth (utama)                  | Kampus tanpa akun email — Gmail disarankan sebagai cara masuk utama  |
| 🎓 Mahasiswa           | NIM + kata sandi (opsi)               | Tetap tersedia untuk daftar & masuk via `/login` / `/register`       |
| 🧑‍💼 Kaprodi / Admin | Email + kata sandi di`/portal-staf` | Portal terpisah (`noindex`)                                       |

Setelah login, `/beranda` mengarahkan ke dashboard sesuai role.

**Catatan alur registrasi & integritas (1 NIM ↔ 1 Gmail):**
- Registrasi mahasiswa: **Google (utama)** atau **NIM + kata sandi (opsi)**. Keduanya diarahkan ke `/lengkapi-profil` untuk melengkapi **Konsentrasi** dan **Angkatan** secara wajib satu kali agar langsung tampil di antrean Admin dan Kaprodi.
- Login Google dengan Gmail yang belum terdaftar → popup **"Akun belum terdaftar"**: pilih *Daftar dengan NIM* (lanjut mengisi NIM, Konsentrasi, Angkatan) atau *Batal* (akun sementara dihapus otomatis).
- Saat mendaftar, jika NIM sudah terdaftar → muncul keterangan email tersensor (mis. `jo***oe@gmail.com`) agar pemiliknya bisa mengenali, tanpa membocorkan alamat lengkap ke orang lain.

---

## Rute Utama

| Path                              | Peran        | Fungsi                                                                                                                                           |
| --------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/login`                        | Publik       | Login mahasiswa                                                                                                                                  |
| `/portal-staf`                  | Publik       | Login Kaprodi / Admin                                                                                                                            |
| `/register`                     | Publik       | Pendaftaran mahasiswa                                                                                                                            |
| `/mahasiswa`                    | 🎓           | Beranda & status kelayakan                                                                                                                       |
| `/mahasiswa/pengajuan`          | 🎓           | Daftar pengajuan                                                                                                                                 |
| `/mahasiswa/proposal/:clientId` | 🎓           | Formulir pengajuan (mode fokus)                                                                                                                  |
| `/kaprodi`                      | Kaprodi | Antrean peninjauan judul |
| `/kaprodi/proposal/:id`          | Kaprodi | Tinjau, setujui, minta revisi, atau tolak judul |
| `/admin`                        | ⚙️         | Panel pengaturan (`?tab=` — `payments` Pembayaran, `guides` Panduan, `rules` Kriteria, `form` Formulir, `notifications` Notifikasi) |
| `/notifikasi`                   | Semua (auth) | Pusat notifikasi                                                                                                                                 |
| `/profil`                       | Semua (auth) | Profil & pengaturan akun                                                                                                                         |
| `/lampiran-1/:id`               | Mahasiswa, Kaprodi | Cetak Lampiran 1 untuk pengajuan yang dapat diakses |
| `/lampiran/:id`                 | Mahasiswa, Kaprodi | Form Judul untuk pengajuan yang disetujui. Tautan cetak di daftar mahasiswa muncul setelah kedua pembimbing ditetapkan. |

---

## Perintah

| Perintah               | Fungsi                                     |
| ---------------------- | ------------------------------------------ |
| `bun run dev`        | Dev server Vite                            |
| `bun run build`      | Typecheck + build produksi                 |
| `bun run preview`    | Preview build (uji PWA install)            |
| `bun run test`       | Unit test Vitest                           |
| `bun run test:e2e`   | E2E browser (`e2e-inc/e2e` + `@e2e-dev/web`) |
| `bun run lint`       | ESLint                                     |
| `bun run typecheck`  | `vue-tsc --noEmit`                       |
| `bun run test:smoke` | Smoke test API dasar                       |
| `bun run test:db`    | Uji koneksi database                       |
| `bun run setup:push` | Generate VAPID keys + cetak langkah deploy |
| `bun run db:clean`   | Pembersihan database interaktif            |
| `bun run superadmin` | Superadmin CLI Control Center              |

---

## Struktur Proyek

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
├── stores/             # auth, theme, pwa, sync, notifications, studentNav, studentProposals, adminNav
├── lib/
│   ├── supabase/       # satu-satunya pintu ke Supabase dari UI
│   ├── db.ts           # Dexie (draft offline)
│   ├── proposalAccess.ts
│   └── pwaInstall.ts   # logika snooze & deteksi platform install
└── router/             # Vue Router + role guards
supabase/
├── migrations/         # skema + RLS + indeks/RPC (0001–0041)
├── tests/              # pgTAP regression & security invariant SQL checks
└── functions/          # Edge Functions (_shared/cors.ts, push-notify, notification-dispatch, push-diag, delete-ghost-user, verify-reference-pdf)
e2e/                    # cross-role browser E2E tests (e2e-inc/e2e + @e2e-dev/web)
docs/                   # dokumen pendukung (DEPLOY, REVIEW, diagrams/, prompts/, THESIS-CONTEXT)
scripts/                # smoke test, security verifier, push setup, superadmin CLI
```

**Navigasi desktop:** sidebar sticky in-flow (rail ~76px → 240px saat hover, **mendorong** konten) untuk mahasiswa / Kaprodi / admin; Notifikasi · Profil · Keluar di footer (`SidebarAccountNav`). Header atas sticky — hanya judul.

**Skala data staf:** statistik Admin menggunakan RPC `admin_dashboard_stats(p_period_id)`. Daftar pengajuan dan mahasiswa memuat kolom yang dibutuhkan dengan paginasi. Di ponsel, pemilih **Bagian Admin** membuka tab yang sama dengan parameter `?tab=`.

**Notifikasi in-app:** membuka `/notifikasi` menandai semua item terbaca sehingga badge merah hilang.

---

## PWA & Offline

### 📝 Draft offline

- Draf tersimpan di IndexedDB (Dexie) setelah jeda mengetik atau ketika pengguna keluar dari formulir. Bilah aksi menunjukkan status penyimpanan dan sinkronisasi.
- Sinkronisasi memakai `client_id` yang sama dan memeriksa versi server sebelum memperbarui draf. Jika versi server berubah, aplikasi menampilkan versi server dan menyediakan salinan lokal untuk disalin kembali.
- **Periksa & Kirim** membutuhkan koneksi. Sinkronisasi latar depan mengikuti peristiwa `online` dan `visibilitychange`. [Arsitektur sinkronisasi](ARCHITECTURE.md#2-system-topology--data-flow)

### ⬇️ Instalasi aplikasi

Popup **Pasang Aplikasi** dikelola `PwaPrompt.vue` + `usePwaInstallPrompt`:

| Kondisi                              | Perilaku                                  |
| ------------------------------------ | ----------------------------------------- |
| Sudah terpasang (standalone)         | Tidak tampil                              |
| Halaman login / auth                 | Ditunda sampai masuk dashboard            |
| Buka app (non-login)                 | Muncul ~4 detik setelah splash            |
| Setelah login berhasil               | Muncul ~2 detik                           |
| Tombol**Nanti** / **✕** | Snooze 3 / 7 hari                         |
| **Android / Chrome**           | Native install prompt                     |
| **iOS Safari**                 | Panduan Share → Tambahkan ke Layar Utama |

> **Catatan dev:** Service Worker mati di `bun run dev` (`devOptions.enabled: false`). Uji install penuh: `bun run build && bun run preview`.

### 🔄 Pembaruan versi

Saat Service Worker mendeteksi build baru, banner **Versi baru tersedia** muncul dengan tombol Muat Ulang (prioritas di atas banner install).

---

## Pengujian

```bash
bun run typecheck && bun run lint && bun run test
bun run build && bun run test:e2e
```

Unit test (37 file / 182 tes) mencakup: kelayakan (`useEligibility`), validasi NIM, word count, validasi field opsional (`formValidation.spec.ts`), router guards, onboarding akademik, antrean Admin & Kaprodi, logika PWA install (`pwaInstall.spec.ts`), import pembayaran (`payments.spec.ts`), dan panduan (`writingGuides.spec.ts`).

Pengujian E2E browser (`e2e-inc/e2e` + `@e2e-dev/web`, 4 file / 16 skenario lintas peran) menguji login & onboarding terpadu (NIM + Google ghost), dashboard & panduan mahasiswa, validasi form & Lampiran 2, profil & ganti sandi akun NIM, antrean & keputusan Kaprodi, serta verifikasi, penugasan pembimbing, validasi aturan, dan import CSV pembayaran Admin.

> **Windows:** Jika Vitest gagal membuat worker, jalankan `bunx vitest run --no-file-parallelism`. Jika Workbox (`bun run build`) atau Playwright (`bun run test:e2e`) gagal dengan `EPERM`, arahkan `TEMP` dan `TMP` ke folder yang dapat ditulis (mis. `node_modules\.cache\e2e-tmp`) lalu ulangi perintah.

Audit menyeluruh full-stack 13 Desember 2026 mencatat 182 tes Vitest lulus, 16 tes E2E `e2e-inc/e2e` lulus, 0 galat ESLint/TypeScript, dan build PWA 73 entri precache. Uji perangkat fisik Android/iOS masih terbuka sebagai UAT akhir. [Hasil audit](docs/REVIEW.md#17-audit-menyeluruh-full-stack-dan-pengujian-e2e-2026-12-13)

---

## Deploy (Vercel)

Ringkas: import repo ke Vercel, set variabel lingkungan `VITE_*`, update Supabase Auth Redirect URL, dan push ke branch `main`. Pengaturan build & SPA rewrite dapat dilihat pada [`vercel.json`](vercel.json) atau panduan lengkap di [`docs/DEPLOY.md`](docs/DEPLOY.md).

---

## Dokumentasi

Dokumen kontrak utama ada di root; dokumen pendukung di `docs/`:

| Dokumen | Isi |
| --- | --- |
| 🤖 [`AGENTS.md`](AGENTS.md) | Aturan operasional AI agent — routing, perintah, firewall, footgun |
| 🏛️ [`ARCHITECTURE.md`](ARCHITECTURE.md) | Peta sistem, batas modul, dependency firewall, ADR |
| 📋 [`PRD.md`](PRD.md) | Requirement `REQ-*`, kontrak data/RPC, edge case, NFR |
| 🎨 [`DESIGN.md`](DESIGN.md) | Visual contract & token (`design.md` spec), dark mode, print |
| ✅ [`TASKS.md`](TASKS.md) | Status eksekusi, handoff sesi, lessons learned |
| 📦 [`docs/DEPLOY.md`](docs/DEPLOY.md) | Runbook deploy & operasional Vercel/Supabase |
| 🔍 [`docs/REVIEW.md`](docs/REVIEW.md) | Log audit & remediasi (evidence) |
| [Tangkapan layar portal](docs/screenshoot/README.md) | Pratinjau frontend terbaru dan arsip 27 tampilan berdasarkan peran |
| 🗺️ [`docs/diagrams/`](docs/diagrams/) | Diagram PlantUML/Mermaid (use case, aktivitas, sequence, class) |
| 📐 [`docs/prompts/`](docs/prompts/) | Prompt generator AGENTS/ARCHITECTURE/PRD/DESIGN/TASKS/SKILL |
| 🎓 [`docs/THESIS-CONTEXT.md`](docs/THESIS-CONTEXT.md) | Konteks akademik — abstrak, rumusan masalah, tujuan, glosarium |

---
## Lisensi

Proyek skripsi — penggunaan akademik.
