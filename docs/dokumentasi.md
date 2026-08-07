---
judul: "Dokumentasi Teknis Sistem Pengajuan Judul Skripsi Berbasis Progressive Web App"
subjudul: "Cetak Biru Arsitektur, Perancangan, dan Panduan Pengembangan"
institusi: "Program Studi Informatika, Universitas Cokroaminoto Palopo (UNCP)"
penyusun: "Agung Prasetyo"
status: living-document
versi: "1.7.0"
selaras_dengan_kode: "2026-08-07"
dokumen_terkait: [README.md, AGENTS.md, PLANNING.md, DESIGN.md, DEPLOY.md, REVIEW.md]
url_produksi: "https://pengajuskripsiuncp.vercel.app"
---

# Dokumentasi Teknis Sistem Pengajuan Judul Skripsi (PWA)

> **Sifat dokumen.** Berkas ini adalah *living document* — dokumen hidup yang berkembang bersama basis kode. Ia disusun dalam gaya penulisan ilmiah (skripsi/jurnal) sekaligus berfungsi sebagai **cetak biru tunggal** yang cukup lengkap untuk dijadikan rujukan oleh pengembang manusia maupun agen AI, tanpa perlu membaca seluruh berkas kode dan dokumentasi lain terlebih dahulu.
>
> **Hierarki dokumen.** Seluruh dokumentasi markdown berada di folder `docs/`. `dokumentasi.md` (dokumen ini) merangkum dan menautkan seluruh dokumen kontrak: `docs/PLANNING.md` (rencana & keputusan arsitektur), `AGENTS.md` (aturan operasional agen & perintah — satu-satunya dokumen, selain `README.md`, yang tetap di root repo), `docs/DESIGN.md` (sistem desain UI), `docs/DEPLOY.md` (operasional rilis), `docs/REVIEW.md` (log tinjauan). Bila terjadi konflik, dokumen spesifik tersebut adalah sumber kebenaran untuk domainnya masing-masing; dokumen ini menjaga konsistensi lintas-domain.

---

## Abstrak

Mahasiswa Program Studi Informatika Universitas Cokroaminoto Palopo mengajukan judul skripsi melalui alur manual berbasis cetak formulir (Lampiran 1 & 2) yang diisi tangan dan diserahkan langsung kepada Ketua Program Studi (Kaprodi). Alur ini menimbulkan antrean yang tidak menentu, biaya cetak dan perjalanan, ketiadaan pelacakan status, serta arsip fisik yang rapuh. Penelitian ini merancang dan membangun sebuah **Progressive Web App (PWA)** *mobile-first* dan *offline-first* yang menggantikan alur kertas dengan formulir digital terstruktur yang selaras dengan template resmi. Sistem menekankan pengisian **Temuan Masalah** (≥ 300 kata) dan **Usulan Solusi** (≥ 200 kata), unggah referensi jurnal, verifikasi kelayakan, serta persetujuan Kaprodi secara asinkron dengan notifikasi *Web Push*. Arsitektur menganut pola *thin client, fat RLS*: seluruh aturan bisnis dan keamanan ditegakkan pada lapisan basis data (PostgreSQL + Row Level Security) melalui Supabase, sementara klien memperlakukan dirinya sebagai pihak tak-tepercaya. Kata kunci: *progressive web app, offline-first, row level security, Supabase, Vue 3, thesis proposal submission*.

---

## Daftar Isi

