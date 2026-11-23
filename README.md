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

## 📑 Daftar Isi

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

## ✨ Fitur Utama

| 👤   | Untuk               | Kemampuan                                                                                                                                                                                                                                                 |
| ---- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🎓   | **Mahasiswa** | Dashboard kelayakan responsif, formulir pengajuan, daftar & pelacakan status, **draft offline**, cetak **Lampiran cetak berstandar resmi (Times New Roman & Kop 3-kolom)**, lihat panduan penulisan |
| 📋   | **Kaprodi**   | Antrian review, **approve / revisi / tolak** judul — satu klik + tercatat di log audit, cetak form |
| ⚙️ | **Admin**     | Jadwal, kelayakan (Kriteria), verifikasi, mahasiswa, dosen, statistik, form fields, notifikasi, **import pembayaran CSV (Drag & Drop)**, **unggah panduan PDF (Drag & Drop)** |
| 🔔   | **Semua**     | Notifikasi in-app + Web Push, profil & ganti kata sandi (verifikasi OTP email), PWA install prompt, sinkronisasi offline, **mode tampilan Terang / Gelap / Sistem** (di Profil) |

---

## 🏗️ Arsitektur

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
        ST["Storage — referensi & panduan"]
        EF["Edge Functions — push notify"]
    end

    V --> P
    V --> D
    V --> SW
    PWA <-->|"HTTPS"| A
    PWA <-->|"HTTPS"| DB
    PWA --> ST
    DB --> EF
    EF -->|"Web Push"| PWA
```

> **Pola kunci:** *thin client, fat RLS* — seluruh aturan bisnis (kelayakan, transisi status, keamanan) ditegakkan di PostgreSQL, klien diperlakukan tak-tepercaya.

---

## 🧭 Alur Pengajuan

```mermaid
stateDiagram-v2
    direction LR
    [*] --> draft: "Mengisi formulir (draft offline)"
    draft --> submitted: "Submit — lolos kelayakan + hari pengajuan"
    submitted --> under_review: "Masuk antrian Kaprodi"
    under_review --> approved: "✅ Setujui judul"
    under_review --> revision_required: "🔁 Minta revisi"
    under_review --> rejected: "❌ Tolak"
    revision_required --> draft: "Edit ulang — record yang sama"
    approved --> completed: "Admin tetapkan Pembimbing I & II"
    rejected --> [*]
