<div align="center">

# Portal Pengajuan Judul Skripsi PWA

**Program Studi Informatika · Fakultas Teknik Komputer · Universitas Cokroaminoto Palopo (UNCP)**

*Progressive Web App (PWA) offline-first untuk digitalisasi alur pengajuan judul skripsi (Lampiran 1 & 2) berbasis **Bun**, **Vue 3**, **Tailwind CSS v4**, dan **Supabase**.*

<p>
  <a href="https://pengajuskripsiuncp.vercel.app"><img src="https://img.shields.io/badge/Live_Demo-pengajuskripsiuncp.vercel.app-283F24?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Demo on Vercel" /></a>
  <img src="https://img.shields.io/badge/Bun-1.x-14151a?style=for-the-badge&logo=bun&logoColor=fbf0df" alt="Bun" />
  <img src="https://img.shields.io/badge/Vue-3.5-35495e?style=for-the-badge&logo=vuedotjs&logoColor=4fc08d" alt="Vue 3.5" />
  <img src="https://img.shields.io/badge/TypeScript-5.6-3178c6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-0f172a?style=for-the-badge&logo=tailwindcss&logoColor=38bdf8" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Supabase-PostgreSQL_%2B_RLS-1c1c1c?style=for-the-badge&logo=supabase&logoColor=3ecf8e" alt="Supabase" />
</p>

<p>
  <a href="#fitur">Fitur</a> ·
  <a href="#arsitektur">Arsitektur</a> ·
  <a href="#keamanan">Keamanan</a> ·
  <a href="#mulai-cepat">Mulai Cepat</a> ·
  <a href="#perintah">Perintah</a> ·
  <a href="#pengujian">Pengujian</a> ·
  <a href="#deploy">Deploy</a>
</p>

</div>

---

> [!NOTE]
> **Prinsip Arsitektur — *Thin Client, Fat RLS*:** seluruh aturan akademik kritis (kelayakan SKS/semester/PDK/registrasi, hari pengajuan, batas kata dinamis, transisi status, pencegahan duplikasi judul per periode, dan pemisahan peran) ditegakkan langsung di **PostgreSQL** melalui *Row Level Security*, trigger, dan `SECURITY DEFINER` RPC — klien selalu diperlakukan tak-tepercaya.