- [BAB I — Pendahuluan](#bab-i--pendahuluan)
- [BAB II — Landasan Teknologi](#bab-ii--landasan-teknologi)
- [BAB III — Arsitektur Sistem](#bab-iii--arsitektur-sistem)
- [BAB IV — Model Data & Keamanan](#bab-iv--model-data--keamanan)
- [BAB V — Alur Fungsional](#bab-v--alur-fungsional)
- [BAB VI — Sistem Desain Antarmuka](#bab-vi--sistem-desain-antarmuka)
- [BAB VII — PWA & Kapabilitas Offline](#bab-vii--pwa--kapabilitas-offline)
- [BAB VIII — Performa & Skalabilitas](#bab-viii--performa--skalabilitas)
- [BAB IX — Pengujian & Penjaminan Mutu](#bab-ix--pengujian--penjaminan-mutu)
- [BAB X — Deployment & Operasional](#bab-x--deployment--operasional)
- [BAB XI — Konvensi & Panduan Pengembangan](#bab-xi--konvensi--panduan-pengembangan)
- [Lampiran A — Peta Rute](#lampiran-a--peta-rute)
- [Lampiran B — Peta Modul](#lampiran-b--peta-modul)
- [Lampiran C — Ringkasan ADR](#lampiran-c--ringkasan-adr)
- [Lampiran D — Glosarium](#lampiran-d--glosarium)
- [Lampiran E — Protokol Pemeliharaan Dokumen](#lampiran-e--protokol-pemeliharaan-dokumen)

---

## BAB I — Pendahuluan

### 1.1 Latar Belakang

Proses pengajuan judul skripsi di Prodi Informatika Universitas Cokroaminoto Palopo masih bertumpu pada berkas cetak yang diisi manual dan diserahkan secara tatap muka. Konsekuensinya: (a) antrean fisik yang tidak dapat diprediksi; (b) pemborosan biaya cetak dan transportasi; (c) status pengajuan tidak transparan bagi mahasiswa; (d) arsip rentan hilang/rusak; serta (e) rekapitulasi oleh staf akademik rawan kesalahan manusia. Digitalisasi alur ini menjadi kebutuhan untuk meningkatkan efisiensi, transparansi, dan keterlacakan.

### 1.2 Rumusan Masalah

1. Bagaimana merancang sistem pengajuan judul skripsi digital yang selaras dengan template resmi (Lampiran 1 & 2) namun tetap fleksibel terhadap perubahan formulir?
2. Bagaimana menjamin integritas aturan kelayakan dan transisi status pengajuan meskipun klien tidak tepercaya?
3. Bagaimana menghadirkan pengalaman *mobile-first* yang tetap berfungsi pada koneksi tidak stabil (offline-first) dengan biaya kuota rendah?

### 1.3 Tujuan

Membangun PWA yang: (a) mendigitalkan formulir Lampiran 1 secara terstruktur dan dapat dikonfigurasi admin; (b) menegakkan kelayakan dan alur persetujuan pada lapisan basis data; (c) menyediakan penyimpanan draf offline yang tahan kehilangan koneksi; (d) memberi notifikasi status secara asinkron; (e) mengekspor Lampiran 2 (Form Judul) setelah disetujui.

### 1.4 Batasan Penelitian (Scope Boundary)

Sistem ini adalah **platform pengajuan judul skripsi saja**, bukan alat siklus-hidup skripsi lengkap.

**Termasuk lingkup (v1):**
- Autentikasi berbasis peran: `student`, `kaprodi`, `admin` (tiga peran, tanpa login dosen).
- Registrasi/login mahasiswa via **NIM** (email sintetis `{nim}@student.uncp.ac.id`) dan **Google OAuth** opsional (1 NIM ↔ 1 Gmail); staf memakai email + kata sandi.
- Verifikasi kelayakan manual oleh admin (SKS/semester/PDK/registrasi/konsentrasi/angkatan).
- Formulir digital cerminan Lampiran 1, termasuk field dinamis (`form_fields` / `extra_answers`).
- Gerbang kelayakan sebelum submit + pembatasan hari pengajuan (day-of-week).
- Alur: draft → submit → review Kaprodi → approve / revisi / reject.
- Penugasan Pembimbing I & II oleh **Admin** setelah judul disetujui (visibilitas beban bimbingan untuk pembagian adil — **tanpa** hard quota / login dosen).
- Daftar referensi jurnal (≥ 5) + unggah berkas per referensi.
- Draf offline (IndexedDB) + sinkronisasi via event `online` / `visibilitychange` (universal; termasuk iOS).
- Notifikasi Web Push via Supabase Edge Functions.
- Ekspor Lampiran 2 setelah disetujui; log audit tindakan Kaprodi.

**Non-tujuan (eksplisit):** integrasi SIAKAD/ERP kampus; aplikasi native (App/Play Store); chat real-time mahasiswa–dosen; tanda tangan digital legal; multi-fakultas/prodi; deteksi plagiarisme/AI; manajemen kuota bimbingan; monitoring bab/sidang; login/dashboard dosen; penugasan pembimbing otomatis algoritmik.

### 1.5 Manfaat

Bagi mahasiswa: pengajuan dan pelacakan dari ponsel kapan saja. Bagi Kaprodi: peninjauan asinkron dengan notifikasi. Bagi admin/prodi: rekap dan arsip digital yang terlacak dan tersimpan aman.

---

## BAB II — Landasan Teknologi

### 2.1 Ringkasan Tumpukan Teknologi (Tech Stack)

| Lapisan | Pilihan | Versi | Justifikasi (alternatif ditolak) |
|---|---|---|---|
| Runtime & package manager | **Bun** | 1.x | Instalasi & skrip cepat; Node.js ditolak (DX lebih lambat untuk proyek solo) |
| Build tool | **Vite** | 6.x | HMR cepat, bundel teroptimasi; webpack ditolak (lebih lambat) |
| Bahasa | **TypeScript** | 5.x | Keamanan tipe untuk kontrak auth/RLS; JS polos ditolak |
| Framework UI | **Vue 3** (`<script setup>`) | 3.5.x | Ringan, Composition API; React ditolak (ekosistem lebih berat untuk solo dev) |
| Router | **Vue Router** | 4.x | Role guard multi-peran |
| State | **Pinia** | 2.x | Sesi auth + antrean offline |
| CSS | **Tailwind CSS** | 4.x | Utility mobile-first; Bootstrap ditolak (lebih berat) |
| Plugin Tailwind | `@tailwindcss/forms`, `@tailwindcss/typography` | — | Konsistensi form; `prose` untuk teks panjang |
| Primitif UI | `@headlessui/vue` | 1.7.x | Modal/menu aksesibel tanpa CSS berlebih |
| Ikon | `lucide-vue-next` | 0.454.x | SVG tree-shakeable |
| Backend (BaaS) | **Supabase** (PostgreSQL) | 2.x | Auth + RLS + Storage dalam satu; Firebase ditolak (RLS/relasional lemah) |
| Serverless | **Supabase Edge Functions** | Deno | Pemicu push; server Express terpisah ditolak (berlebihan) |
| PWA | `vite-plugin-pwa` + Workbox | 0.21.x | Generasi SW standar industri |
| Offline storage | **Dexie.js** | 4.x | Pembungkus IndexedDB |
| Validasi form | **VeeValidate + Zod** | 4.x / 3.x | Hitung kata, field wajib |
| Pengujian | **Vitest + @vue/test-utils** | 2.x | Unit/komponen selaras Vite |
| Hosting frontend | **Vercel** | — | Hosting statis + SPA rewrite |

Sumber otoritatif versi: `package.json`. Palet warna: [Color Hunt `#FFBF00 #FFF78D #467235 #283F24`](https://colorhunt.co/palette/ffbf00fff78d467235283f24).

### 2.2 Prinsip Rekayasa

1. **Thin client, fat RLS.** Kelayakan dan transisi status ditegakkan di PostgreSQL; klien tidak tepercaya.
2. **Offline-first.** Draf tidak boleh hilang saat sinyal terputus di tengah pengisian teks panjang.
3. **Offline-safe sync.** Replay draf via `online` + `visibilitychange` (universal, termasuk iOS). Tidak mendaftarkan Background Sync tanpa handler SW.
4. **Penulisan idempoten offline.** Setiap draf membawa UUID (`client_id`) untuk mencegah duplikasi baris saat replay.
5. **Monolit BaaS.** Supabase mencakup auth, DB, storage, serverless — tanpa backend Node terpisah untuk lingkup skripsi.

---

## BAB III — Arsitektur Sistem

### 3.1 Gambaran Umum

```
[Klien PWA — Vue 3]
  ├── Views (dashboard per peran, formulir pengajuan)
  ├── Pinia (auth, draft, antrean sinkronisasi)
  ├── IndexedDB via Dexie (draf offline + mutasi tertunda)
  └── Service Worker (Workbox via vite-plugin-pwa)
         │  HTTPS
         ▼
[Supabase]
  ├── Auth (NIM/password mahasiswa; email untuk staf)
  ├── PostgreSQL + RLS (seluruh aturan bisnis)
  ├── Storage (PDF referensi jurnal)
  └── Edge Functions (Deno — Web Push saat perubahan status)
```

### 3.2 Aliran Data

**Pola umum:** `View → Pinia/composable → lib/supabase (service) → Supabase (RLS)`. Draf offline: `View → Dexie → antrean sinkronisasi → replay saat online`.

**Aliran utama — mahasiswa submit:**
```
Isi formulir → simpan draf ke IndexedDB (selalu)
  → jika online: upsert ke proposals (status=draft)
  → saat submit: cek kelayakan (klien + RLS) + cek hari pengajuan
  → status=submitted → Edge Function → push ke Kaprodi
  → Kaprodi: approve | revisi | reject (judul saja)
  → jika approve: Admin tetapkan Pembimbing I & II (beban terlihat) → status completed bila keduanya terisi → push ke mahasiswa
```

### 3.3 Struktur Direktori

```
src/
├── features/
│   ├── auth/          # login, register, Google OAuth, sesi, role guard
│   ├── proposals/     # formulir, draf, submit, status, studentNav, cetak Lampiran
│   ├── kaprodi/       # antrean review, approve/revisi/reject, penugasan pembimbing
│   ├── admin/         # jadwal, kelayakan (Kriteria), mahasiswa, dosen, statistik,
│   │                  #   form fields, notifikasi, import pembayaran CSV, panduan PDF
│   ├── notifications/ # pusat notifikasi in-app
│   └── profile/       # pengaturan akun, entri install app
├── layouts/           # TabShellLayout — shell persisten + keep-alive tab
├── components/        # AppShell, BottomNav, sidebars, SidebarAccountNav, PwaPrompt, …
├── composables/       # useEligibility, useOfflineSync, usePwaInstallPrompt,
│                      # useSlidingHighlight, useShellChrome, useStudentProposalFab,
│                      # useMobileKeyboard
├── stores/            # auth, pwa, sync, notifications, studentNav, studentProposals, adminNav
├── lib/
│   ├── supabase/      # klien bertipe + service query (satu-satunya pintu ke Supabase)
│   ├── db.ts          # Dexie (draf offline)
│   ├── proposalAccess.ts  # kepemilikan lampiran
│   └── pwaInstall.ts  # snooze prompt install & deteksi platform
└── router/            # Vue Router + role meta guard

supabase/
├── migrations/        # skema SQL + RLS + performa (0010–0026; academic_periods, NUPTK, stats, role guard, portal, payment import, writing guides, boolean rules)
└── functions/         # Edge Functions (push-notify, notification-dispatch)

scripts/               # smoke/e2e/provisioning (bukan Vitest)
```

### 3.4 Pola Shell & Navigasi

- **Chrome bersama:** `AppShell` (header `sticky top-0 z-30`) + sidebar per peran (`lg+`) + `BottomNav` (mobile).
- **Sidebar desktop:** sticky *in-flow* (bukan overlay fixed); rail `~76px` mengembang ke `240px` saat hover/`focus-within` dan **mendorong** kolom konten + header. Label di-layout penuh 15rem di dalam; lebar luar yang meng-*clip* lalu fade-in.
- **Rute tab** (`/mahasiswa`, `/kaprodi`, `/admin`, `/notifikasi`, `/profil`) memakai `TabShellLayout` + `keep-alive` (state tab dipertahankan tanpa remount).
- **Aksi akun** (Notifikasi / Profil / Keluar) berada di *footer sidebar* via `SidebarAccountNav` — **bukan** di header atas. Header hanya menampilkan judul (+ slot opsional `header-actions`).
- **Mahasiswa:** Notifikasi & Profil tetap di nav utama; footer hanya Keluar (+ FAB bila relevan).
- **Admin:** klik tab sidebar harus `router.push` ke `admin-dashboard` saat meninggalkan Notifikasi/Profil (dashboard ter-*unmount* jika tidak).
- **Detail review** (`/kaprodi/proposal/:id`) dan **cetak Lampiran** (`/lampiran/:id`, `/lampiran-1/:id`) berada **di luar** tab shell; lampiran: peran `student`/`kaprodi` + cek kepemilikan (`canViewProposal`).
- **Form:** `AppSelect.vue` menggantikan `<select>` native; `useMobileKeyboard` menyembunyikan chrome bawah saat mengetik di mobile.

### 3.5 Invarian Arsitektur (jangan diregresi)

1. **Header sticky.** Ancestor header `sticky` tidak boleh memakai `overflow-x: hidden` (memutus `position: sticky`). Gunakan `overflow-x: clip` pada `html`/`body`/root `App.vue`, dan `overflow-x-clip` pada `main` saja.
2. **Kontras aksen amber.** Isian amber (`bg-tertiary-fixed-dim`) selalu dipasangkan dengan `text-on-tertiary-fixed` (cokelat gelap), bukan `text-on-tertiary-container` (kontras rendah — "nyaru").
3. **Pintu tunggal Supabase.** `.vue` tidak pernah mengimpor klien Supabase langsung; selalu melalui `src/lib/supabase/`.

---

## BAB IV — Model Data & Keamanan

### 4.1 Entitas Inti

```
profiles (memperluas auth.users)
  id, role [student|kaprodi|admin]
  nim, full_name, phone, email, google_email
  student_status [reguler|konversi]
  concentration [rpl|jaringan|sig|multimedia|desain_web]
  total_sks, current_semester
  pdk_completed (bool)                    -- lulus Praktek Dunia Kerja (sem 6)
  is_registered_current_semester (bool)

academic_periods          id, label (mis. "Ganjil 2025/2026"), is_current
                          -- menggantikan model per tahun; ganjil/genap dalam satu tahun akademik

eligibility_rules         rule_key, rule_value, is_active
  -- seed: min_sks=130, min_semester=7, require_pdk=true, require_registration=true, use_payment_import=true
  -- rule boolean (require_*/use_*) diperkuat HANYA oleh is_active (migrasi 0026); rule_value tidak lagi dibaca

submission_schedules      academic_period_id, day_of_week (0=Min..6=Sab), is_active

supervisors               id, full_name, nidn, nuptk, bidang, is_active   -- lookup saja: tanpa auth/kuota

payment_records           student_id, academic_period_id, paid_at  -- fakta pembayaran per periode (ADR-008)
payment_imports           -- audit batch import CSV (file_name, row_count, imported_by, created_at)

writing_guides            id, title, description, category [proposal|skripsi|lainnya],
                          file_path (bucket `guides`), visible_after_approval, sort_order, is_active

proposals
  id, client_id (UUID unik — idempotensi offline)
  student_id, academic_period_id
  concentration, research_theme, research_location, proposed_title
  problem_statement        -- min kata dari form_fields
  proposed_solution        -- min kata dari form_fields
  extra_answers (jsonb)    -- field kustom, mis. software_plan
  status [draft|submitted|under_review|revision_required|approved|rejected|completed]
  submission_stage         -- legacy/opsional; UI Kaprodi tidak lagi mengisi
  revision_notes, approved_at, approved_by
  supervisor_1_id, supervisor_2_id (nullable FK → supervisors; Admin setelah Kaprodi approve)
  created_at, updated_at, submitted_at

form_fields               -- bagian Lampiran yang dapat dikonfigurasi admin
  field_key, label, field_type [short_text|long_text|select|references]
  storage_kind [proposal_column|extra], proposal_column, min_words, min_count
  required, sort_order, is_active, is_system, print_on_cover, print_on_attachment

research_themes           -- tema per tahun akademik + konsentrasi (dropdown mahasiswa)
proposal_references       proposal_id, citation_text, sort_order, file_path (Storage)
approval_logs             proposal_id, actor_id, action, notes, created_at
push_subscriptions        user_id, endpoint, p256dh, auth_key
announcements             -- pengumuman admin (terjadwal/manual)
notification_rules        -- aturan otomatis (buka/tutup hari, pengingat verifikasi)
```

### 4.2 Migrasi Basis Data

Skema, RLS, dan seed berada di `supabase/migrations/` dan diterapkan berurutan via `supabase db push`:

| Migrasi | Isi |
|---|---|
| `0001_init.sql` | Skema inti (profiles, proposals, dsb.) |
| `0002_rls.sql` | Kebijakan Row Level Security |
| `0003_seed.sql` | Data awal (aturan kelayakan, jadwal, field sistem) |
| `0004_nim_verification.sql` | Verifikasi & ketersediaan NIM |
| `0005_google_auth.sql` | Dukungan Google OAuth (1 NIM ↔ 1 Gmail) |
| `0006_google_profile_guard.sql` | Guard kelengkapan profil Google |
| `0007_form_fields.sql` | Field formulir dinamis + `extra_answers` |
| `0008_research_themes.sql` | Tema penelitian per tahun/konsentrasi |
| `0009_announcements.sql` | Pengumuman + aturan notifikasi otomatis |
| `0010_perf_indexes_and_stats.sql` | Indeks performa + RPC `admin_dashboard_stats()` + RPC batch reorder |
| `0011_supervisor_load_stats.sql` | Indeks FK pembimbing + RPC `supervisor_load_stats()` (beban Admin) |
| `0012_supervisor_nuptk_bidang.sql` | Kolom `nuptk`, `bidang` wajib pada `supervisors` |
| `0013_academic_periods.sql` | Tabel `academic_periods`; scope proposal & jadwal per periode; RPC `admin_dashboard_stats(uuid)` |
| `0014_fix_set_current_period.sql` | Perbaikan `set_current_academic_period()` (WHERE clause eksplisit) |
| `0015_admin_stats_overload.sql` | Drop overload `admin_dashboard_stats()` tanpa argumen |
| `0016_service_role_role_change.sql` | Bypass `guard_role_change` untuk `service_role` (CLI Superadmin dapat mengubah role) |
| `0017_fix_service_role_guard.sql` | Perbaikan lanjutan guard role untuk pembuatan akun staf via CLI |
| `0018_staff_portal_settings.sql` | Seed pengaturan portal staf (`staff_login_path`, `staff_portal_enabled`) + policy baca publik |
| `0019_supervisor_delete_cascade.sql` | FK pembimbing `ON DELETE SET NULL` saat dosen dihapus |
| `0020_fix_handle_new_user_nim.sql` | Perbaikan trigger `handle_new_user` (restore NIM/phone dari metadata) + backfill profil |
| `0021_perf_and_security.sql` | pg_trgm GIN index pencarian, RPC `search_students`, perbaikan eskalasi role (staf hanya via `service_role`), search_path hardening, revoke anon RPC internal |
| `0022_staff_guards_and_atomic_decision.sql` | Guard kolom update staf (kaprodi: keputusan saja) + RPC `decide_proposal` atomik (update + audit log) |
| `0023_atomic_supervisor_assignment.sql` | RPC `assign_proposal_supervisors` atomik (admin-only; update + audit log satu transaksi) |
| `0024_payment_imports.sql` | Tabel `payment_imports` + `payment_records`; RPC `import_payments(jsonb, uuid, text)` SECURITY DEFINER (upsert, flip registrasi, auto-approve verifikasi tertunda); rule `use_payment_import`; `check_student_eligibility` prefer `payment_records` (ADR-008) |
| `0025_writing_guides.sql` | Tabel `writing_guides` + bucket Storage publik `guides` + RLS `storage.objects` (baca publik, tulis admin via `is_admin()`) (ADR-009) |
| `0026_boolean_rules_by_is_active.sql` | Penyederhanaan rule boolean: `require_pdk`/`require_registration`/`use_payment_import` diperkuat hanya oleh `is_active`; normalisasi `rule_value`; `check_student_eligibility` tidak lagi membaca `rule_value` boolean |

> **Catatan operasional.** Migrasi `0010`–`0026` wajib diterapkan di remote agar RPC statistik, periode akademik, indeks, fitur CLI Superadmin & maintenance mode, FK pembimbing, pencarian trgm, keputusan atomik, pipeline import pembayaran, bucket panduan, dan penyederhanaan rule aktif; tanpanya UI tetap jalan lewat *fallback* client-side namun lebih lambat pada data besar dan sebagian fitur (aktifkan semester, hapus dosen, portal staf, search period, import CSV, unggah panduan, kriteria nonaktif) bisa gagal.

### 4.3 Invarian Bisnis (Business Invariants)

1. **Satu pipeline aktif** per mahasiswa per **periode akademik** (`academic_period_id`) — status `draft`, `submitted`, `under_review`, atau `revision_required` dihitung aktif; maksimum satu pada satu waktu per periode.
2. **`rejected`** → proposal diarsipkan (riwayat *read-only*); mahasiswa boleh memulai proposal **baru** bila masih layak.
3. **`revision_required`** → mahasiswa mengedit **record yang sama** (tanpa duplikasi).
4. **`approved` → `completed`** → setelah Admin menetapkan Pembimbing I & II; tidak ada pengajuan kedua di **periode akademik** yang sama kecuali direset Kaprodi/admin (kasus tepi — admin saja).
5. **`submitted`** hanya bila aturan kelayakan lolos **dan** hari saat ini termasuk `submission_schedules` untuk semester berjalan.
6. **`pdk_completed`** harus `true` (mahasiswa telah lulus Praktek Dunia Kerja, semester 6).
7. **Transisi status** yang diizinkan: `draft→submitted→under_review→{approved|revision_required|rejected}`; `revision_required→draft`; `approved→completed` setelah penetapan pembimbing.

### 4.4 Aturan Kelayakan (seed v1)

| Aturan | Nilai | Toggle |
|---|---|---|
| `min_sks` | 130 | aktif/nonaktif + input nilai |
| `min_semester` | 7 | aktif/nonaktif + input nilai |
| `require_pdk` | true (lulus Praktek Dunia Kerja) | **hanya** `is_active` (0026) |
| `require_registration` | true (registrasi semester aktif) | **hanya** `is_active` (0026) |
| `use_payment_import` | true — `payment_records` jadi sumber kebenaran registrasi periode berjalan, fallback ke flag manual | **hanya** `is_active` (0026) |
| `min_ipk` | tidak ada | — |

Semantik `is_active` (tab **Kriteria** — `AdminRules.vue`): rule nonaktif di-*omit* dari checklist mahasiswa (`buildChecklist`) dan dilewati di `check_student_eligibility`; rule boolean tidak memiliki sub-toggle nilai (nilai lama di-normalisasi via migrasi 0026); nilai numeric dipakai sebagai threshold aktual. FAB "Ajukan" juga fetch rules agar tidak memblokir mahasiswa saat rule dimatikan admin.

Cermin klien untuk umpan balik instan: `src/composables/useEligibility.ts` (`buildChecklist`). Sumber kebenaran tetap trigger/aturan basis data saat submit.

### 4.5 Keamanan

- **RLS wajib** pada setiap tabel Supabase baru — tidak ada penulisan anon ke `proposals`.
- **`service_role` tidak pernah** dipakai di kode klien; lookup lintas-peran (mis. mencari semua Kaprodi untuk push) dijalankan **server-side** di Edge Function dengan service role, menjaga RLS tetap utuh.
- Rahasia (`.env`, `.env.local`, VAPID private key) tidak pernah di-commit.
- Kebijakan RLS berlokasi bersama migrasi di `supabase/migrations/`.

---

## BAB V — Alur Fungsional

### 5.1 Autentikasi & Peran

| Peran | Cara masuk | Catatan |
|---|---|---|
| Mahasiswa | NIM + kata sandi di `/login` | Email sintetis `{nim}@student.uncp.ac.id` |
| Mahasiswa | Google OAuth (opsional) | 1 NIM ↔ 1 Gmail; onboarding di `/lengkapi-profil` bila NIM belum ada |
| Kaprodi / Admin | Email + kata sandi di `/portal-staf` | Portal terpisah (`noindex`); bukan halaman mahasiswa |

Sumber logika: `src/stores/auth.ts` (state sesi, `role`, `needsGoogleOnboarding`, `canLinkGoogle`), `src/lib/supabase/googleAuth.ts`, `src/lib/nimAuth.ts`. Setelah login, `/beranda` (`RoleRedirect.vue`) mengarahkan ke dashboard sesuai peran. *Guard* rute di `src/router/index.ts` (`beforeEach`): cek `requiresAuth`, `roles`, onboarding Google, dan pengalihan ke portal staf bila path adalah area staf.

### 5.2 Siklus Hidup Proposal (Mahasiswa)

1. **Kelayakan.** `StudentDashboard.vue` menampilkan checklist (`useEligibility`) + status hari pengajuan.
2. **Pengisian.** `ProposalForm.vue` (rute `proposal-form`, mode fokus tanpa bottom nav): draf otomatis tersimpan ke IndexedDB (Dexie) dan ter-upsert ke Supabase saat online. Field dinamis dirender dari `form_fields`; teks panjang divalidasi hitung kata (`WordCountField.vue`).
3. **Referensi.** `ReferenceManager.vue` mengelola ≥ 5 sitasi + unggah PDF ke Storage.
4. **Submit.** Gerbang kelayakan + hari pengajuan; status → `submitted`; Edge Function `push-notify` mengirim ke Kaprodi.
5. **Pelacakan.** `ProposalListView.vue` (filter Semua/Berjalan/Riwayat) + `StatusChip`.

### 5.3 Peninjauan (Kaprodi)

`KaprodiDashboard.vue` (antrean + filter Antrian/Semua) → `ReviewDetail.vue` (`/kaprodi/proposal/:id`). Tindakan: **Tolak** (`danger`), **Revisi** (`accent`), **Setujui** (`primary`). Saat approve: konfirmasi judul saja — **tanpa** tahap pengajuan maupun memilih pembimbing. Setiap tindakan tercatat di `approval_logs` dan memicu push ke mahasiswa.

### 5.4 Administrasi (Admin)

`AdminDashboard.vue` dengan tab tersinkron URL (`/admin?tab=…`):
- **Ringkasan** (`AdminStatsOverview`): metrik dari RPC `admin_dashboard_stats(p_period_id)` (fallback client); tren 6 bulan = bar chart CSS dengan track tinggi tetap (`h-44`).
- **Verifikasi**: antrean verifikasi NIM/kelayakan.
- **Jadwal**: hari pengajuan per `academic_period_id` + aktifkan semester berjalan (ganjil/genap). Activity: [`activity-admin-08-jadwal.puml`](diagrams/activity-admin-08-jadwal.puml).
- **Mahasiswa** (`AdminStudents`): tab gelombang semester; cari nama/NIM/telepon/email/angkatan; tabel sortable (termasuk kolom pembimbing bila judul sudah disetujui); edit flag kelayakan.
- **Dosen** (`AdminSupervisors`): kelola `supervisors` (NIDN/NUPTK + bidang) — [`activity-admin-09-kelola-dosen.puml`](diagrams/activity-admin-09-kelola-dosen.puml); penugasan Pembimbing I & II — [`activity-admin-05-penugasan-pembimbing.puml`](diagrams/activity-admin-05-penugasan-pembimbing.puml); RPC `supervisor_load_stats` / fallback.
- **Formulir**: kelola `form_fields` (drag-and-drop urutan) + `research_themes` (per tahun akademik).
- **Notifikasi**: kirim pengumuman manual + atur `notification_rules` via `notification-dispatch` (rule `verified_not_submitted` di-scope semester berjalan).
- **Pembayaran** (`AdminPayments`, ADR-008): import CSV keuangan — kolom `nim` wajib, `paid_at` opsional; parse client-side (`parsePaymentCsv`, tanpa dependensi baru) → RPC `import_payments(jsonb, uuid, text)` SECURITY DEFINER men-*upsert* `payment_records`, mem-flip `is_registered_current_semester`, dan **auto-approve** verifikasi tertunda bila `check_student_eligibility` mengembalikan `ok=true`. NIM tak terpadankan tetap di antrean verifikasi manual. Riwayat import per batch di `payment_imports`.
- **Panduan** (`AdminWritingGuides`, ADR-009): CRUD panduan PDF (judul, deskripsi, kategori `proposal`/`skripsi`/`lainnya`, toggle `visible_after_approval`, sort order, toggle aktif). Unggah via `writingGuides.ts` → bucket publik `guides`. Section **Panduan Penulisan** muncul di `StudentDashboard` hanya bila mahasiswa punya proposal `approved`/`completed`.
- **Kriteria** (`AdminRules.vue`): toggle aktif/nonaktif + nilai untuk setiap rule kelayakan (§4.4); sinkron dengan `buildChecklist` dan `check_student_eligibility`.

> Diagram aktivitas PlantUML admin lainnya ada di folder [`diagrams/`](diagrams/) (`activity-admin-*.puml`). Render dengan ekstensi PlantUML / [plantuml.com](https://www.plantuml.com/plantuml).

### 5.5 Notifikasi

- **In-app:** `stores/notifications.ts` + `NotificationsView.vue` (badge di bottom nav / sidebar). Sumber & deep-link **per peran**:
  - Mahasiswa → status proposal + pengumuman
  - Kaprodi → antrean tinjau → `kaprodi-review`
  - Admin → verifikasi pending (`?tab=verification`) + penugasan pembimbing (`?tab=supervisors`) — **bukan** antrean Kaprodi
- Membuka halaman Notifikasi menandai semua item terbaca (`markAllRead`) sehingga badge merah hilang segera (termasuk saat tab `keep-alive` diaktifkan kembali).
- **Web Push:** klien subscribe via `src/lib/push.ts` → baris di `push_subscriptions`. Edge Function `push-notify` men-*dispatch* per `user_id` atau `role` (role `student`/`admin` = JWT admin saja). Handler `push`/`notificationclick` di `public/push-sw.js` (di-*import* ke SW terbangun via `workbox.importScripts`). Fan-out di-*chunk* (~40 penerima). Tanpa VAPID, toggle push disembunyikan dan sistem *graceful degrade* ke notifikasi in-app.

### 5.6 Ekspor Lampiran

- **Lampiran 1** (`/lampiran-1/:id`, `LampiranSatu.vue`): mengikuti data pengajuan; tersedia setelah diajukan.
- **Lampiran 2 / Form Judul** (`/lampiran/:id`, `LampiranDua.vue`): tersedia setelah `approved`/`completed`. Builder data murni & teruji (`lampiranSatu.ts`, `lampiran.ts`); CSS cetak mengisolasi lembar; cetak/simpan PDF via dialog browser.

---

## BAB VI — Sistem Desain Antarmuka

> Rujukan penuh dan otoritatif: `DESIGN.md`. Ringkasan berikut menjaga konsistensi lintas-dokumen.

### 6.1 Bahasa Visual

Nada: **formal, tenang, terpercaya** (alat administrasi akademik). Palet Color Hunt; token Material Design 3 di `src/style.css` (`@theme`). Tipografi **Inter**, maksimal 2 bobot per layar (400 + 600), judul *sentence case*.

### 6.2 Token Warna Kunci

| Token | Hex | Peran |
|---|---|---|
| `--color-primary` | `#132910` | Teks utama, tombol primer, FAB |
| `--color-secondary` | `#3D692D` | Link, border, sukses, toggle aktif |
| `--color-secondary-container` | `#BEF1A5` | Chip nav aktif, tonal button |
| `--color-tertiary-fixed-dim` | `#FBBC00` | Revisi, highlight tunggal, halo FAB |
| `--color-on-tertiary-fixed` | `#261A00` | **Teks/ikon di atas amber** (accent, chip Revisi) |
| `--color-on-tertiary-container` | `#CF9B00` | Aksen di kontainer gelap — **bukan** di atas amber |
| `--color-background` | `#FFFADE` | Latar halaman (krem hangat) |
| `--color-surface` | `#FFFFFF` | Kartu, form, modal |
| `--color-error` | `#B91C1C` | Ditolak, validasi gagal |

### 6.3 Komponen `AppButton`

| Varian | Fill | Teks |
|---|---|---|
| `primary` | `bg-primary` | `text-on-primary` |
| `tonal` | `bg-secondary-container` | `text-on-secondary-container` |
| `accent` | `bg-tertiary-fixed-dim` | `text-on-tertiary-fixed` (cokelat gelap — wajib untuk Revisi Kaprodi) |
| `danger` | `bg-error` | `text-on-error` |
| `ghost` | border `secondary` | `text-secondary` |

Ukuran: `sm` (min-h-9), `md` (min-h-11), `lg` (min-h-12). Radius `rounded-xl`.

### 6.4 Layout, Sticky Header, & Z-index

- Breakpoint `< lg`: bottom nav (mahasiswa 5-slot; staf 3-tab). `≥ lg`: sidebar sticky in-flow, rail ~76px → 240px saat hover/`focus-within` **mendorong konten**; mahasiswa `max-w-4xl`, Kaprodi `max-w-5xl`.
- **Header sticky:** `AppShell` `<header class="sticky top-0 z-30 …">` dengan latar `bg-surface` solid; tetap menempel saat scroll di semua peran (termasuk halaman tinjau). Toolbar cetak Lampiran memakai pola sama (`sticky top-0 z-30 shrink-0`).
- **Overflow:** `overflow-x: clip` pada `html`/`body`/root; `overflow-x-clip` pada `main`. **Jangan** `overflow-x-hidden` pada ancestor header sticky.
- Z-index: header `z-30`; indikator nav `z-[1]`; item interaktif `z-10`; badge `z-20`; action bar/bottom nav `z-40`; PWA prompt `z-[65]`.

### 6.5 Navigasi Sliding Highlight

Semua nav berstate aktif memakai `NavSlidingHighlight` + atribut `data-nav-key`, digerakkan `useSlidingHighlight.ts` (ResizeObserver, IntersectionObserver, double rAF). Konfigurasi mahasiswa: `features/proposals/studentNav.ts`; tab admin: `features/admin/adminNav.ts`.

---

## BAB VII — PWA & Kapabilitas Offline

### 7.1 Draf Offline

Draf proposal disimpan di IndexedDB via Dexie (`src/lib/db.ts`) dan tersinkron otomatis saat online. Setiap draf membawa `client_id` (UUID) untuk idempotensi replay.

### 7.2 Strategi Sinkronisasi (ADR-002)

Implementasi `src/composables/useOfflineSync.ts` + `src/stores/sync.ts`:
- **Primer (universal):** replay via event `online` dan `visibilitychange` (wajib untuk iOS Safari dan dipakai di semua browser).
- **Tidak** mendaftarkan Background Sync (`sync-proposals`) — tidak ada handler `sync` di service worker; registrasi mati hanya membingungkan.

> **Batasan:** Jangan mengandalkan Background Sync sebagai mekanisme replay.

### 7.3 Instalasi & Pembaruan

`PwaPrompt.vue` + `usePwaInstallPrompt` + `stores/pwa.ts` (menyimpan `beforeinstallprompt`). Banner install muncul ~4 dtk setelah buka app (lewati rute auth), ~2 dtk setelah login; snooze 3 hari (Nanti) / 7 hari (dismiss). Android/Chrome memicu prompt native; iOS menampilkan panduan Share → Tambahkan ke Layar Utama. Banner pembaruan versi berprioritas di atas banner install.

> **Catatan dev.** Service Worker dimatikan pada `bun run dev` (`vite.config.ts` → `devOptions.enabled: false`). Uji install penuh via `bun run build && bun run preview`.

---

## BAB VIII — Performa & Skalabilitas

Target NFR: Lighthouse PWA ≥ 90, Performance ≥ 80 (mobile), FCP < 1.8s (4G), bundel awal < 200 KB gzip, latensi simpan draf < 500 ms.

Praktik yang ditegakkan (skala staf & optimasi frontend):
- **Vite Chunk Splitting:** Konfigurasi `manualChunks` yang eksplisit memisahkan `vendor-core` (Vue, Router, Pinia) dan `vendor-forms` agar peringatan "Unused JavaScript" pada *main chunk* dapat ditekan dan latensi muat awal (FCP) menjadi lebih cepat.
- **GPU-Accelerated Animations:** Memakai CSS `transform` dan `opacity` alih-alih `filter: blur` atau memanipulasi posisi (`left`/`top`) untuk menghindari repaints *main-thread* yang berat.
- **Select kolom lean + pagination** di `lib/supabase/proposals.ts` / `profiles.ts` (hindari `select('*')` tak terbatas; limit ~200).
- **Statistik admin** via RPC `admin_dashboard_stats(p_period_id)` (`adminStats.ts`) lebih dulu; agregasi client-side hanya *fallback* (atau `allPeriods: true`).
- **Daftar proposal mahasiswa** memakai store bersama `stores/studentProposals.ts` dengan *inflight dedupe* (FAB AppShell + views tidak menembak query ganda).
- **Dashboard Kaprodi**: satu fetch lean + helper hitung — hindari tiga unduhan tabel penuh.
- **Push fan-out**: Edge Functions men-*chunk* penerima (~40). Migrasi `0010_perf_indexes_and_stats.sql` wajib di remote untuk indeks + RPC.

---

## BAB IX — Pengujian & Penjaminan Mutu

### 9.1 Gerbang Wajib Sebelum Selesai

```bash
bun run typecheck && bun run lint && bun run test
```

### 9.2 Cakupan Unit (Vitest + @vue/test-utils)

Logika kelayakan (`useEligibility`), validasi NIM & hitung kata, replay antrean sinkronisasi, helper PWA install (`pwaInstall.spec.ts`), builder Lampiran (`lampiran.spec.ts`), helper push (`push.spec.ts`). Penamaan: `*.spec.ts` kolokasi atau di `src/**/__tests__/`. Jangan mock Supabase pada tes kritis-integrasi tanpa alasan terdokumentasi.

### 9.3 Skrip Manual/E2E (folder `scripts/`, bukan Vitest)

`test-db-connection.ts`, `smoke-test.ts`, `e2e-post-migration.ts`, `e2e-nim-verification-flow.ts`, `audit-load-measure.ts`, `audit-staff-postfix.ts`, `setup-push.ts`, `verify-push-setup.ts`, `check-production-vapid.ts`, `live-test-provision.ts` (provisioning akun uji).

---

## BAB X — Deployment & Operasional

> Rujukan penuh: `DEPLOY.md`.

- **Frontend:** Vercel (`pengajuskripsiuncp`, `https://pengajuskripsiuncp.vercel.app`); build & SPA rewrite di `vercel.json`. Env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (+ opsional `VITE_STAFF_LOGIN_PATH`, `VITE_VAPID_PUBLIC_KEY`). Push ke `main` → deploy otomatis.
- **Supabase Auth:** Site URL & Redirect URLs → `https://pengajuskripsiuncp.vercel.app/**`.
- **Migrasi:** `supabase db push` (termasuk `0010` perf).
- **Web Push:** `supabase secrets set VAPID_PUBLIC_KEY=… VAPID_PRIVATE_KEY=… VAPID_SUBJECT=mailto:admin@uncp.ac.id`; deploy `push-notify` & `notification-dispatch`. Cron opsional untuk pengumuman terjadwal (`NOTIFICATION_CRON_SECRET`).

---

## BAB XI — Konvensi & Panduan Pengembangan

### 11.1 Gaya Kode

- `<script setup lang="ts">` untuk semua SFC; Composition API saja.
- *Named exports*; tanpa default export kecuali komponen SFC Vue.
- Komentar & identifier dalam **bahasa Inggris**; string UI dalam **Bahasa Indonesia**.
- Klien Supabase tidak pernah diimpor langsung di `.vue` — selalu via `src/lib/supabase/`.
- Perubahan status proposal hanya lewat transisi yang diizinkan (§4.3).
- Komentar tidak menarasikan kode yang sudah jelas; hanya menjelaskan maksud/kendala non-obvious.

### 11.2 Git

- Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`. Prefiks cabang: `feat/`, `fix/`, `chore/`.
- Lint + typecheck + test hijau sebelum menyatakan selesai.

### 11.3 Batasan Kerja Agen

**Selalu (tanpa bertanya):** baca `PLANNING.md` di awal; jalankan lint + typecheck sebelum selesai; perbarui `AGENTS.md` saat perintah/struktur berubah; perbarui `README.md`/`DESIGN.md`/`dokumentasi.md` saat perilaku/pola UI berubah materiil; tegakkan RLS pada tabel baru; perbarui `graphify-out/` (`graphify update .`) setelah edit kode.

**Tanya dulu:** menambah dependensi npm/bun; mengubah skema/RLS; mengubah enum status atau aturan kelayakan; menambah peran pengguna.

**Jangan pernah:** commit rahasia; pakai `service_role` di klien; bypass RLS; edit `dist/`; jadikan §3 "Rencana Software" satu-satunya jalur tanpa `form_fields`; mendaftarkan Background Sync tanpa handler SW; menambah kuota bimbingan/login dosen/progres bimbingan; memasang `overflow-x-hidden` pada ancestor header sticky; mengarahkan deep-link notifikasi Admin ke antrean Kaprodi.

### 11.4 Alur Kerja untuk Agen AI Baru

1. Baca `dokumentasi.md` (dokumen ini) → gambaran utuh; lalu `PLANNING.md` untuk keputusan aktif.
2. Untuk pertanyaan kodebasis, gunakan **graphify** lebih dulu: `graphify query "<pertanyaan>"` (graf di `graphify-out/`), sebelum grep/baca luas.
3. Orientasi ke §Lampiran A/B untuk peta rute & modul.
4. Terapkan perubahan sekecil mungkin, hormati invarian §3.5 & §4.3.
5. Jalankan gerbang mutu (§9.1) dan `graphify update .` setelah edit.

---

## Lampiran A — Peta Rute

Sumber: `src/router/index.ts`.

| Path | Nama | Peran | Fungsi |
|---|---|---|---|
| `/login` | `login` | Publik | Login mahasiswa |
| `/portal-staf` | `staff-login` | Publik | Login Kaprodi/Admin (noindex) |
| `/register` | `register` | Publik | Pendaftaran mahasiswa |
| `/auth/callback` | `auth-callback` | Publik | Callback Google OAuth |
| `/lengkapi-profil` | `complete-google-profile` | Mahasiswa | Onboarding NIM pasca Google |
| `/beranda` | `home-redirect` | Auth | Pengalihan sesuai peran |
| `/mahasiswa` | `student-dashboard` | Mahasiswa | Beranda & kelayakan (tab shell) |
| `/mahasiswa/pengajuan` | `student-proposals` | Mahasiswa | Daftar pengajuan (tab shell) |
| `/mahasiswa/proposal/:clientId` | `proposal-form` | Mahasiswa | Formulir (mode fokus) |
| `/kaprodi` | `kaprodi-dashboard` | Kaprodi | Antrian review (tab shell; Admin diarahkan ke admin-dashboard) |
| `/kaprodi/proposal/:id` | `kaprodi-review` | Kaprodi (Admin boleh akses detail jika perlu) | Detail review |
| `/admin` | `admin-dashboard` | Admin | Panel pengaturan (`?tab=`) (tab shell) |
| `/notifikasi` | `notifications` | Auth | Pusat notifikasi (tab shell) |
| `/profil` | `profile` | Auth | Profil & akun (tab shell) |
| `/lampiran-1/:id` | `lampiran-satu` | Auth | Cetak Lampiran 1 |
| `/lampiran/:id` | `lampiran-form` | Auth | Cetak Lampiran 2 (Form Judul) |
| `/:pathMatch(.*)*` | `not-found` | Publik | 404 |

## Lampiran B — Peta Modul

**`src/lib/supabase/`** (pintu tunggal ke Supabase): `client.ts` (klien + `isSupabaseConfigured`), `types.ts` (tipe & label domain), `proposals.ts` (+ `assignProposalSupervisors`, `listApprovedForAssignment`), `profiles.ts` (+ `checkEligibility`, `isSubmissionDayOpen`, `searchStudents` luas, `listStudentDirectory`), `references.ts`, `supervisors.ts` (+ `listSupervisorsWithLoad`), `schedules.ts`, `verification.ts`, `formFields.ts`, `researchThemes.ts`, `announcements.ts`, `notificationRules.ts`, `adminStats.ts`, `pushSubscriptions.ts`, `notify.ts`, `pushDiag.ts`, `googleAuth.ts`, `errors.ts`, `index.ts`.

**`src/stores/`** (Pinia): `auth.ts`, `pwa.ts`, `sync.ts`, `notifications.ts`, `studentNav.ts`, `studentProposals.ts` (cache + inflight dedupe), `adminNav.ts`.

**`src/composables/`**: `useEligibility.ts`, `useOfflineSync.ts`, `usePwaInstallPrompt.ts`, `useSlidingHighlight.ts`, `useShellChrome.ts`, `useStudentProposalFab.ts`, `useIsDesktop.ts`, `studentFabContext.ts`.

**`supabase/functions/`** (Deno Edge): `push-notify/` (dispatch per user/role), `notification-dispatch/` (pengumuman + aturan otomatis + cron), `push-diag/` (diagnostik).

## Lampiran C — Ringkasan ADR

Sumber: `PLANNING.md`.

| ADR | Keputusan | Status |
|---|---|---|
| 001 | Supabase menggantikan backend Node kustom | accepted |
| 002 | Offline sync via `online`/`visibilitychange` only (no Background Sync registration) | accepted |
| 003 | Flag kelayakan dikelola admin (bukan integrasi SIAKAD) | accepted |
| 004 | Rencana Software via `form_fields` + `extra_answers` (jsonb) | accepted (menggantikan 004-old) |
| 005 | Lingkup pengajuan judul saja — Admin assign pembimbing + load visibility (bukan hard quota / login dosen) | accepted (updated 2026-07-13) |
| 006 | Satu pipeline proposal per mahasiswa per periode akademik | accepted (updated 2026-07-27) |
| 007 | Prompt install PWA ditunda + UX per platform | accepted |
| 008 | `use_payment_import` — import pembayaran CSV sebagai sumber kebenaran registrasi periode berjalan (RPC `import_payments` + auto-approve verifikasi) | accepted (2026-08-05) |
| 009 | Panduan penulisan post-approval — tabel `writing_guides` + bucket publik `guides` (CRUD admin tab Panduan) | accepted (2026-08-05) |
| — | Penyederhanaan rule boolean via `is_active` saja (migrasi 0026) — tanpa ADR baru; dicatat di changelog PLANNING | implemented |

## Lampiran D — Glosarium

| Istilah | Makna |
|---|---|
| **PDK** | Praktek Dunia Kerja (semester 6); syarat kelayakan |
| **Kaprodi** | Ketua Program Studi — pemegang otoritas persetujuan judul |
| **Lampiran 1** | Formulir pengajuan judul (identitas + isi proposal) |
| **Lampiran 2** | Form Judul yang dicetak setelah disetujui |
| **RLS** | Row Level Security (PostgreSQL) — penegak aturan bisnis |
| **Pipeline aktif** | Proposal berstatus draft/submitted/under_review/revision_required |
| **`client_id`** | UUID draf untuk idempotensi replay offline |
| **Tab shell** | `TabShellLayout` — shell persisten dengan keep-alive |

## Lampiran E — Protokol Pemeliharaan Dokumen

Dokumen ini **hidup bersama kode**. Perbarui ketika terjadi perubahan materiil:

1. **Kapan memperbarui:** perubahan struktur folder, rute, model data/migrasi, alur fungsional, pola UI/desain, aturan kelayakan/status, tumpukan teknologi, atau strategi deploy/performa.
2. **Cara memperbarui:** ubah bagian terkait; sinkronkan tabel dengan sumber kebenaran (`package.json`, `src/router/index.ts`, `supabase/migrations/`, `DESIGN.md`); naikkan `versi` dan `selaras_dengan_kode` pada front matter; catat perubahan pada Changelog `PLANNING.md`.
3. **Konsistensi lintas-dokumen:** bila mengubah perintah/struktur → perbarui juga `AGENTS.md`; bila mengubah perilaku pengguna/UI → perbarui `README.md`/`DESIGN.md`; bila mengubah operasional → perbarui `DEPLOY.md`.
4. **Setelah edit kode:** jalankan `graphify update .` agar graf pengetahuan tetap mutakhir.
5. **Prinsip:** dokumen ini merangkum, bukan menggandakan. Untuk detail otoritatif suatu domain, tautkan ke dokumen spesifik alih-alih menyalin isinya penuh.

### Riwayat Versi Dokumen

| Versi | Tanggal | Perubahan |
|---|---|---|
| 1.0.0 | 2026-07-13 | Penyusunan awal — sintesis PLANNING/AGENTS/DESIGN/README/DEPLOY menjadi cetak biru ilmiah tunggal |
| 1.1.0 | 2026-07-13 | Penugasan pembimbing pindah ke Admin + visibilitas beban; Kaprodi hanya keputusan judul |
| 1.2.0 | 2026-07-13 | Hapus UI tahap Kaprodi; notifikasi per peran; Admin cari/urut mahasiswa & dosen; sinkron AGENTS/README/PLANNING |
| 1.3.0 | 2026-07-29 | Optimasi Lighthouse (GPU animations, chunk splitting, font preload); penambahan troubleshooting Windows untuk Bun/Vitest |
| 1.4.0 | 2026-08-05 | Dokumentasi migrasi `0016`–`0020` (role guard service_role, portal settings, FK cascade, `handle_new_user`) di seluruh dokumen |
| 1.5.0 | 2026-08-05 | Audit mendalam: migrasi `0021`–`0022` (pg_trgm + `search_students`, fix eskalasi role, guard kolom staf, `decide_proposal` atomik); sync batch offline; pagination Kaprodi; lean notifikasi; push-notify graceful VAPID |
| 1.6.0 | 2026-08-05 | Verifikasi final: migrasi `0023` (assign atomik), Lighthouse mobile 94/98/100/100, workflow runtime live 11/11 PASS, guard regression matrix, data uji 0 baris, migrasi 0001–0023 + Edge Functions deployed, frontend pushed ke Vercel |
| 1.7.0 | 2026-08-07 | Migrasi `0024`–`0026` (import pembayaran + `payment_records`/`payment_imports`, panduan penulisan + bucket `guides`, penyederhanaan rule boolean via `is_active`); admin tab Pembayaran / Panduan / Kriteria; aturan kelayakan `use_payment_import`; ADR-008/009; reorganisasi seluruh dokumentasi markdown ke folder `docs/` |