```

---

## 🛠️ Tech Stack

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

## 🚀 Quick Start

```bash
git clone https://github.com/Shylv24/My-Web-Skripsi-PWA.git
cd My-Web-Skripsi-PWA
cp .env.example .env.local      # isi VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY
bun install
bun run dev                     # http://localhost:5173
```

> Setup **lengkap** dari nol (termasuk database & deploy) → [Setup langkah demi langkah](#setup-langkah-demi-langkah) di bawah.

---

## 🧰 Prasyarat

| Kebutuhan                              | Versi  | Catatan                       |
| -------------------------------------- | ------ | ----------------------------- |
| [Git](https://git-scm.com)              | ≥ 2.x | clone & push                  |
| [Bun](https://bun.sh)                   | ≥ 1.1 | runtime & package manager     |
| Akun[Supabase](https://supabase.com)    | gratis | database + auth + storage     |
| Akun[Vercel](https://vercel.com)        | gratis | hosting produksi (langkah 10) |
| (Opsional) Google Cloud / Google OAuth | —     | login mahasiswa via Google    |

---

## 🛠️ Setup Langkah Demi Langkah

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

### 4️⃣ Terapkan skema database (35 migrasi)

**Cara A — Supabase CLI (disarankan):**

```bash
bunx supabase login            # sekali saja
bunx supabase link --project-ref <PROJECT_REF>   # dari URL dashboard
bunx supabase db push          # terapkan 0001–0035
```

**Cara B — SQL Editor (tanpa CLI):** tempel isi `supabase/migrations/*.sql` secara **berurutan** (0001 → 0035) di **Supabase Dashboard → SQL Editor**, jalankan satu per satu.

Migrasi otomatis membuat: tabel + RLS, aturan kelayakan default, jadwal hari pengajuan, RPC statistik/pencarian/import, **bucket Storage `guides`**, dan normalisasi aturan boolean.

```bash
bunx supabase migration list   # verifikasi: semua "Applied" ✓
```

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

### 7️⃣ Web Push (opsional)

```bash
npx web-push generate-vapid-keys
```

- **Public key** → `.env.local` (`VITE_VAPID_PUBLIC_KEY=`) dan Vercel (langkah 10)
- **Private key** → secret Edge Function:

```bash
bunx supabase secrets set VAPID_PUBLIC_KEY=… VAPID_PRIVATE_KEY=… VAPID_SUBJECT=mailto:admin@uncp.ac.id
bunx supabase functions deploy push-notify
bunx supabase functions deploy notification-dispatch
```

> 💡 Ada skrip bantu: `bun run setup:push` — generate kunci + mencetak langkah deploy.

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

## 🔄 Skenario Migrasi

> Pindah device / server / akun tanpa pusing — pilih sesuai situasi:

```mermaid
flowchart TD
    START{"🗺️ Mau pindah ke mana?"} --> A["💻 Device baru"]
    START --> B["🆕 Project Supabase baru"]
    START --> C["🌐 Project Vercel baru"]
    A --> A1["Clone + bun install"]
    A1 --> A2["Salin nilai .env.local lama"]
    A2 --> DONE["✅ Selesai — DB & produksi tak terpengaruh"]
    B --> B1["db push — migrasi 0001–0035"]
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
2. `bunx supabase link --project-ref <REF_BARU>` → `bunx supabase db push` (langkah 4).
3. Konfigurasi Auth: Site URL, Redirect URLs, Google OAuth (langkah 6).
4. Buat ulang akun staf via `bun run superadmin` (langkah 5) — data auth tidak ikut pindah.
5. Deploy ulang Edge Functions + set secrets VAPID / `NOTIFICATION_CRON_SECRET` (langkah 7).
6. **(Opsional) Migrasi data:** export tabel `public.*` (profiles, proposals, dll.) → import **setelah** migrasi SQL; hapus baris `auth.users`/`profiles` yang bentrok. Untuk data besar: [Supabase Migration Tool](https://supabase.com/docs/guides/platform/migrate) atau `pg_dump`.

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

## 🗄️ Database (Supabase)

Skema & RLS di `supabase/migrations/0001–0035` — penerapan: **langkah 4** di atas. Seed mengisi aturan kelayakan default (SKS ≥ 130, semester ≥ 7, PDK lulus, registrasi aktif, `use_payment_import` aktif) dan jadwal hari pengajuan contoh.

**Mengelola akun staf:** `bun run superadmin` — tambah/hapus Admin & Kaprodi, maintenance mode, `[8]` integritas akun (ghost/mismatch), `[9]` reset total dengan frasa konfirmasi.

---

## 🔐 Autentikasi

| Peran                  | Cara masuk                            | Catatan                                                             |
| ---------------------- | ------------------------------------- | ------------------------------------------------------------------- |
| 🎓 Mahasiswa           | Google OAuth (utama)                  | Kampus tanpa akun email — Gmail disarankan sebagai cara masuk utama  |
| 🎓 Mahasiswa           | NIM + kata sandi (opsi)               | Tetap tersedia untuk daftar & masuk via `/login` / `/register`       |
| 🧑‍💼 Kaprodi / Admin | Email + kata sandi di`/portal-staf` | Portal terpisah (`noindex`)                                       |

Setelah login, `/beranda` mengarahkan ke dashboard sesuai role.

**Catatan alur Google (integritas 1 NIM ↔ 1 Gmail):**
- Registrasi mahasiswa: **Google (utama)** atau **NIM + kata sandi (opsi)**. Login Google dengan gmail yang belum terdaftar → popup **"Akun belum terdaftar"**: pilih *Daftar dengan NIM* (lanjut mengisi NIM) atau *Batal* (akun sementara dihapus otomatis).
- Saat mendaftar, jika NIM sudah terdaftar → muncul keterangan Gmail tersensor (mis. `jo***oe@gmail.com`) agar pemiliknya bisa mengenali, tanpa membocorkan alamat lengkap ke orang lain.

---

## 🧭 Rute Utama

| Path                              | Peran        | Fungsi                                                                                                                                           |
| --------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/login`                        | Publik       | Login mahasiswa                                                                                                                                  |
| `/portal-staf`                  | Publik       | Login Kaprodi / Admin                                                                                                                            |
| `/register`                     | Publik       | Pendaftaran mahasiswa                                                                                                                            |
| `/mahasiswa`                    | 🎓           | Beranda & status kelayakan                                                                                                                       |
| `/mahasiswa/pengajuan`          | 🎓           | Daftar pengajuan                                                                                                                                 |
| `/mahasiswa/proposal/:clientId` | 🎓           | Formulir pengajuan (mode fokus)                                                                                                                  |
| `/kaprodi`                      | 🧑‍💼       | Antrian review                                                                                                                                   |
| `/admin`                        | ⚙️         | Panel pengaturan (`?tab=` — `payments` Pembayaran, `guides` Panduan, `rules` Kriteria, `form` Formulir, `notifications` Notifikasi) |
| `/notifikasi`                   | Semua (auth) | Pusat notifikasi                                                                                                                                 |
| `/profil`                       | Semua (auth) | Profil & pengaturan akun                                                                                                                         |
| `/lampiran-1/:id`               | Auth         | Cetak Lampiran 1 (setelah diajukan)                                                                                                              |
| `/lampiran/:id`                 | Auth         | Cetak Lampiran 2 — Form Judul (setelah disetujui)                                                                                               |

---

## ⚙️ Perintah

| Perintah               | Fungsi                                     |
| ---------------------- | ------------------------------------------ |
| `bun run dev`        | Dev server Vite                            |
| `bun run build`      | Typecheck + build produksi                 |
| `bun run preview`    | Preview build (uji PWA install)            |
| `bun run test`       | Unit test Vitest                           |
| `bun run lint`       | ESLint                                     |
| `bun run typecheck`  | `vue-tsc --noEmit`                       |
| `bun run test:smoke` | Smoke test API dasar                       |
| `bun run test:db`    | Uji koneksi database                       |
| `bun run setup:push` | Generate VAPID keys + cetak langkah deploy |
| `bun run db:clean`   | Pembersihan database interaktif            |
| `bun run superadmin` | Superadmin CLI Control Center              |

---

## 📁 Struktur Proyek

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
├── migrations/         # skema + RLS + indeks/RPC (0001–0035)
└── functions/          # Edge Functions (push-notify, notification-dispatch, push-diag, delete-ghost-user)
docs/                   # dokumen pendukung (DEPLOY, REVIEW, diagrams/, prompts/, THESIS-CONTEXT)
scripts/                # smoke test, e2e, provisioning agent
```

**Navigasi desktop:** sidebar sticky in-flow (rail ~76px → 240px saat hover, **mendorong** konten) untuk mahasiswa / Kaprodi / admin; Notifikasi · Profil · Keluar di footer (`SidebarAccountNav`). Header atas sticky — hanya judul.

**Skala data staf:** statistik admin via RPC `admin_dashboard_stats(p_period_id)`; daftar proposal/mahasiswa memakai select kolom lean + pagination. Setelah pull migration baru, jalankan `bunx supabase db push`.

**Notifikasi in-app:** membuka `/notifikasi` menandai semua item terbaca sehingga badge merah hilang.

---

## 📱 PWA & Offline

### 📝 Draft offline

- Draft proposal tersimpan di IndexedDB (Dexie) — anti-hilang saat sinyal putus di tengah menulis.
- Sinkronisasi via event `online` / `visibilitychange` (semua browser, termasuk iOS). Background Sync **tidak** didaftarkan (lihat [`ARCHITECTURE.md`](ARCHITECTURE.md) §6 ADR-02).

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

## 🧪 Pengujian

```bash
bun run typecheck && bun run lint && bun run test
```

Unit test mencakup: kelayakan (`useEligibility`), validasi NIM, word count, logika PWA install (`pwaInstall.spec.ts`), import pembayaran (`payments.spec.ts`), panduan (`writingGuides.spec.ts`).

> **Windows:** `bun run test` kadang gagal (`EUNKNOWN, uv_spawn` atau `EPERM` temp-dir — worker tinypool di Bun+Windows). Gunakan `bunx vitest run --no-file-parallelism` (28 file / 126 test) atau `bun run test:smoke`. Jika `bun run build` gagal di langkah service worker Workbox (`EPERM`), arahkan `TEMP`/`TMP` ke folder yang writable — build lalu menghasilkan `dist/sw.js` (68 entri precache).

E2E manual (butuh `.env.local`):

```bash
bun run scripts/e2e-post-migration.ts
bun run scripts/e2e-nim-verification-flow.ts
```

---

## 🚀 Deploy (Vercel)

Ringkas: import repo ke Vercel, set variabel lingkungan `VITE_*`, update Supabase Auth Redirect URL, dan push ke branch `main`. Pengaturan build & SPA rewrite dapat dilihat pada [`vercel.json`](vercel.json) atau panduan lengkap di [`docs/DEPLOY.md`](docs/DEPLOY.md).

---

## 📚 Dokumentasi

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
| 🗺️ [`docs/diagrams/`](docs/diagrams/) | Diagram PlantUML/Mermaid (use case, aktivitas, sequence, class) |
| 📐 [`docs/prompts/`](docs/prompts/) | Prompt generator AGENTS/ARCHITECTURE/PRD/DESIGN/TASKS/SKILL |
| 🎓 [`docs/THESIS-CONTEXT.md`](docs/THESIS-CONTEXT.md) | Konteks akademik — abstrak, rumusan masalah, tujuan, glosarium |

---
## 📜 Lisensi

Proyek skripsi — penggunaan akademik.