| Indikator Sistem | Status Terkini |
| :--- | :--- |
| **Aplikasi Produksi** | [pengajuskripsiuncp.vercel.app](https://pengajuskripsiuncp.vercel.app) · Header OWASP + CSP aktif |
| **Skema & Backend** | `41` migrasi SQL ([`0001`–`0041`](supabase/migrations/)) · `5` Edge Functions Deno ([`supabase/functions/`](supabase/functions/)) |
| **Pengujian Otomatis** | `37` file / `182` unit test (Vitest) · `4` file / `16` skenario E2E lintas peran ([`e2e/`](e2e/)) |
| **PWA & Offline** | Workbox (`73` entri precache) · Draf IndexedDB (Dexie 4) · Web Push + in-app fallback |

---

<a id="fitur"></a>
## ✨ Fitur Utama

<table>
  <thead>
    <tr>
      <th width="18%">Peran</th>
      <th>Kemampuan Utama</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>🎓 Mahasiswa</strong></td>
      <td>
        • <strong>Onboarding akademik terpadu</strong> di <code>/lengkapi-profil</code> — semua pendaftar baru (Google OAuth maupun NIM + sandi) wajib memilih <strong>Konsentrasi</strong> &amp; <strong>Angkatan</strong> satu kali.<br/>
        • <strong>Dasbor kelayakan dinamis</strong> mengikuti aturan aktif Admin (SKS, semester, PDK, registrasi/impor pembayaran) dan jadwal hari pengajuan.<br/>
        • <strong>Formulir offline-first</strong> (Dexie/IndexedDB) dengan sinkronisasi otomatis saat daring, deteksi konflik versi server, validasi jumlah kata dinamis, serta referensi sitasi atau tautan PDF publik terverifikasi.<br/>
        • <strong>Panduan penulisan PDF</strong> (tampil selalu maupun pasca-persetujuan) dan cetak <strong>Lampiran 1 &amp; Lampiran 2</strong> (kertas putih &amp; Times New Roman di mode terang maupun gelap).
      </td>
    </tr>
    <tr>
      <td><strong>📋 Kaprodi</strong></td>
      <td>
        • <strong>Antrean tinjauan</strong> terfilter periode aktif dengan informasi NIM, <strong>Angkatan</strong>, dan <strong>Konsentrasi</strong> otomatis dari profil mahasiswa.<br/>
        • <strong>Pemeriksaan kemiripan judul</strong> (<code>get_proposal_title_similarity</code>) terhadap arsip judul disetujui/selesai lintas periode.<br/>
        • <strong>Keputusan judul-saja yang atomik</strong> (<em>Setujui</em>, <em>Revisi</em>, <em>Tolak</em>) melalui RPC <code>decide_proposal</code> dengan pencatatan otomatis ke <code>approval_logs</code> dan notifikasi ke mahasiswa.
      </td>
    </tr>
    <tr>
      <td><strong>⚙️ Admin Prodi</strong></td>
      <td>
        • <strong>10 modul manajemen</strong> dalam satu panel (<code>?tab=</code>): <em>Ringkasan Statistik</em>, <em>Verifikasi Kelayakan</em> (RPC atomik), <em>Impor Pembayaran CSV</em> (dukungan UTF-8 BOM &amp; <code>DD/MM/YYYY</code> + auto-approve), <em>Data Mahasiswa</em> (pencarian &amp; paginasi server), <em>Dosen &amp; Penugasan Pembimbing I/II</em> (dengan indikator beban bimbingan semester berjalan), <em>Jadwal &amp; Periode Akademik</em>, <em>Kriteria Kelayakan</em>, <em>Penyusun Formulir &amp; Tema Penelitian</em> (drag-and-drop), <em>Panduan Penulisan PDF</em> (maks. 10 MB), dan <em>Notifikasi &amp; Pengingat Terjadwal</em>.
      </td>
    </tr>
    <tr>
      <td><strong>🔔 Lintas Peran</strong></td>
      <td>
        • Pusat notifikasi in-app + <strong>Web Push</strong> (<code>public/push-sw.js</code>) dengan degradasi aman bila VAPID belum dikonfigurasi.<br/>
        • <strong>Ganti kata sandi aman</strong>: verifikasi OTP email 6-digit untuk akun email/Google, dan verifikasi kata sandi saat ini untuk akun NIM sintetis (<code>@student.uncp.ac.id</code>).<br/>
        • <strong>PWA installable</strong> (native prompt Android/Chrome &amp; panduan Share-sheet iOS) serta tema <strong>Terang / Gelap / Sistem</strong> tanpa FOUC.
      </td>
    </tr>
  </tbody>
</table>

---

<a id="arsitektur"></a>
## 🏗️ Arsitektur & Alur Status

### Topologi Sistem

```mermaid
flowchart LR
    subgraph Client["📱 PWA Client — Vue 3 + Vite 6"]
        Views["Views per Peran"]
        Stores["Pinia Stores & Composables"]
        Dexie[("Dexie 4 · IndexedDB")]
        SW["Workbox SW + push-sw.js"]
    end

    subgraph Hosting["▲ Vercel"]
        Edge["Static Assets + OWASP Headers & CSP"]
    end

    subgraph Backend["☁️ Supabase"]
        Auth["Auth · Google OAuth & NIM"]
        PG[("PostgreSQL + RLS & RPCs")]
        Storage["Storage · guides & references"]
        Fn["Deno Edge Functions (5)"]
    end

    Edge --> Client
    Views --> Stores
    Stores --> Dexie
    Views --> SW
    Client <-->|"HTTPS · JWT"| Auth
    Client <-->|"PostgREST · RPC"| PG
    Client -->|"Signed / Public URL"| Storage
    Client -->|"Invoke"| Fn
    Fn -->|"Web Push"| SW
```

### Siklus Status Pengajuan

```mermaid
stateDiagram-v2
    direction LR
    [*] --> draft: "Simpan draf (offline / online)"
    draft --> submitted: "Kirim — lolos kelayakan, hari aktif & referensi"
    submitted --> approved: "Kaprodi setujui judul"
    submitted --> revision_required: "Kaprodi minta revisi"
    submitted --> rejected: "Kaprodi tolak judul"
    revision_required --> submitted: "Mahasiswa kirim revisi pada draf sama"
    approved --> completed: "Admin tetapkan Pembimbing I & II"
    completed --> approved: "Admin kosongkan Pembimbing II"
    rejected --> [*]
```

---

## 🛠️ Tech Stack

| Lapisan | Teknologi | Peran |
| :--- | :--- | :--- |
| **Runtime & Package Manager** | **Bun** `1.x` | Lockfile & eksekusi skrip cepat *(Bun only)* |
| **Frontend & Build** | **Vue** `3.5` (`<script setup lang="ts">`) · **Vite** `6` · **TypeScript** `5.6` | SPA modular dengan code-splitting per rute |
| **Styling & UI** | **Tailwind CSS** `v4` (CSS-first `@theme`) · **Headless UI** · **Lucide** | Token adaptif terang/gelap & kontrol aksesibel |
| **State, Routing & Validasi** | **Pinia** `2` · **Vue Router** `4` · **VeeValidate** `4` + **Zod** `3` | State reaktif, role guards, validasi formulir |
| **Offline & PWA** | **vite-plugin-pwa** (Workbox) · **Dexie** `4` | Precache app shell, draf lokal & sinkronisasi |
| **Backend** | **Supabase** (PostgreSQL + RLS, Auth, Storage, Deno Edge Functions) | Otoritas aturan bisnis, auth, storage, Web Push |
| **Pengujian** | **Vitest** `2` + **Vue Test Utils** · **`e2e-inc/e2e`** (`@e2e-dev/web`) · **pgTAP** | Unit test, E2E browser lintas peran, uji SQL |
| **Hosting** | **Vercel** ([`vercel.json`](vercel.json)) | Deploy otomatis dari `main` + header keamanan |

---

<a id="keamanan"></a>
## 🛡️ Keamanan & Integritas Data

- **Pemisahan Peran Tegas:** Kaprodi hanya memutuskan judul (`decide_proposal` dengan `FOR UPDATE`); Admin hanya mengelola penugasan pembimbing (`assign_proposal_supervisors`) dan tidak pernah diarahkan ke layar Kaprodi.
- **Integritas Identitas (`1 NIM ↔ 1 Akun ↔ maks. 1 Gmail`):** pendaftar publik selalu berstatus `student` (promosi staf hanya via `service_role` CLI), lookup NIM anonim hanya mengembalikan email tersensor, dan akun OAuth *ghost* yang batal mendaftar dibersihkan otomatis oleh `delete-ghost-user`.
- **RLS & Privilege Ketat:** seluruh tabel mengaktifkan RLS (`TO authenticated` + `(select auth.uid())`), fungsi internal dicabut dari `anon`/`PUBLIC` (hanya `check_nim_available` & `get_nim_registration_info` yang anon-callable), serta bucket `guides` membatasi unggahan ke PDF maks. 10 MB.
- **Proteksi Perangkat Bersama & Browser:** cache Workbox `supabase-api` sengaja ditiadakan dan dibersihkan saat logout agar PII tidak bocor antar pengguna; [`vercel.json`](vercel.json) menerapkan `CSP`, `HSTS`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, dan `Permissions-Policy`.
- **Edge Functions Terproteksi:** shared CORS allowlist, sanitasi galat `500`, perbandingan `x-cron-secret` *constant-time*, klaim eksekusi cron atomik, serta verifikasi PDF publik aman SSRF di `verify-reference-pdf`.

---

<a id="mulai-cepat"></a>
## 🚀 Mulai Cepat

### Prasyarat

- **Git** `≥ 2.x` dan **Bun** `≥ 1.1` *(gunakan Bun saja — jangan `npm`/`yarn`/`pnpm`)*
- Akun **Supabase** (database, Auth, Storage, Edge Functions) dan opsional **Vercel** + **Google OAuth**

### Menjalankan di Lokal

```bash
git clone https://github.com/Shylv24/pengajuan-judul-skripsi-informatika-uncp-pwa.git
cd pengajuan-judul-skripsi-informatika-uncp-pwa
cp .env.example .env.local    # isi VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY
bun install
bun run dev                   # http://localhost:5173
```

### Variabel Lingkungan ([`.env.example`](.env.example))

| Variabel | Wajib | Keterangan |
| :--- | :---: | :--- |
| `VITE_SUPABASE_URL` | Ya | Project URL dari **Supabase Dashboard → Settings → API** |
| `VITE_SUPABASE_ANON_KEY` | Ya | Anon/public key dari proyek Supabase yang sama |
| `VITE_STAFF_LOGIN_PATH` | Opsional | Segmen URL portal staf (default: `portal-staf` → `/portal-staf`) |
| `VITE_VAPID_PUBLIC_KEY` | Opsional | Kunci publik Web Push; bila kosong, toggle push disembunyikan & notifikasi tetap in-app |
| `SUPABASE_SERVICE_ROLE_KEY` | CLI saja | Hanya untuk `bun run superadmin` / `bun run db:clean` — **jangan pernah pakai awalan `VITE_`** |

> [!WARNING]
> Jangan pernah meng-commit `.env.local` atau kunci rahasia lainnya ke Git.

<details>
<summary><strong>📘 Setup Lengkap dari Nol (Database 0001–0041, Staf, OAuth, Edge Functions, Vercel)</strong></summary>

#### 1. Terapkan 41 Migrasi Database

```bash
bunx supabase@3.2.0 login
bunx supabase@3.2.0 link --project-ref PROJECT_REF
bunx supabase@3.2.0 db push --remote=PROJECT_REF --dry-run
bunx supabase@3.2.0 db push --remote=PROJECT_REF
bunx supabase@3.2.0 migration list --remote=PROJECT_REF
```

> **Tip jaringan Windows:** jika koneksi pooler timeout pada DNS bawaan, tambahkan `--dns-resolver https`.

#### 2. Buat Akun Staf (Admin & Kaprodi)

```bash
bun run superadmin
```

Gunakan menu interaktif untuk menambah/menghapus akun Admin & Kaprodi, mengelola maintenance mode portal staf, atau mengecek integritas identitas akun.

#### 3. Konfigurasi Supabase Auth & Google OAuth

Di **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL:** `https://pengajuskripsiuncp.vercel.app` (atau `http://localhost:5173` saat dev)
- **Redirect URLs:** `https://pengajuskripsiuncp.vercel.app/**` dan `http://localhost:5173/**`
- **Google OAuth (opsional):** aktifkan provider Google dan daftarkan `https://<PROJECT_REF>.supabase.co/auth/v1/callback` di Google Cloud Console.
- **Template Reset Password:** pastikan menyertakan token OTP 6-digit (`{{ .Token }}`).

#### 4. Deploy 5 Edge Functions & Web Push

```bash
# Opsional: buat pasangan kunci VAPID baru
bun run setup:push

# Deploy Edge Functions (sertakan --no-verify-jwt khusus untuk notification-dispatch)
bunx supabase@3.2.0 functions deploy delete-ghost-user push-notify push-diag verify-reference-pdf --remote=PROJECT_REF --use-api
bunx supabase@3.2.0 functions deploy notification-dispatch --remote=PROJECT_REF --use-api --no-verify-jwt
```

Simpan `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, dan `NOTIFICATION_CRON_SECRET` di **Supabase Edge Function Secrets**.

#### 5. Uji Build PWA & Deploy Vercel

```bash
bun run build
bun run preview    # http://localhost:4173 (Service Worker aktif di mode preview/produksi)
```

Di Vercel, impor repo ini, atur Production Branch ke `main`, isi variabel `VITE_*`, lalu push ke `main` (pengaturan build & header keamanan sudah otomatis di [`vercel.json`](vercel.json)).

</details>

<details>
<summary><strong>🔄 Skenario Migrasi (Perangkat Baru · Supabase Baru · Vercel Baru)</strong></summary>

```mermaid
flowchart TD
    START{"Mau pindah ke mana?"} --> A["💻 Perangkat Baru"]
    START --> B["🗄️ Project Supabase Baru"]
    START --> C["▲ Project Vercel Baru"]
    A --> A1["git clone + bun install"] --> A2["Salin .env.local lama"] --> DONE["✅ Siap dipakai"]
    B --> B1["db push 0001–0041"] --> B2["Auth URL + Google OAuth"] --> B3["bun run superadmin"] --> B4["Secrets + Deploy 5 Edge Functions"] --> DONE
    C --> C1["Import repo + set VITE_*"] --> C2["Perbarui Site & Redirect URL Supabase"] --> DONE
```

</details>

---

## 🧭 Rute Aplikasi & Modul

<details>
<summary><strong>Lihat seluruh rute utama & 10 tab Panel Admin</strong></summary>

| Path | Peran | Fungsi |
| :--- | :--- | :--- |
| `/login` · `/register` | Publik | Login & pendaftaran mahasiswa (Google OAuth / NIM + kata sandi) |
| `/auth/callback` | Publik | Callback OAuth Google & penautan Gmail (`?link=1`) |
| `/lengkapi-profil` | Mahasiswa | Onboarding wajib Konsentrasi & Angkatan (semua metode daftar) |
| `/portal-staf` *(konfigurabel)* | Publik (`noindex`) | Portal login khusus Kaprodi & Admin |
| `/beranda` | Auth | Pengarah otomatis ke dashboard sesuai peran |
| `/mahasiswa` | Mahasiswa | Beranda kelayakan, langkah berikutnya, draf, & panduan penulisan |
| `/mahasiswa/pengajuan` | Mahasiswa | Daftar pengajuan berjalan & riwayat |
| `/mahasiswa/proposal/:clientId` | Mahasiswa | Formulir pengajuan judul (mode fokus + autosave offline) |
| `/kaprodi` · `/kaprodi/proposal/:id` | Kaprodi | Antrean tinjauan, kemiripan judul, & keputusan judul-saja |
| `/admin?tab=...` | Admin | 10 tab: `overview`, `verification`, `payments`, `students`, `supervisors`, `schedules`, `rules`, `form`, `guides`, `notifications` |
| `/notifikasi` · `/profil` | Semua (Auth) | Pusat notifikasi, profil, tema tampilan, push toggle, ganti sandi |
| `/lampiran-1/:id` · `/lampiran/:id` | Mahasiswa, Kaprodi | Tampilan cetak resmi Lampiran 1 & Lampiran 2 (Form Judul) |

</details>

---

<a id="perintah"></a>
## ⚙️ Perintah CLI

| Perintah | Fungsi |
| :--- | :--- |
| `bun run dev` | Menjalankan dev server Vite (`http://localhost:5173`) |
| `bun run build` | Typecheck (`vue-tsc --noEmit`) + build produksi + Workbox SW (`dist/sw.js`) |
| `bun run preview` | Preview build produksi (`http://localhost:4173`) untuk uji PWA & offline |
| `bun run lint` | Menjalankan ESLint flat config pada seluruh sumber `.ts` & `.vue` |
| `bun run typecheck` | Pemeriksaan tipe TypeScript (`vue-tsc --noEmit`) |
| `bun run test` | Menjalankan seluruh unit & component test Vitest |
| `bun run test:watch` | Mode watch Vitest saat pengembangan |
| `bun run test:e2e` | Menjalankan suite E2E browser `e2e-inc/e2e` + `@e2e-dev/web` |
| `bun run test:db` | Uji konektivitas & kontrak dasar database Supabase |
| `bun run test:smoke` | Smoke test alur API end-to-end terhadap proyek Supabase target |
| `bun run setup:push` | Membuat pasangan kunci VAPID Web Push baru |
| `bun run verify:push` | Memeriksa konfigurasi Web Push & Edge Function |
| `bun run verify:production` | Memverifikasi VAPID publik pada bundel produksi |
| `bun run superadmin` / `bun run db:clean` | Superadmin CLI Control Center (akun staf, maintenance, integritas akun) |
| `bun run deploy:vercel` | Deploy manual ke produksi Vercel via CLI |

---

## 📁 Struktur Proyek

```text
pengajuan-judul-skripsi-informatika-uncp-pwa/
├── src/
│   ├── features/         # Vertical slices: auth, proposals, kaprodi, admin, notifications, profile
│   ├── components/       # Shared UI: AppShell, AppButton, AppDialog, AppSelect, PwaPrompt, nav
│   ├── layouts/          # TabShellLayout (navigasi persisten + keep-alive tab)
│   ├── composables/      # useEligibility, useOfflineSync, usePwaInstallPrompt, useShellChrome, …
│   ├── stores/           # Pinia: auth, theme, pwa, sync, notifications, studentProposals, nav
│   ├── lib/
│   │   ├── supabase/     # Satu-satunya akses Supabase dari UI (typed services & RPC wrappers)
│   │   └── *.ts          # Dexie drafts, formValidation, wordCount, push, pwaInstall, nimAuth
│   ├── router/           # Vue Router 4 + role & onboarding guards
│   └── style.css         # Tailwind CSS v4 @theme tokens (terang & gelap)
├── supabase/
│   ├── migrations/       # 41 migrasi SQL append-only (0001–0041)
│   ├── functions/        # 5 Edge Functions + _shared/cors.ts
│   └── tests/            # pgTAP regression & security invariant tests
├── e2e/                  # Suite E2E browser lintas peran (e2e-inc/e2e + @e2e-dev/web)
├── public/               # push-sw.js, logo UNCP, ikon PWA, robots.txt
├── scripts/              # 7 utilitas CLI (superadmin, smoke, db, push, security verifier)
├── vercel.json           # Build config, SPA rewrite, & 6 header keamanan OWASP
└── e2e.config.ts         # Konfigurasi runner e2e (Chromium, id-ID, Asia/Makassar)
```

---

<a id="pengujian"></a>
## 🧪 Pengujian

```bash
# Inner & Outer Loop (unit test + lint + typecheck)
bun run typecheck && bun run lint && bun run test

# Build PWA + E2E Browser (e2e-inc/e2e + @e2e-dev/web)
bun run build && bun run test:e2e
```

- **Unit & Component Tests (`37` file · `182` tes):** mencakup kelayakan (`useEligibility`), validasi field opsional & batas kata (`formValidation`), router guards, onboarding akademik, antrean verifikasi & penugasan Admin, tampilan Kaprodi, parser CSV pembayaran (`payments`), panduan penulisan (`writingGuides`), sinkronisasi offline (`sync`), tema, dan PWA install.
- **Browser E2E Tests (`4` file · `16` skenario di [`e2e/`](e2e/)):** berjalan otomatis terhadap build produksi lokal (`vite preview`) menggunakan Chromium dengan fixture Supabase deterministik — mencakup auth & onboarding terpadu (NIM + Google ghost + portal staf), alur mahasiswa (panduan, validasi form, Lampiran 2, profil & ganti sandi NIM, notifikasi), tinjauan Kaprodi, serta verifikasi, penugasan pembimbing, validasi aturan, dan impor CSV Admin.

> [!TIP]
> **Pengguna Windows:**
> - Jika Vitest menemui error worker (`EUNKNOWN, uv_spawn` / `EPERM`), jalankan `bunx vitest run --no-file-parallelism`.
> - Jika `bun run build` (Workbox) atau `bun run test:e2e` (Playwright) gagal `EPERM` pada folder `TEMP` sistem, arahkan sementara `TEMP` & `TMP` ke folder kerja yang writable seperti `node_modules\.cache\e2e-tmp`.

---

<a id="deploy"></a>
## 🚀 Deploy Produksi

- **Frontend (Vercel):** push ke branch `main` memicu build otomatis (`bun install` → `bun run build` → `dist/`) lengkap dengan header keamanan OWASP dan SPA fallback di [`vercel.json`](vercel.json).
- **Backend (Supabase):** jalankan `db push --remote=<PROJECT_REF> --dry-run` sebelum `db push --remote=<PROJECT_REF>`, lalu deploy Edge Functions dengan `--use-api` (`--no-verify-jwt` khusus `notification-dispatch`).

---

## 📚 Kontrak Dokumentasi Repositori

| Dokumen | Fokus |
| :--- | :--- |
| 🤖 [`AGENTS.md`](AGENTS.md) | Aturan operasional, lock versi, perintah verifikasi, firewall, & footgun |
| 🏛️ [`ARCHITECTURE.md`](ARCHITECTURE.md) | Topologi sistem, peta modul, dependency firewall, & ADR |
| 📋 [`PRD.md`](PRD.md) | Spesifikasi kebutuhan `REQ-*`, kontrak tabel/RPC, edge cases, & NFR |
| 🎨 [`DESIGN.md`](DESIGN.md) | Kontrak desain visual, palet token, aksesibilitas, mode gelap, & cetak |
| ✅ [`TASKS.md`](TASKS.md) | Status milestone, catatan handoff sesi, & log anti-regresi |

> [!NOTE]
> Folder `docs/` (naskah skripsi, diagram lokal, arsip tangkapan layar, dan catatan internal) diabaikan lewat [`.gitignore`](.gitignore) agar tetap tersimpan aman di perangkat lokal tanpa ikut ter-commit ke repositori.

---

<div align="center">
  <sub>Proyek Skripsi Program Studi Informatika — Universitas Cokroaminoto Palopo · Penggunaan Akademik</sub>
</div>
