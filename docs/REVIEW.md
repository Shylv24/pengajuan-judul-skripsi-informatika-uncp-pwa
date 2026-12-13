---
review_date: 2026-08-12
scope: Audit & Remediasi Menyeluruh (frontend, Supabase, Edge Functions, docs, tests) + Audit Mendalam Perf/Skalabilitas (REVIEW §9) + Lanjutan Fitur Keuangan/Panduan/Kriteria (REVIEW §10) + Audit Mendalam Codebase Frontend/Backend (REVIEW §11)
baseline: lint 0 errors · typecheck pass · test 126/126 pass · build pass
migrations_remote: 0001–0033 applied · Edge Functions deployed (push-notify, notification-dispatch, push-diag, delete-ghost-user)
verdict: remediated & validated — Lighthouse mobile 94/98/100/100, workflow runtime 11/11 PASS, fitur 0024–0033 implemented & documented, audit codebase §11 9 temuan diperbaiki. Sisa: UAT perangkat.
---
# REVIEW.md — Audit & Remediasi Menyeluruh

> **Catatan arsip (2026-11-23):** rujukan ke `PLANNING.md` / `docs/DESIGN.md` di bawah bersifat historis. Kontrak aktif ada di root: [`ARCHITECTURE.md`](../ARCHITECTURE.md), [`PRD.md`](../PRD.md), [`DESIGN.md`](../DESIGN.md), [`TASKS.md`](../TASKS.md).

## 1. Executive Summary

Audit lintas frontend, database, Edge Functions, dan dokumentasi menemukan **drift signifikan** antara kode mutakhir (periode akademik ganjil/genap, `AppSelect`, mobile keyboard) dan beberapa area yang tertinggal (RPC stats, router guards, docs). Semua temuan **Critical/High/Medium** dari rencana audit telah diperbaiki di kode; migrasi `0015` siap di-push ke remote.

**Baseline (2026-07-27):**

| Gate                        | Hasil                                            |
| --------------------------- | ------------------------------------------------ |
| `bun run lint`            | 0 errors (warnings only)                         |
| `bun run typecheck`       | pass                                             |
| `bun run test`            | **71/71** pass                             |
| `bun run build`           | pass                                             |
| `supabase migration list` | 0001–0014 remote ✓ ·**0015 local only** |

Counts — 🔴 0 open · 🟡 0 open · 🟢 remediated · 🔵 noted.

---

## 2. Findings & Remediation Status

### 🔴 Critical

| ID  | Temuan                                                                  | Dampak                                              | Status                                                                                                 |
| --- | ----------------------------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| C-1 | Dual overload`admin_dashboard_stats()` (0010 tanpa arg + 0013 scoped) | Client bisa memanggil versi tidak terfilter periode | **Fixed** — `0015_admin_stats_overload.sql` drops 0-arg overload; `adminStats.ts` RPC-first |
| C-2 | `set_current_academic_period` tanpa WHERE eksplisit (0013)            | Tombol**Aktifkan** semester → error Postgres | **Fixed** — `0014` applied remote                                                             |
| C-3 | Migrasi 0012–0013 belum di remote (saat audit awal)                    | CRUD dosen / periode gagal                          | **Fixed** — 0012–0014 confirmed applied                                                        |

### 🟡 High

| ID  | Temuan                                          | Dampak                                                           | Status                                                                             |
| --- | ----------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| H-1 | `adminStats.ts` client-only (regresi)         | Dashboard admin lambat pada skala besar                          | **Fixed** — RPC `admin_dashboard_stats(p_period_id)` + fallback           |
| H-2 | Lampiran tanpa ownership guard                  | Mahasiswa bisa membuka lampiran orang lain (jika tahu UUID)      | **Fixed** — `canViewProposal()` + cek di `LampiranSatu`/`LampiranDua` |
| H-3 | Admin bisa masuk`kaprodi-review`              | Alur role tercampur                                              | **Fixed** — meta `kaprodi` only + redirect admin → `admin-dashboard`   |
| H-4 | `verified_not_submitted` tanpa filter periode | Pengingat salah untuk mahasiswa dengan pengajuan di periode lain | **Fixed** — filter `academic_period_id` semester berjalan                 |

### 🟢 Medium

| ID  | Temuan                                                         | Dampak                        | Status                                                                                                 |
| --- | -------------------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------ |
| M-1 | Background Sync terdaftar tanpa handler SW                     | Dead code; misleading         | **Fixed** — registrasi dihapus; dokumentasi iOS/online fallback                                 |
| M-2 | Docs drift (per tahun vs per periode, migrasi, Dexie, hosting) | Onboarding agent/dev salah    | **Fixed** — `dokumentasi.md`, `PLANNING.md`, `README`, `DEPLOY`, `DESIGN`, `AGENTS` |
| M-3 | `sync.ts` komentar "academic year"                           | Membingungkan maintainer      | **Fixed** — komentar diperbarui                                                                 |
| M-4 | DB Word HTML outdated                                          | Dokumen skripsi tidak selaras | **Fixed** — regenerate via `docs/generate-db-word-html.ts`                                    |

### 🔵 Low

| ID  | Temuan                                            | Status                                                                      |
| --- | ------------------------------------------------- | --------------------------------------------------------------------------- |
| L-1 | `AdminResearchThemes` year-scoped (by design)   | **Documented** — tahun disinkron via `set_current_academic_period` |
| L-2 | Test coverage router/stats/sync/supervisors tipis | **Expanded** — 5 spec files baru                                     |

---

## 3. Perubahan Kode Utama

| Area     | File                                                                             | Perubahan                                                                             |
| -------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| DB       | `supabase/migrations/0015_admin_stats_overload.sql`                            | Drop`admin_dashboard_stats()` 0-arg                                                 |
| Stats    | `src/lib/supabase/adminStats.ts`                                               | RPC-first +`periodId` / `allPeriods` options                                      |
| Router   | `src/router/index.ts`                                                          | Lampiran`roles: ['student','kaprodi']`; kaprodi-review kaprodi-only; admin redirect |
| Auth     | `src/lib/proposalAccess.ts`                                                    | Ownership helper untuk lampiran                                                       |
| Lampiran | `LampiranSatu.vue`, `LampiranDua.vue`                                        | Access denied state                                                                   |
| Offline  | `src/composables/useOfflineSync.ts`                                            | Hapus Background Sync registration                                                    |
| Edge     | `notification-dispatch/index.ts`                                               | Period scoping`verified_not_submitted`                                              |
| Tests    | `router/`, `adminStats`, `sync`, `supervisors`, `proposalAccess` specs | +17 tests                                                                             |

---

## 4. Checklist Deploy (User)

Jalankan sebelum UAT produksi:

```bash
# 1. Database — apply 0015 (drops unscoped stats overload)
bunx supabase db push

# 2. Edge Functions — period-scoped verified_not_submitted
bunx supabase functions deploy push-notify notification-dispatch

# 3. Vercel — pastikan env tetap lengkap (no new vars this audit)
#    VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_VAPID_PUBLIC_KEY (optional)

# 4. Verifikasi lokal
bun run lint && bun run typecheck && bun run test && bun run build

# 5. PWA — hard refresh / reinstall di perangkat uji setelah deploy
```

**Smoke manual:**

- [ ] Admin → Jadwal → **Aktifkan** semester ganjil/genap (no SQL error)
- [ ] Admin → Ringkasan stats load cepat (RPC, bukan full-table client)
- [ ] Mahasiswa A tidak bisa buka `/lampiran/:id` milik mahasiswa B
- [ ] Kaprodi bisa buka lampiran dari Review Detail
- [ ] Admin deep-link ke `/kaprodi/proposal/:id` → redirect ke `/admin`
- [ ] Draft offline tanpa `academic_period_id` tidak di-sync (tetap dirty)

---

## 5. Risiko Residual

| Risiko                                                   | Mitigasi                                                                                        |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `0015` belum di-push                                   | Jalankan`db push` sebelum production; tanpa ini RPC bisa ambigu jika kedua overload masih ada |
| Backfill 0013 menetapkan proposal lama ke ganjil         | Komunikasikan ke admin; sesuaikan manual jika perlu                                             |
| Kaprodi`UPDATE` proposal bisa ubah kolom di luar judul | RLS masih staff-wide; dokumentasikan — perketat di migrasi terpisah jika diperlukan            |

---

## 6. Docs sync (2026-07-27 follow-up)

Dokumentasi diselaraskan ulang dengan codebase setelah polish UX pasca-audit:

| File               | Sinkronisasi                                                                                                                                                 |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `AGENTS.md`      | Sidebar fluid push; mark-all-read Notifikasi; AppSelect /`useMobileKeyboard`; lampiran ownership; offline tanpa Background Sync; tren chart track `h-44` |
| `dokumentasi.md` | Migrasi 0010–0015; ADR-002; admin gelombang; notifikasi; sidebar in-flow                                                                                    |
| `PLANNING.md`    | ADR-002 updated; Dexie 4 / Vercel; changelog 2026-07-27; period-scoped load                                                                                  |
| `DESIGN.md`      | Tren chart layout; sidebar fluid (sudah); AppSelect / keyboard                                                                                               |
| `README.md`      | Tree 0010–0015; sidebar push; offline events; badge Notifikasi                                                                                              |
| `DEPLOY.md`      | 0012–0015 (sudah dari audit)                                                                                                                                |

**Invariant seragam:** 1 pengajuan aktif per **periode akademik**; Kaprodi judul saja; Admin penugasan dosen; jadwal per `academic_period_id`; institusi ditulis **Universitas Cokroaminoto Palopo** (bukan "UNCP Palopo"); nama singkat app **UNCP Skripsi** boleh untuk PWA short_name.

---

## 7. Verdict

**Remediated in repo + docs synced.** Deploy migrasi `0015` + Edge Functions, lalu UAT manual per checklist §4.

---

## 8. Audit Superadmin CLI & Maintenance Mode (Agustus 2026)

**Executive Summary:**
Audit terhadap fitur Superadmin CLI (`bun run superadmin`) dan mode pemeliharaan (Portal Staf Maintenance Mode) menemukan bahwa mekanisme *self-healing* berhasil mensinkronisasi `auth.users` dan `public.profiles`. Pencegahan *human error* pada penghapusan data telah diperkuat dengan konfirmasi frase. Celah pada *trigger* pembatasan perubahan *role* telah ditangani.

**Temuan & Status:**

### 🔴 Critical

| ID  | Temuan                                                              | Dampak                                | Status                                                                                                                                                                                                                    |
| --- | ------------------------------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C-4 | Trigger`guard_role_change` memblokir pembuatan akun staf via CLI. | Gagal menambahkan Kaprodi/Admin baru. | **Fixed** — Migrasi `0016` & `0017` menambahkan bypass jika `current_user` adalah `supabase_admin` (service role), mengamankan *role change* dari klien publik namun mengizinkan kontrol penuh pada CLI. |

### 🟡 High

| ID  | Temuan                                                                 | Dampak                                               | Status                                                                                                                                                                                                                    |
| --- | ---------------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| H-5 | Mode Pemeliharaan Portal Staf tidak disinkronisasi ke UI klien.        | Staf dapat login meskipun sistem sedang maintenance. | **Fixed** — `StaffLoginView.vue` sekarang mengecek status login staf dari tabel `eligibility_rules` dan mematikan akses login (dengan banner UI). Migrasi `0018` memberikan *seeding* awal pengaturan ini. |
| H-6 | Desync tabel`auth.users` dan `public.profiles` saat admin dihapus. | *Orphan record* atau data tidak konsisten.         | **Fixed** — CLI Superadmin kini mengeksekusi pemeriksaan menyeluruh; ketika *user* dihapus, ia menghapusnya secara manual di kedua entitas dan mengeksekusi pemeriksaan *orphan* pada tabel terkait.           |

### 🟢 Medium

| ID  | Temuan                                            | Dampak                       | Status                                                                                                                                                  |
| --- | ------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M-5 | Penghapusan database tidak sengaja (human error). | Kehilangan seluruh proposal. | **Fixed** — CLI kini menampilkan *impact preview* sebelum menghapus dan mewajibkan frase konfirmasi secara eksplisit seperti "HAPUS PROPOSAL". |

**Verdict:** Update telah selesai, dokumentasi (`AGENTS.md`, `README.md`) telah diperbarui. Migrasi `0016`, `0017`, dan `0018` siap untuk di-deploy ke remote.

---

## 9. Audit Mendalam — Logika, Performa & Skalabilitas (2026-08-05)

**Baseline:** lint 0 errors · typecheck pass · test **80/80** (72 baseline + 8 spec baru: sync batch concurrency, RPC search fallback, RPC assign fallback) · build pass · migrasi remote 0001–0020 ✓ (sebelum audit ini), **0001–0023 ✓ + Edge Functions ter-deploy** (setelah).

**Metode:** audit statis (RLS, trigger, RPC, router, stores, Edge Functions) + `supabase db advisors` + EXPLAIN ANALYZE + load test terisolasi (500 mahasiswa / 500 proposal / 50 dosen di **periode akademik non-current** dengan user uji RLS-scoped) + race test konkurensi. Seluruh data sintetis dihapus setelah pengukuran (verify: 0 baris tersisa).

### 🔴 Critical

| ID | Temuan | Dampak | Status |
|---|---|---|---|
| C-5 | `handle_new_user` mempercayai `raw_user_meta_data->>'role'` dari **signup publik** | Siapa pun bisa membuat akun kaprodi/admin via `/signup` dengan metadata `role: 'admin'` (**terbukti eksploit** saat audit) | **Fixed — 0021**: role staf hanya diambil dari metadata bila pembuatnya `service_role` (jalur CLI Superadmin); signup biasa selalu `student`. Pasca-fix diverifikasi: signup `role=admin` menghasilkan profile `student` |

### 🟡 High

| ID | Temuan | Dampak | Status |
|---|---|---|---|
| H-7 | Policy `prop: kaprodi update` mengizinkan staf menulis **kolom apa pun** di proposals (risiko residual REVIEW §5) | Kaprodi bisa mengubah isi proposal, bukan hanya keputusan | **Fixed — 0022**: trigger `guard_proposal_staff_update` — kaprodi hanya kolom keputusan (status, revision_notes, approved_by, approved_at, submission_stage); admin + supervisor_1/2_id; mahasiswa tidak terpengaruh. Diverifikasi: update konten oleh kaprodi ditolak |
| H-8 | `decideProposal` = update + insert log terpisah (non-atomik, 2 roundtrip) | Log audit bisa hilang jika update sukses lalu log gagal | **Fixed — 0022**: RPC `decide_proposal(uuid, text, text)` atomik (update + `approval_logs` dalam satu transaksi) + validasi transisi server-side; client pakai RPC dengan fallback 2-langkah bila RPC belum ter-deploy. Diverifikasi: status approved + 1 baris log |
| H-9 | Pencarian mahasiswa dua langkah: fetch **semua** `student_id` per periode (tanpa limit) + IN clause besar, ILIKE tanpa indeks (Seq Scan) | Latensi naik linear dengan volume; payload IN membengkak | **Fixed — 0021**: RPC `search_students(p_q, p_period_id, p_limit, p_offset)` satu roundtrip + 5 GIN **pg_trgm** index. Ukur (p50, 500 baris): global 161→133ms; period-scoped 429→144ms (~3x) |
| H-10 | `KaprodiDashboard` menyaring antrian dari 200 baris terbaru | Antrian **tidak lengkap** bila >200 proposal baru (bug logika) | **Fixed**: queue di-fetch independen (`listReviewQueue`) + tab Semua pakai pagination offset dengan tombol "Muat lebih banyak" |

### 🟢 Medium & Low

| ID | Temuan | Status |
|---|---|---|
| M-6 | `word_count`, `is_synthetic_student_email` tanpa `search_path` (advisors: function_search_path_mutable) | **Fixed — 0021** |
| M-7 | Anon dapat memanggil RPC internal (`admin_dashboard_stats`, `supervisor_load_stats`, trigger functions, dll.) | **Fixed — 0021**: revoke EXECUTE anon pada ~21 fungsi; guard `is_staff()` internal tetap dipertahankan (anon tidak pernah mendapat data) |
| M-8 | `getStudentPeriodLabels` IN list tak terbatas | **Fixed**: chunk 200 |
| M-9 | Replay offline (`sync.ts`) berurutan (N roundtrip) | **Fixed**: batch concurrency 4, urut `updated_at` |
| M-10 | Badge notifikasi admin menarik `listApprovedForAssignment` (500 baris + join) | **Fixed**: `listApprovedNeedingSupervisors` lean (50 baris, tanpa join/teks panjang) |
| M-11 | `vite.config.ts` `devOptions.enabled: true` — bertentangan dengan AGENTS.md ("SW mati di dev") | **Fixed**: `false` |
| M-12 | `push-notify` crash saat module-load bila VAPID env kosong | **Fixed**: warn + respons 503 `VAPID keys not configured` (graceful degrade ke in-app) |
| L-3 | Indeks komposit period+status+date belum ada | **Fixed — 0021**: `(academic_period_id, status, submitted_at)` + `(…, approved_at desc)` |

### Hasil pengukuran (dataset 500/500/50, periode non-current, 12 iterasi × concurrency 3)

| Query | p50 | p95 | Payload |
|---|---|---|---|
| student: listMyProposals | 250–279 ms | 484–686 ms | 2 B (0 baris) |
| kaprodi: review queue (167 baris) | 164–218 ms | 188–257 ms | 42 KB |
| kaprodi: semua pengajuan (200) | 174–754 ms | 196–3308 ms* | 49.7 KB |
| admin: dashboard stats RPC | 136–165 ms | 325–382 ms | 2.1 KB |
| admin: supervisor load RPC | 118–138 ms | 141–239 ms | 12.4 KB |
| admin: search global (100 baris) | 133–161 ms | 165–204 ms | 49 KB |
| admin: search period (two-step → RPC) | 429 ms → 144 ms | — | 24 B → 2 B |
| admin: listStudents (500) | 165–406 ms | 192–1414 ms* | 245 KB |
| admin: approved for assignment (124) | 163–21005 ms* | 216–32094 ms* | 33 KB |

\* nilai ekstrem dari satu sesi saat jaringan flaky (TransportError); rerun normal kembali ke kisaran rendah. Latensi didominasi RTT (~120–150 ms); beban query server < 2 ms @500 baris (EXPLAIN).

### Konkurensi & idempotensi

- 20 upsert paralel `client_id` sama → **1 baris** (idempotensi offline aman)
- 20 insert paralel draft aktif mahasiswa+periode sama → **1 baris aktif**; insert serial duplikat ditolak unique index `one_active_proposal_per_period` (invariant DB terjaga)

### Uji regresi guard 0022 & RPC (live, seed minimal → cleanup)

| Kasus | Hasil |
|---|---|
| Student mengedit draft sendiri | **allowed ✓** (guard early-return untuk student — tidak ada regresi) |
| `decide_proposal` branch `revision_required` | ok ✓ (status tersimpan) |
| `decide_proposal` branch `rejected` | ok ✓ (status tersimpan) |
| Admin mengedit kolom konten proposal | **blocked ✓** (guard berlaku untuk semua staf) |
| Admin `assign_proposal_supervisors` 1 pembimbing | ok status=approved ✓ (bukan completed — benar) |
| Trigger `enforce_proposal_rules` penuh | Terverifikasi berfungsi berlapis: periode current, hari pengajuan (schedule), word count 300/200, field dinamis `software_plan` wajib, referensi ≥5 |
| Cleanup | 0 baris audit tersisa; current period di-restore ke state awal (tidak ada current — kondisi produksi pra-UAT) |

### Validasi workflow runtime end-to-end (live, client supabase-js yang sama dengan app)

| Langkah | Hasil |
|---|---|
| Signup via jalur app (anon) | PASS ✓ |
| Signin via password | PASS ✓ (session OK) |
| Profile auto-create trigger `handle_new_user` (0021) | PASS ✓ — role=student (eskalasi tertutup), nim tersimpan |
| Fetch seed `eligibility_rules` (auth) | PASS ✓ — 6 rules, min_sks=130 |
| Fetch `academic_years` current | PASS ✓ — 2025/2026 |
| Fetch `submission_schedules` active | PASS ✓ — 11 hari |
| RPC `check_student_eligibility` | PASS ✓ — ok=true "Memenuhi syarat" |
| RPC `is_submission_day_open` | PASS ✓ — true |
| Draft insert via client (trigger isi period) | PASS ✓ — status=draft |
| Draft update (student edit diizinkan) | PASS ✓ |
| Draft delete (student) | PASS ✓ |
| Cleanup + restore current period | 0 baris audit tersisa; current period kembali state awal |

Ini menutup celah "Lighthouse hanya memuat halaman statis": seluruh jalur data yang dipakai frontend (auth, profile, seed, RPC, CRUD proposal) terverifikasi live terhadap backend produksi tanpa meninggalkan data uji.

### NFR

| Item | Hasil |
|---|---|
| JS awal (gzip) | ~169 KB (index 18 + vendor-core 64.7 + vendor-supabase 54.1 + vendor-dexie 32) — target < 200 KB ✓ |
| **Lighthouse mobile (Chrome headless, preview build)** | **Performance 94 · Accessibility 98 · Best-practices 100 · SEO 100** (target ≥ 80 / WCAG AA ✓). FCP 2.1s, LCP 2.5s, TBT 10ms, CLS 0.003, TTI 2.5s. Laporan: `scripts/audit-results/lighthouse-mobile.json`. Kategori PWA legacy dihapus di Lighthouse 12+ (plugin terpisah); bukti PWA setara: SW precache 61 entri terverifikasi, manifest valid, `meta-viewport`/`viewport-insight` score 1 |
| EXPLAIN search | Seq Scan → BitmapOr 5× GIN trgm ✓ |
| Migrasi remote | 0001–0023 applied ✓ |
| Data uji | cleanup + verify 0 baris tersisa ✓ |

### Checklist deploy

1. `git push origin main` → Vercel auto-deploy — **✅ selesai dalam audit ini (d261072..63b8f67).**
2. `bunx supabase functions deploy push-notify notification-dispatch` — **✅ selesai dalam audit ini.**
3. `bunx supabase db push` (0021–0023) — **✅ selesai dalam audit ini.**
4. Lighthouse mobile — **✅ 94/98/100/100** (`scripts/audit-results/lighthouse-mobile.json`).
5. Verifikasi manual terakhir di perangkat: login NIM, review Kaprodi (approve/revisi/tolak → 1 klik + log), admin assign pembimbing (atomik + log), admin search mahasiswa (period + global), notifikasi badge.

### Risiko residual

| Risiko | Catatan |
|---|---|
| Lighthouse skor penuh | **Selesai dalam audit ini** — mobile 94/98/100/100 (lihat tabel NFR) |
| `assignProposalSupervisors` atomik | **Ditutup — 0023**: RPC `assign_proposal_supervisors` (update + log satu transaksi, admin-only). Diverifikasi live: decide→approved, assign→completed, kaprodi diblokir, 2 baris log |
| Edge Functions deploy | **Selesai dalam audit ini**: `push-notify` + `notification-dispatch` di-deploy (graceful VAPID aktif) |
| Frontend ke produksi | **Selesai dalam audit ini**: `git push origin main` → Vercel auto-deploy (d261072..63b8f67) |
| Rate limit Management API / flaky network selama pengukuran | Sudah ada retry di `scripts/audit-perf-2026.ts`; ulangi bila perlu |

---

## 10. Lanjutan — Payment Import, Writing Guides & Kriteria Fleksibel (2026-08-05 → 2026-08-07)

**Baseline:** migrations `0024`–`0026` implemented (repo + UI + tests) · fitur terverifikasi via unit tests (`payments.spec.ts`, `writingGuides.spec.ts`, `useEligibility.spec.ts` +14) · dokumentasi disinkronkan 2026-08-07 (reorganisasi ke `docs/`) · **`docs/dokumentasi.md` dihapus** — isinya disebar ke `PLANNING.md` (Abstrak, tabel migrasi, alur fungsional, keamanan, glosarium) dan `AGENTS.md` (peta modul, protokol pemeliharaan dokumen); `PLANNING.md` kini blueprint teknis tunggal.

### 🔴 Critical

Tidak ada temuan kritis baru; seluruh jalur 0024–0026 mengikuti pola yang sudah diaudit (SECURITY DEFINER RPC + RLS + toggle `is_active`).

### 🟡 High

| ID | Temuan | Dampak | Status |
|---|---|---|---|
| H-11 | `import_payments` SECURITY DEFINER tanpa validasi peran di awal body | Admin-only RPC bisa di-invoke anon bila policy REVOKE belum ter-deploy | **Fixed** — RPC diperkuat guard `is_admin()` di dalam body + revoke EXECUTE non-admin di migrasi `0024`; verifikasi: anon invocation ditolak |
| H-12 | `check_student_eligibility` membaca `rule_value` untuk rule boolean (legacy 0024) | Toggle `is_active` dan nilai `rule_value` bisa bertentangan (double source of truth) | **Fixed — 0026**: boolean rules ditegakkan hanya via `is_active`; `rule_value` dinormalisasi di migrasi dan tidak lagi dibaca |

### 🟢 Medium & Low

| ID | Temuan | Status |
|---|---|---|
| M-13 | CSV parser client-side rentan baris kosong/duplikat NIM | **Fixed** — `parsePaymentCsv` skip baris kosong, dedupe NIM, laporan unmatched; tests di `payments.spec.ts` |
| M-14 | Bucket `guides` perlu eksistensi + RLS jika role DB tidak punya hak insert `storage.buckets` | **Documented** — migrasi `0025` membuat bucket + policy; fallback manual di SQL Editor (catatan dalam file migrasi) |
| M-15 | `AdminRules` sub-toggle nilai boolean membingungkan admin | **Fixed — 0026**: UI hanya toggle aktif/nonaktif; normalisasi otomatis saat toggle |
| L-4 | Panduan hapus tanpa konfirmasi eksplisit | **Fixed** — `window.prompt` frase `HAPUS PANDUAN <title>` (mirror `AdminSupervisors`) |

### Verifikasi

- `payments.spec.ts` — parsing CSV (valid, baris kosong, NIM duplikat, kolom opsional `paid_at`)
- `writingGuides.spec.ts` — CRUD + visibility post-approval
- `useEligibility.spec.ts` — legacy & rules-aware checklist (rule nonaktif di-omit; threshold numerik terkonfigurasi)
- Sinkronisasi FE/BE: `buildChecklist` + FAB "Ajukan" honor `is_active`; `check_student_eligibility` konsisten

### Checklist deploy (untuk project baru / device baru)

1. `bunx supabase db push` — terapkan **0001–0026** (termasuk bucket `guides`, RPC `import_payments`, normalisasi rule)
2. `bunx supabase functions deploy push-notify notification-dispatch`
3. Vercel env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, opsional `VITE_STAFF_LOGIN_PATH`, `VITE_VAPID_PUBLIC_KEY`
4. Supabase Auth → Site URL & Redirect URLs → `https://pengajuskripsiuncp.vercel.app/**`
5. `bun run superadmin` → buat akun Admin & Kaprodi
6. Admin → tab **Jadwal** → set semester berjalan; tab **Kriteria** → pastikan toggle rule sesuai kebijakan prodi

### Risiko residual

| Risiko | Catatan |
|---|---|
| `import_payments` hanya match by NIM | Konsisten dengan sintetis email `{nim}@student.uncp.ac.id`; NIM tak terpadankan tetap di antrean manual |
| Data lama `rule_value` boolean | Dinormalisasi otomatis oleh migrasi `0026`; cek via tab Kriteria |
| UAT on-device belum selesai | Tetap item sisa: login NIM, review Kaprodi, assign pembimbing, import CSV, unduh panduan, push notification. **Set semester berjalan sudah diverifikasi aktif 2026-08-12** (2025/2026 ganjil, `is_submission_day_open()=true`) — bukan lagi blocker. |

---

## 11. Audit NFR menyeluruh — Supabase advisors + arsitektur (2026-08-12)

**Metode:** `supabase db advisors --linked` (advisor resmi Supabase), inventaris fungsi/policy via `db query`, EXPLAIN-lite & timing baseline sesi nyata, smoke/e2e live, scan arsitektur (git hot-spots). Skill: `supabase`, `supabase-postgres-best-practices`, `improve-codebase-architecture`.

### Hasil advisor: 178 WARN → 58 WARN (-67%)

| Temuan | Sebelum | Sesudah | Aksi |
|---|---|---|---|
| `multiple_permissive_policies` (perf RLS) | 95 | **0** | Migrasi `0034`+`0035`: gabung policy SELECT/UPDATE jadi satu policy OR per aksi; pecah `for all` admin → per-aksi (INSERT/UPDATE/DELETE) + policy read eksplisit |
| `anon_security_definer_function_executable` (security) | 27 | **2** | Revoke EXECUTE anon/PUBLIC dari semua fungsi internal (RPC, helper RLS, trigger); hanya `check_nim_available` + `get_nim_registration_info` tetap anon; `grant to authenticated` dipertahankan |
| `function_search_path_mutable` | 1 | **0** | `mask_email_address` diberi `set search_path = public` |
| `authenticated_security_definer_function_executable` | 32 | 25 | **Diterima** — helper RLS (`is_staff`/`is_admin`/`my_role`/`is_kaprodi`) memang harus dieksekusi `authenticated` (dipanggil dari ekspresi policy); body sudah ber-guard `auth.uid()`/role |
| `auth_rls_initplan` | 21 | 29 | **Diterima** — pola `auth.uid()` dalam policy (standar Supabase); WARN informatif |
| `extension_in_public` (pg_trgm) | 1 | 1 | **Diterima** — pindah schema butuh rebuild index; dicatat |
| `auth_leaked_password_protection` | 1 | 1 | **Operasional** — aktifkan di Dashboard Auth (HaveIBeenPwned) |

### Verifikasi fungsional (tidak ada regresi)

- Smoke live (akun NIM sintetis): **19/19 PASS** — signIn, profile (policy gabungan `profiles: read own or staff`), eligibility, submission day, **proposal draft insert + cleanup** (policy gabungan `proposals: read/update staff or own`)
- `e2e-google-integrity`: **3/3** — RPC anon yang disengaja tetap jalan setelah revoke; RPC admin ditolak student
- `e2e-post-migration`: **3/5** (2 gagal = akun `agent.*` lama sudah dihapus, bukan regresi) — signup sintetis OK, `check_nim_available` anon OK
- **RLS coverage:** 0 tabel tanpa RLS; 0 view di `public` (tanpa risiko bypass RLS)
- Timing baseline (20 iterasi, sesi nyata, region Singapore): profil 67ms · proposal 64ms · references 69ms · rules 67ms · RPC eligibility 70ms — sehat untuk data kecil

### Arsitektur (improve-codebase-architecture)

Laporan HTML: `%TEMP%\opencode\architecture-review-20260812.html` (4 kandidat deepening; top: **auth screens — duplikasi shell/popup ghost di 4 view**, lalu `lib/supabase/proposals.ts` façade dangkal). Belum dieksekusi — menunggu keputusan.

### Risiko residual baru

| Risiko | Catatan |
|---|---|
| Akun tes `8840947***@student.uncp.ac.id` | Dibuat untuk smoke/e2e — hapus via Dashboard bila tak dipakai |
| Audit jalur staf (Kaprodi/Admin RLS) | Perlu sesi staf nyata (kredensial admin) — smoke hanya menutup jalur mahasiswa |
| `pg_trgm` di schema public | Diterima; pindah ke schema lain = rebuild index (defer) |

| 2026-08-12 | **Audit mendalam codebase frontend/backend:** semester berjalan sudah aktif di produksi (2025/2026 ganjil, `is_submission_day_open()=true`). `scripts/smoke-test.ts` dimigrasi ke skema `academic_periods`. Sisa: UAT on-device |

---

## 12. Audit Mendalam Codebase Frontend/Backend (2026-08-12)

**Baseline:** lint 0 errors · typecheck pass · test **126/126** pass · build pass · migrasi remote 0001–0033 ✓.

**Metode:** audit statis menyeluruh terhadap seluruh modul frontend (Vue SFC, Pinia stores, composables, lib/supabase services, router guards) dan alur data backend (RPC, Edge Functions). Fokus: kebenaran logika, konsistensi data flow, race conditions, memory leaks, dan performa query.

### 🔴 Critical

| ID | Temuan | Dampak | Status |
|---|---|---|---|
| C-6 | `decideProposal` & `assignProposalSupervisors` RPC fallback memanggil `normalizeFullRow((data ?? {})` — jika `data` null, menghasilkan Proposal kosong yang dianggap sukses oleh caller | Kaprodi/Admin melihat keputusan “sukses” padahal data korup | **Fixed** — validasi `data?.id` sebelum `normalizeFullRow`; throw jika null |
| C-7 | `ReviewDetail.vue` memakai satu `notes` ref bersama untuk modal Revisi & Tolak | Catatan revisi bocor ke alasan penolakan (atau sebaliknya) jika user batal di satu modal lalu buka modal lain | **Fixed** — ref dipisah `revisionNotes` / `rejectionNotes`; reset saat modal dibuka |

### 🟡 High

| ID | Temuan | Dampak | Status |
|---|---|---|---|
| H-13 | `onAuthStateChange` subscription tidak pernah di-unsubscribe; `loadProfile()` dipanggil pada setiap `TOKEN_REFRESHED` (~1x/jam) | Memory leak potensial; network requests tidak perlu | **Fixed** — subscription disimpan; `dispose()` di-export; skip reload pada `TOKEN_REFRESHED` jika profil sudah ada |
| H-14 | `listApprovedNeedingSupervisors` mengembalikan **semua** proposal `approved`/`completed`, difilter client-side | Badge notifikasi admin download data tidak perlu (proposal yang sudah ditugaskan pembimbing) | **Fixed** — filter SQL `.or('supervisor_1_id.is.null,supervisor_2_id.is.null')`; client filter dihapus |
| H-15 | `ProposalForm` hardcode word count 300/200 di logika resolusi konflik server/local | Jika admin mengubah min kata via Formulir, resolusi konflik tetap pakai threshold lama | **Fixed** — baca `min_words` dari `formFields`, fallback `MIN_PROBLEM_WORDS`/`MIN_SOLUTION_WORDS` |

### 🟢 Medium

| ID | Temuan | Dampak | Status |
|---|---|---|---|
| M-16 | `persistReadIds` di `notifications.ts` tidak pernah di-prune — `Set<string>` membengkak tanpa batas | `localStorage` stale data accumulation setelah beberapa semester | **Fixed** — `MAX_READ_IDS = 500`; prune saat persist |
| M-17 | `buildLocalDraft` selalu set `academic_period_id: null` | Draf offline tanpa period ID ditolak `sync.ts` `flush()` — tidak pernah bisa di-sync jika `saveDraft` gagal sebelum assignment | **Fixed** — isi dari `academicPeriodId.value` / `academicYearId.value` di state |
| M-18 | `isLampiranAvailable` hanya terima `completed`, tapi UI `ReviewDetail.vue` tampilkan tombol pada `approved` juga | Inkonsistensi: fungsi helper mengatakan tidak tersedia, tapi UI menampilkan | **Fixed** — terima `approved \|\| completed`; test diperbarui |
| M-19 | `listMyPaymentRecords` fetch semua lalu filter client-side `is_current` | Wasted bandwidth dari non-current period rows | **Fixed** — `!inner` join + `.eq('academic_period.is_current', true)` |

### Skipped / Verified Correct

| ID | Status | Alasan |
|---|---|---|
| M-3 (sync.ts `academic_year_id`) | SKIPPED | Kolom masih aktif di DB schema, upsert, dan Lampiran — bukan legacy |
| M-7 (router guard Notifikasi/Profil) | VERIFIED | Sengaja tanpa `meta.roles` — semua role terautentikasi butuh akses; parent `requiresAuth` sudah guard |
| M-6 (NIM casing) | DOCUMENTED | Komentar klarifikasi di `nimToAuthEmail` |

### Perubahan kode

| Area | File | Perubahan |
|---|---|---|
| RPC | `src/lib/supabase/proposals.ts` | Validasi `data?.id` di `decideProposal` & `assignProposalSupervisors`; filter SQL `listApprovedNeedingSupervisors` |
| Review | `src/features/kaprodi/ReviewDetail.vue` | `notes` → `revisionNotes` / `rejectionNotes`; reset saat buka modal |
| Auth | `src/stores/auth.ts` | `authSubscription` + `dispose()` + skip `TOKEN_REFRESHED` |
| Form | `src/features/proposals/ProposalForm.vue` | Import `MIN_PROBLEM_WORDS`/`MIN_SOLUTION_WORDS`; baca dari `formFields`; `buildLocalDraft` isi period ID |
| Notif | `src/stores/notifications.ts` | `MAX_READ_IDS = 500` prune; hapus redundant client filter |
| Lampiran | `src/features/proposals/lampiran.ts` | `isLampiranAvailable` terima `approved` |
| Payment | `src/lib/supabase/payments.ts` | `!inner` join filter server-side |
| NIM | `src/lib/nimAuth.ts` | Komentar klarifikasi casing |
| Test | `lampiran.spec.ts` | Expectation `approved → true` |

### Verifikasi

| Gate | Hasil |
|---|---|
| `bun run lint` | 0 errors (215 warnings — pre-existing) |
| `bun run typecheck` | pass |
| `npx vitest run` | **28 files, 126/126 tests pass** |

### Risiko residual

| Risiko | Catatan |
|---|---|
| NIM validation inkonsistensi (`isValidNim` digit-only vs `parsePaymentCsv` alfanumerik) | Tidak diperbaiki — requires domain keputusan apakah NIM bisa alfanumerik; saat ini NIM kampus hanya digit, jadi tidak berdampak |
| Race condition `signUp` (`checkNimAvailable` bukan lock) | Sudah termitigasi oleh unique constraint DB + error handling di `RegisterView` |
| UAT on-device | Masih sisa — login NIM, review Kaprodi, assign pembimbing, import CSV, unduh panduan, push notification |

## 13. Security remediation — Stage 2 runtime audit (2026-11-24)

Audit Cloudflare `security-audit-skill` dilanjutkan dari source-only (Tahap 1) ke eksekusi runtime terbatas pada project produksi `jskixyjnkeuvfqqtvdvs` dengan akun/data dummy ber-prefix `sa-`. Guard `ALLOW_PRODUCTION_SECURITY_TESTS=true` + project-ref; cleanup `finally` terverifikasi **0 residu** (profiles, proposals, supervisors, payment imports, push subscriptions, auth users, storage references). Tiga akun admin yang sudah ada tidak berubah dan tidak ada admin baru dalam 24 jam. Remediasi dikomit sebagai `8a2767e`, dengan follow-up NV-04 `32cb178`.

### Baseline dan hasil

| Tahap | Hasil |
|---|---|
| Tahap 1 (source-only) | 10 `needs_validation`, 4 `rejected`; 0 confirmed |
| Tahap 2 (runtime, sebelum fix) | 44 checks — **29 PASS / 15 FAIL / 0 SKIP** |
| Setelah remediasi `0036` + Edge deploy | 46 checks — **46 PASS / 0 FAIL / 0 SKIP** |

Temuan yang ditutup:

| ID | Temuan | Perbaikan |
|---|---|---|
| NV-11 | Signup publik dengan metadata `role=admin` menjadi admin | `handle_new_user` selalu membuat `student`; promosi staf hanya via service role/`db-clean` profile upsert |
| NV-01 | Mahasiswa self-approve `status=approved` (insert/update) | trigger `guard_proposal_status_transition`: insert hanya `draft`; update hanya `draft/revision_required → submitted` |
| NV-03 | Referensi bisa ditambah setelah submit | policy `proposal_references` mensyaratkan `draft/revision_required` |
| NV-05/06/07/10 | PII/agregat lintas role | `search_students` & `admin_dashboard_stats` admin-only; `check_student_eligibility` caller-scoped; `push_subscriptions` own-only |
| NV-12/13 | Kaprodi ubah `submission_stage`; Admin panggil `decide_proposal` | guard menolak kolom keputusan di luar RPC; `decide_proposal` Kaprodi-only |
| NV-14 | CSV valid gagal `unmatched_count`; CSV tanpa `nim` partial write | `coalesce(array_length(...),0)`; tolak file tanpa NIM sebelum insert batch |
| NV-02 | Bucket `references` tidak ada | bucket private + policy owner/reviewer; unduhan memakai signed URL 10 menit |
| NV-09 | Student bisa `push-diag` | Edge function mensyaratkan admin JWT |
| NV-04 | Student bisa `push-notify` ke `user_id` Kaprodi | target `user_id` ditolak; student `role=kaprodi` wajib `event=proposal_submitted` + proposal milik sendiri, konten di-override server |

### Perubahan kode

| Area | File | Perubahan |
|---|---|---|
| Migrasi | `supabase/migrations/0036_security_hardening.sql` | auth trigger, proposal guards, RPC boundaries, RLS, storage bucket/policies, import fix |
| Edge | `supabase/functions/push-notify/index.ts` | caller/target authorization; student tidak bisa address `user_id` |
| Edge | `supabase/functions/push-diag/index.ts` | admin-only diagnostics |
| Klien | `src/lib/supabase/references.ts` | `referenceFileUrl` → `createSignedUrl` 600 detik |
| UI | `ReferenceManager.vue`, `ReviewDetail.vue` | buka PDF via signed URL, bukan public URL |
| Harness | `scripts/verify-security-and-rules.ts` | 44-check runtime suite, production guard, cleanup |

### Verifikasi

| Gate | Hasil |
|---|---|
| Runtime suite | **46/46 PASS**, cleanup 0 residue |
| `bun run typecheck` | clean |
| Focused ESLint | 0 errors |
| Vitest | **28 files / 126 tests pass** |
| Build | PASS (`dist/sw.js`, 68 precache entries); scan `dist` tanpa `service_role`/VAPID private |
| Migrasi remote | `0036` applied; Edge `push-diag`/`push-notify` deployed |
| Deploy frontend | `https://pengajuskripsiuncp.vercel.app` → 200; remote bundle matches the local build |

### Stage 3 browser/E2E (2026-11-24)

- Harness `e2e@0.24.0` + `@e2e-dev/web` (Chromium 159) di local production build `http://127.0.0.1:4173`; dummy prefix `e2e-mwu5mb66`, cleanup **0 residu**.
- **13/13 PASS**: 3 session setup + 10 tes (B-01 redirect/expiry, B-02 RLS rendering, B-03 role isolation, B-04 stored HTML, B-05 SW, B-06 prompt, B-07 mobile/desktop/dark/print).
- Playwright supplement: offline reload (`online=false`, dashboard + banner), print PDF nyata (putih, hitam, Times, border 0, kop 3 kolom, `.no-print` hilang), PWA prompt + snooze + auth-route suppression, expired token → `/login?redirect=/mahasiswa`.
- **Partial:** B-05 draft Dexie save/reload + double-submit + stale conflict; B-06 repeated TabShell listener stress; on-device Android/iOS UAT. Full evidence: `STAGE3-E2E.md`, `stage3-artifacts/`.

### Risiko residual / belum selesai

- **NV-04:** ditutup penuh — student hanya bisa memicu event `proposal_submitted` untuk proposal miliknya yang sudah submitted; judul/isi/url di-override server.
- **Deploy frontend:** selesai — push `8a2767e` + follow-up `32cb178` memicu Vercel; HTML produksi memakai bundle lokal yang sama (HTTP 200), termasuk event push NV-04.
- **Tahap 3:** core Chromium PASS (13/13 + supplement); residual B-05 draft/idempotency, B-06 repeated-listener, dan on-device UAT.
- **Advisor:** 58 WARN / 0 ERROR tetap baseline; `NV-13` kini Kaprodi-only (jika Admin butuh override, perlu keputusan produk + migrasi baru).
- **Audit artifacts:** `STAGE3-E2E.md`, `stage3-artifacts/`, `STAGE2-RESULTS.md`, `NEEDS-VALIDATION.md`, `REMEDIATION-PLAN.md` di `C:\Users\Agung Prasetyo\security-audit-skill\My-Web-Skripsi-PWA\run-1\`.

## 14. Modernisasi UI dan audit frontend (2026-11-26)

Audit mengikuti 27 tampilan pada manifest dokumentasi visual. Chromium memeriksa tema terang dan gelap pada lebar 320, 390, 768, serta 1440 px. Browser menggunakan build lokal dan fixture data fiktif. Uji luring menggunakan Workbox dan IndexedDB browser dengan respons profil yang meniru hasil cache Workbox.

| Dampak | Skenario | Perbaikan |
| --- | --- | --- |
| Tinggi | Buka dashboard mahasiswa ketika daftar pengajuan sudah ada di cache. Pesan periode kosong dapat muncul meskipun semester aktif tersedia. | Muat periode secara independen. Gunakan pesan tersendiri saat data gagal dimuat. |
| Tinggi | Edit draf luring ketika tab atau perangkat lain sudah mengubah pengajuan di server. | Simpan versi server terakhir yang diedit. Saat konflik, tampilkan versi server dan sediakan salinan draf lokal. |
| Tinggi | Konfirmasi pengiriman dua kali saat pemeriksaan referensi masih berlangsung. | Ambil kunci sebelum permintaan pertama dan kirim jika versi dan status draf masih sesuai. |
| Sedang | Periksa formulir yang belum lengkap, atau buka daftar pilihan saat ruang layar sempit. | Tautkan kesalahan ke kolom terkait, hubungkan label dengan input, dan sesuaikan posisi daftar dengan ruang yang tersedia. |
| Sedang | Admin mengubah minimum referensi atau pengguna membuka formulir yang baru mendapat ID server. | Penghitung mengikuti konfigurasi aktif. Daftar dimuat kembali ketika ID pengajuan berubah. |
| Sedang | Pindah dari tab saat daftar pilihan terbuka atau terima banner saat navigasi bawah aktif. | Tutup daftar dan lepaskan listener saat deaktif. Tempatkan banner di atas navigasi atau aksi formulir. |
| Sedang | Gunakan keyboard untuk memilih notifikasi atau baca teks petunjuk pada tema terang. | Notifikasi menggunakan kontrol yang dapat difokuskan. Teks pendukung menggunakan token dengan kontras lebih tinggi. |

Matriks rute lulus pada 216 kombinasi. Pemeriksaan mencakup halaman kosong, pengalihan yang tak terduga, overflow dokumen, serta exception JavaScript. Lighthouse mobile pada halaman login mencatat 99 untuk performa dan 100 untuk aksesibilitas. Pengujian dengan Supabase staging, penyedia OAuth/OTP, Web Push aktual, serta perangkat fisik Android dan iOS masih terbuka untuk verifikasi rilis.

Alur fixture yang lulus mencakup validasi formulir, pemulihan draf setelah muat ulang luring, pengiriman ganda, konflik versi, navigasi Admin, persetujuan Kaprodi, penetapan pembimbing, Lampiran 2, fokus keyboard pada pemulihan kata sandi, dan pratinjau CSV. Lampiran 1 dan 2 dicetak dari Chromium dalam tema gelap dan judul pengajuan demo terdeteksi di kedua PDF.

## 15. Audit pengalaman pengguna mahasiswa, Kaprodi, dan admin (2026-11-27)

Prioritas tertinggi adalah mencegah pengumuman terkirim ketika Admin memilih menyimpannya sebagai jadwal, lalu membuat pengelolaan formulir, verifikasi, dan dialog tinjauan dapat dioperasikan dengan keyboard. Temuan berjumlah **5 P1, 8 P2, dan 1 P3**. Tidak ditemukan penghambat yang menghentikan seluruh portal (P0) pada skenario yang diperiksa.

### Cakupan dan hasil browser

Audit menggunakan build lokal, Chromium, dan data simulasi. Matriks mencakup **27 tampilan × 5 lebar (320, 390, 768, 1024, 1440 px) × 2 tema = 270 kombinasi**. Semuanya membuka rute dan tab yang diharapkan, memiliki konten, memakai tema yang benar, dan bebas luapan pada tingkat dokumen serta exception JavaScript yang tertangkap. Temuan di bawah mencakup masalah di dalam komponen yang masih dapat terjadi pada halaman yang lolos matriks.

| Peran | Pemeriksaan dan hasil |
| --- | --- |
| Umum | Masuk, Daftar, Lengkapi Profil, dan Portal Staf dibandingkan di desktop dan mobile. Pada pemulihan kata sandi mahasiswa 320 px, fokus masuk ke email, kembali saat Escape, lalu pindah ke kotak pertama dari enam digit setelah permintaan kode simulasi. |
| Mahasiswa | Beranda memberi konteks kelayakan dan periode. Tautan ringkasan validasi memfokuskan kolom bermasalah. Draf bertahan setelah muat ulang tanpa internet, tersimpan kembali setelah tersambung, dan salinan lokal dapat dibuka saat ada perubahan versi. Pengiriman ganda menghasilkan satu pengajuan di fixture. |
| Kaprodi | Antrean dan detail dapat dibuka dari layar sempit. Dialog persetujuan menjelaskan bahwa Admin yang menetapkan pembimbing. Judul dan nama yang panjang diuji pada 320 px. Catatan revisi yang dikirim Kaprodi muncul pada formulir mahasiswa. |
| Admin | Seluruh 12 tampilan pada manifest dibuka. Pemilih bagian di mobile, persetujuan satu permintaan verifikasi, penugasan dua pembimbing, dan pratinjau CSV dengan kolom `nim` dan `paid_at` berjalan dengan fixture. Penjadwalan dan pengurutan pertanyaan diuji lewat interaksi terarah. |
| Cetak dan aksesibilitas | PDF dari tema gelap berisi dua halaman Lampiran 1 dan satu halaman Lampiran 2. Teks pengajuan demo ada pada kedua PDF. Kontrol cetak tidak muncul dalam teks PDF. Sampel judul tiap peran memiliki kontras 15,53:1 di tema terang dan 9,70:1 di tema gelap. Label tingkat persetujuan Kaprodi terukur 4,58:1 dan 4,94:1. |

Pada emulasi sentuh 390 px, tautan menuju Daftar, aksi Tinjau untuk Kaprodi, dan pemilih bagian Admin bisa diaktifkan. Target sentuh 44 px dipakai sebagai tolok ukur desain portal. Penilaian WCAG untuk target minimum juga mempertimbangkan jarak dan pengecualian. Uji pembesaran menggunakan ukuran font akar 200% di Chromium sebagai simulasi. Hasil ini memberi bukti pada sampel yang diperiksa. [Target sentuh W3C](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) · [Reflow W3C](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) · [Kontras teks W3C](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)

### Temuan dan kriteria perbaikan

**Bukti browser** berarti perilaku diamati di Chromium dengan fixture. **Bukti kode** berarti cabang atau teks ditemukan di sumber dan pemicunya diketahui. P1 berdampak langsung pada keberhasilan tugas, aksi berisiko, atau aksesibilitas. P2 menyebabkan kebingungan, hambatan lokal, atau pekerjaan tambahan. P3 menyangkut konsistensi visual.

| ID | Peran dan lokasi | Pemicu, hasil, dan dampak | Kriteria perbaikan |
| --- | --- | --- | --- |
| UX-01 · P1 | Admin · Kelola Notifikasi | **Browser.** Isi judul, aktifkan “Jadwalkan pengiriman”, biarkan waktu kosong, lalu tekan “Simpan jadwal”. Aplikasi membuat pengumuman dengan `scheduled_at: null` dan memanggil `send_manual`. Admin bisa mengirim ke semua mahasiswa sebelum waktu yang dimaksud. [Kode pengumuman](../src/features/admin/AdminNotifications.vue#L57) | Saat penjadwalan aktif, wajibkan waktu yang valid dan belum lewat. Fokuskan kolom yang perlu diperbaiki. Waktu kosong atau tidak valid menghasilkan nol permintaan untuk membuat atau mengirim pengumuman. Jadwal valid hanya disimpan. Pengiriman segera mengikuti aksi “Kirim sekarang”. |
| UX-02 · P1 | Admin · Kelola Notifikasi, Verifikasi, dan pengaturan | **Browser dan kode.** Fokuskan sakelar penjadwalan dengan keyboard. Pohon aksesibilitas hanya mengumumkan `switch [checked]`, walaupun teks visual “Jadwalkan pengiriman” ada di sampingnya. Pola serupa terlihat pada PDK dan registrasi aktif. Admin yang memakai pembaca layar dapat keliru mengubah pengaturan. [Jadwal pengiriman](../src/features/admin/AdminNotifications.vue#L277) · [Sakelar verifikasi](../src/features/admin/AdminVerification.vue#L294) | Hubungkan label yang terlihat ke setiap sakelar dengan nama yang stabil dan unik dalam konteksnya. Pembaca layar mengumumkan nama serta status aktif atau nonaktif. Space tetap mengubah status. |
| UX-03 · P1 | Admin · Penyusun Formulir | **Browser.** Fokuskan “Seret untuk mengubah urutan” pada pertanyaan dengan Tab. Coba Enter, Space, dan panah bawah. Urutan empat pertanyaan tetap sama dan tidak ada aksi alternatif yang terlihat. Admin yang mengandalkan keyboard tidak dapat menyelesaikan pengurutan. [Pegangan pengurutan](../src/features/admin/AdminFormFields.vue#L323) | Sediakan aksi “Pindah ke atas” dan “Pindah ke bawah” yang dapat dipakai lewat klik, sentuhan, dan keyboard. Simpan urutannya, pertahankan fokus pada pertanyaan yang dipindahkan, dan umumkan posisi barunya. |
| UX-04 · P1 | Kaprodi · Tinjau Pengajuan | **Browser.** Pada lebar 320 px, fokuskan “Setujui”, buka dengan Enter, lalu gunakan Tab dan tutup dengan Escape. Fokus tertahan di dialog saat terbuka, tetapi setelah dialog ditutup fokus jatuh ke `body`. Pengguna harus menavigasi kembali ke tombol keputusan. [Dialog keputusan](../src/features/kaprodi/ReviewDetail.vue#L536) | Setelah Escape atau “Batal”, kembalikan fokus ke tombol yang membuka dialog. Verifikasi untuk Setujui, Revisi, dan Tolak dengan animasi normal dan reduced motion. |
| UX-05 · P1 | Admin · Verifikasi | **Browser.** Paksa pemuatan daftar gagal. Halaman menampilkan “database temporarily unavailable” bersamaan dengan “Tidak ada permintaan verifikasi yang menunggu.” Admin dapat mengira antrean sudah kosong. [Pemuatan daftar](../src/features/admin/AdminVerification.vue#L84) · [Status kosong](../src/features/admin/AdminVerification.vue#L343) | Bila pemuatan gagal, tampilkan pesan Indonesia dengan “Coba lagi”. Tampilkan pesan antrean kosong hanya setelah pemuatan berhasil dan hasilnya kosong. |
| UX-06 · P2 | Mahasiswa · Lengkapi Profil dan penanganan galat bersama | **Browser dan kode.** Saat penyimpanan profil mendapat respons simulasi bahwa fungsi tidak tersedia, mahasiswa melihat instruksi menjalankan skrip SQL. Galat untuk pengaitan Google dan pengiriman pengumuman juga punya cabang yang menyebut pengaturan Supabase, Edge Function, CORS, atau teks galat mentah. Pesan tersebut tidak menyediakan langkah pemulihan yang sesuai dengan akses pengguna portal. [Penerjemah galat](../src/lib/supabase/errors.ts#L83) | Pesan layar menyebut tindakan yang gagal dan kapan harus mencoba lagi atau menghubungi admin. Simpan rincian teknis pada alat diagnostik. Uji galat yang dikenal dan galat tak dikenal pada kedua peran yang terdampak. |
| UX-07 · P2 | Umum · Portal Staf | **Browser.** Di lebar 390 px, contoh email staf memakai domain `student.uncp.ac.id`. Tombol lihat kata sandi terukur 32 × 32 px dan “Lupa kata sandi?” 90 × 17 px. Halaman mahasiswa sudah memakai target sentuh lebih besar. Contoh email menyulitkan staf membedakan kredensial yang diminta. [Formulir staf](../src/features/auth/StaffLoginView.vue#L125) | Pakai contoh yang jelas untuk email staf atau sebut “Email staf terdaftar”. Area sentuh kedua aksi minimal 44 px pada sumbu yang relevan dan fokus keyboard terlihat. |
| UX-08 · P2 | Admin dan halaman bersama · Pemberitahuan luring | **Browser.** Dengan service worker baru pada 390 px, banner “Siap digunakan offline” menutupi bagian bawah konten, termasuk baris tombol impor di Pembayaran dan pengiriman di Kelola Notifikasi. Pengguna harus menggulir atau menutup banner untuk melihat aksi. [Posisi banner](../src/components/PwaPrompt.vue#L84) · [Banner siap luring](../src/components/PwaPrompt.vue#L231) | Saat banner tampil, aksi utama dan indikator fokus tetap terlihat serta dapat ditekan, termasuk dekat navigasi bawah. Tempatkan status singkat dalam aliran halaman atau sisakan ruang pada konten. |
| UX-09 · P2 | Mahasiswa · Navigasi mobile | **Browser.** Di Pengajuan Saya pada 390 px, besarkan font akar ke 200% dalam kedua tema. Tombol “Ajukan” membesar hingga menimpa sebagian area Pengajuan dan label Notifikasi melampaui lebarnya. Judul halaman utama tetap terbaca. [Navigasi bawah](../src/components/BottomNav.vue#L120) | Pada lebar 320 dan 390 px dengan pembesaran, setiap tautan dan tombol dapat dibaca, difokuskan, dan ditekan tanpa tertutup kontrol tetangga. |
| UX-10 · P2 | Mahasiswa dan Kaprodi · Lampiran 1 dan 2 | **Browser.** Pada mahasiswa di lebar 320 px, teks kop kedua lampiran melewati batas isi kop sekitar 17–19 px. Kop Lampiran 1 mencapai tinggi 242 px karena kolom teks menyempit. Pratinjau menjadi sulit dipindai. PDF desktop tetap berisi dokumen yang diharapkan. [Kop Lampiran 1](../src/features/proposals/LampiranSatu.vue) · [Kop Lampiran 2](../src/features/proposals/LampiranDua.vue#L165) | Susun logo dan kop agar teks berada dalam batas isi pratinjau pada 320 px. Pertahankan hasil cetak dengan benar dan pastikan blok tanda tangan tetap utuh. |
| UX-11 · P2 | Semua peran · Pusat Notifikasi | **Kode dan browser.** Masuk ke pusat Notifikasi menandai semua item sudah dibaca sebelum dan sesudah memuat daftar. Lencana hilang saat halaman dibuka dan “Tandai Semua Dibaca” umumnya tidak tersedia lagi. Pengguna sulit mengenali pesan yang sebenarnya belum sempat dibaca. [Perilaku saat membuka pusat Notifikasi](../src/features/notifications/NotificationsView.vue#L39) | Selaraskan perilaku dan label. Pilihan yang diusulkan adalah tandai per item saat dibuka dan pertahankan aksi “Tandai semua sudah dibaca” untuk tindakan massal. Uji lencana dan status item pada masuk ulang dan pembaruan daftar. |
| UX-12 · P2 | Semua peran · Teks status dan notifikasi | **Browser dan kode.** Profil menyebut “Notifikasi Push”, Admin melihat “in-app + push” dan “Cron”, Kaprodi melihat “Antrian review”, dan konflik draf menawarkan “Gunakan Versi Server”. Pusat Notifikasi dan halaman pengiriman Admin memakai judul “Notifikasi” yang sama. Di sisi mahasiswa, proposal Terkirim mendapat judul notifikasi “Proposal Sedang Ditinjau” dengan isi “berstatus Terkirim”. Label ini menyulitkan pengguna memahami fungsi, pihak yang bertindak, dan keadaan pengajuan. [Profil](../src/features/profile/ProfileView.vue#L289) · [Judul notifikasi](../src/stores/notifications.ts#L92) · [Konflik draf](../src/features/proposals/ProposalForm.vue#L540) | Terapkan padanan pada tabel di bawah, termasuk nama yang dibaca pembaca layar. Bedakan pusat Notifikasi dari “Kelola pengumuman”. Pastikan Terkirim dan Sedang Ditinjau memiliki judul notifikasi masing-masing. Tunjukkan pihak yang bertindak dan hasil berikutnya pada status Disetujui dan Selesai. |
| UX-13 · P2 | Kaprodi · Ringkasan antrean | **Browser dan kode.** Tunda permintaan proposal dan amati angka awal sebelum data masuk. Ringkasan menampilkan 0, 0, dan 0%, lalu berubah menjadi 1, 1, dan 100% setelah respons simulasi. Bila permintaan hitung gagal, kode juga memakai nol sebagai nilai pengganti. Kaprodi dapat membaca keadaan memuat atau gagal sebagai hasil operasional. [Pemuatan metrik](../src/features/kaprodi/KaprodiDashboard.vue#L50) | Tampilkan status memuat saat belum ada data. Tampilkan bantuan untuk mencoba kembali saat nilai tidak tersedia. Gunakan 0 dan 0% hanya saat nilainya memang nol. |
| UX-14 · P3 | Admin · Penyusun Formulir | **Kode dan browser.** Pertanyaan yang terbuka memakai garis tebal satu sisi yang berbeda dari kartu lain. Penanda ini terlihat pada pratinjau mobile, tetapi status buka dan tutup tidak disampaikan oleh tombol judul. [Kartu pertanyaan](../src/features/admin/AdminFormFields.vue#L330) | Gunakan pola ekspansi yang seragam berupa ikon, status ekspansi yang dapat dibaca, dan batas kartu yang konsisten. |

### Usulan teks sebelum dan sesudah

| Di layar | Sebelum | Usulan |
| --- | --- | --- |
| Profil, sakelar dan pembaca layar | Notifikasi Push / Aktifkan notifikasi push | **Notifikasi di perangkat**. “Terima pemberitahuan di perangkat ini saat portal ditutup.” Nama sakelar “Notifikasi di perangkat”. |
| Profil, izin ditolak | Izin notifikasi ditolak. | “Izinkan notifikasi untuk portal ini di pengaturan browser. Pemberitahuan tetap tersedia di menu Notifikasi.” |
| Admin, pengumuman berhasil | Pengumuman dikirim ke mahasiswa (in-app + push bila aktif). | “Pengumuman muncul di menu Notifikasi mahasiswa. Mahasiswa yang mengizinkan notifikasi juga dapat menerimanya di perangkat.” Gunakan setelah respons menyatakan pengiriman berhasil. |
| Admin, aturan pengiriman | Cron akan menjalankan sesuai jadwal. | “Pengingat dikirim otomatis sesuai jadwal yang Anda atur.” |
| Admin, jalankan aturan | Aturan dijalankan sekarang (mode uji / paksa). | “Pengingat diproses sekarang.” Bila aksi mengirim pesan nyata, konfirmasikan penerima dan akibatnya sebelum proses dijalankan. |
| Admin, aturan pembayaran | fallback ke flag manual | “Jika pembayaran belum tercatat, sistem memakai status registrasi yang ditandai Admin.” |
| Admin, impor pembayaran | Periode akademik (target import) / format tanggal ISO | “Periode pembayaran” / “Tanggal pembayaran dalam format TTTT-BB-HH, misalnya 2026-11-27.” Pertahankan nama kolom CSV `paid_at` dari format yang diterima. |
| Kaprodi, ringkasan | Antrian review | “Pengajuan menunggu tinjauan”. |
| Mahasiswa, draf luring | Draf tersimpan di perangkat. Menunggu sinkronisasi. | “Draf tersimpan di perangkat ini. Draf akan diperbarui di portal saat koneksi kembali.” |
| Mahasiswa, konflik draf | Gunakan Versi Server | “Buang salinan di perangkat”. Sebelum konfirmasi, tampilkan “Pengajuan terbaru di portal tetap tersedia. Salinan di perangkat ini akan dihapus.” |
| Mahasiswa, pengajuan baru terkirim | Proposal Sedang Ditinjau / berstatus Terkirim | “Pengajuan terkirim”. “Pengajuan Anda menunggu tinjauan Kaprodi.” Gunakan “Sedang ditinjau Kaprodi” setelah tinjauan benar-benar dimulai. |
| Mahasiswa, tahap pembimbing | Disetujui / Selesai | “Judul disetujui” dengan keterangan “Admin belum menetapkan pembimbing” / “Pembimbing ditetapkan” dengan aksi “Cetak Form Judul”. |
| Pemulihan kata sandi | Verifikasi Kode OTP / Kirim Ulang OTP | “Masukkan kode verifikasi” / “Kirim ulang kode”. Sebutkan bahwa kode enam digit dikirim melalui email. |
| Lengkapi Profil, fitur gagal dimuat | Jalankan scripts/fix-google-auth-rpc.sql di Supabase SQL Editor, lalu refresh halaman. | “Profil belum bisa disimpan. Coba lagi beberapa saat. Jika masih gagal, hubungi admin prodi.” |
| Admin, daftar verifikasi gagal | database temporarily unavailable / Tidak ada permintaan verifikasi yang menunggu. | “Daftar verifikasi belum bisa dimuat. Coba lagi.” |

### Urutan perbaikan dan batas verifikasi

1. Perbaiki UX-01 dan UX-05 agar pengiriman dan keputusan administratif sesuai dengan maksud pengguna.
2. Tangani UX-02, UX-03, dan UX-04 dengan pola label, alternatif pengurutan, dan pemulihan fokus yang bisa diuji ulang.
3. Selaraskan bahasa, umpan balik, tata letak mobile, dan pratinjau lampiran. Gunakan temuan UX-06 sampai UX-14 sebagai kriteria penerimaan.

Pemindaian kode Impeccable menandai garis kartu dan dua kurva animasi. Garis kartu ditinjau pada layar Formulir. Kurva animasi dicatat sebagai masukan visual, tanpa bukti bahwa animasinya menghambat tugas. Dengan reduced motion, animasi pembuka pada layar autentikasi diuji pada kondisi diam, sementara kerangka pemuatan Kaprodi masih memiliki nama animasi `pulse` dan mengikuti aturan pengurangan durasi global.

Bukti lokal disimpan dalam `.frontend-qa.local/ux-evidence/`, termasuk `matrix.json`, `probes.json`, `extended.json`, `admin-student.json`, `touch.json`, tangkapan layar, dan kedua PDF. Build dan pemeriksaan tipe selesai. Lint mencatat 0 error dan 220 peringatan. Izin notifikasi ditolak disimulasikan melalui API browser. Audit perangkat fisik, login Google dan pengiriman kode email aktual, serta pengiriman notifikasi ke perangkat masih mengikuti pemeriksaan staging dan UAT pada `TASKS.md`.

## 16. Audit tema dan transisi lintas peran (2026-11-27)

Matriks Chrome dengan data sintetis mencakup 27 tampilan per peran dan rute, lima lebar layar dari 320 sampai 1440 px, serta tema terang dan gelap. Seluruh 270 kombinasi memuat rute yang tepat tanpa galat JavaScript atau halaman melebar. Pemeriksaan ulang 108 kombinasi pada 320 dan 1440 px juga memastikan tidak ada pemilih tanggal atau waktu bawaan, daftar pilihan bawaan, panel `details`, maupun kontrol unggah polos yang tampil.

- **Admin.** Dialog penghapusan pengumuman, dosen, dan panduan memakai tema aplikasi. Dialog panduan tetap memerlukan frasa konfirmasi. Input jadwal memvalidasi tanggal dan waktu. Pratinjau CSV memakai panel yang dapat dibuka lewat keyboard.
- **Kaprodi dan mahasiswa.** Filter, opsi referensi, dan navigasi profil memakai transisi singkat. Target sentuh filter, tombol Tinjau, dan aksi cetak diperbesar.
- **Aksesibilitas.** Uji Chrome mencakup dropdown Admin lewat keyboard, fokus yang kembali setelah Escape, dropdown di dalam dialog edit mahasiswa, pemulihan sandi pada 320 px, dan pengurangan gerak.

Uji regresi mencakup tambah dan hapus sitasi, PDF publik, tombol luring, pengiriman setelah verifikasi ulang, hasil kemiripan dan tombol coba lagi, serta URL PDF di hasil cetak Lampiran 1. Build PWA menghasilkan service worker dengan 72 entri precache. Suite Vitest lulus 161 tes. Lint kode sumber mencatat 0 galat dan 590 peringatan.

Bukti audit dan tangkapan layar ada di `.frontend-qa.local/frontend-theme-motion/`. Pengujian browser memakai simulasi ukuran layar di Chrome. Android dan iOS fisik masih tercatat pada tugas UAT.

## 17. Audit menyeluruh full-stack dan pengujian E2E (2026-12-13)

Audit menyeluruh dilakukan pada tiga lapisan secara paralel (Frontend, Backend/Edge Functions/PWA/CLI, dan Database/RLS migrasi `0001`–`0040`) setelah implementasi onboarding akademik terpadu (Google + NIM → `/lengkapi-profil`). Seluruh temuan P0–P3 yang terkonfirmasi diperbaiki dengan praktik terbaik dan diverifikasi melalui unit test serta suite E2E browser baru berbasis [`e2e-inc/e2e`](https://github.com/e2e-inc/e2e) (`e2e@0.26.1` + `@e2e-dev/web@0.17.2`).

### Perbaikan utama per lapisan

| Lapisan | File utama | Perbaikan yang diterapkan |
| --- | --- | --- |
| **Database & RLS** | `0040_student_academic_onboarding_all_methods.sql`, `0041_db_audit_hardening.sql`, `supabase/tests/*.sql` | Penanda lokal-transaksi onboarding RPC; pencabutan overload 3-arg `complete_google_student_profile`; pengerasan guard kolom/status proposal (`revision_required→draft` ditutup, hapus draf mensyaratkan `submitted_at is null`); indeks unik `one_non_rejected_proposal_per_period`; validasi `min_words` hanya saat kolom opsional tidak kosong; perbaikan 3VL `NULL <>` + `FOR UPDATE` pada `decide_proposal` & `assign_proposal_supervisors`; RPC atomik `review_eligibility_verification` & `upsert_my_push_subscription`; proteksi periode aktif & batas 5000 baris pada `import_payments` + resync rollover pada `set_current_academic_period`; pencabutan 5 privilege bocor `anon`/`PUBLIC`; penyempitan 10 policy `TO PUBLIC` → `TO authenticated`; batas 10 MB PDF di bucket `guides`; FK staf `ON DELETE SET NULL`; dan pembersihan indeks duplikat/panas. |
| **Edge Functions, PWA & Hosting** | `supabase/functions/_shared/cors.ts`, `push-notify`, `notification-dispatch`, `delete-ghost-user`, `push-diag`, `public/push-sw.js`, `vercel.json`, `vite.config.ts` | CORS allowlist bersama + `OPTIONS` preflight di `push-notify`; perbandingan `x-cron-secret` constant-time; blokir `send_manual` dari cron; klaim atomik `notification_rule_runs` (`23505`); paginasi & chunking 150-ID `push-notify`; cek `eligibility_verification_requests` di `delete-ghost-user`; sanitasi URL klik & error 500; header keamanan OWASP + CSP & `no-cache` `/push-sw.js` di `vercel.json`; penghapusan cache Workbox `supabase-api` untuk mencegah kebocoran PII perangkat bersama; serta pengerasan `scripts/db-clean.ts` (hapus auto-heal destruktif & eskalasi `user_metadata.role`). |
| **Frontend & Layanan Klien** | `stores/auth.ts`, `stores/sync.ts`, `stores/notifications.ts`, `router/index.ts`, `lib/formValidation.ts`, `lib/supabase/*`, seluruh view auth/mahasiswa/profil/Kaprodi/Admin | Penutupan bypass `assertStudentRole` & `router` saat `role === null`; penutupan `showGhostPrompt` & tombol "Keluar / Ganti Akun" di `/lengkapi-profil`; penutupan pengecualian FW-01 (`StaffLoginView.vue` memakai `isStaffPortalEnabled()`); dukungan ganti kata sandi berbasis kata sandi lama untuk akun NIM sintetis (`@student.uncp.ac.id`); pemindahan banner `?linked=1` di `ProfileView`; dukungan panduan `"Tampil selalu"` di `StudentDashboard`; penyelesaian periode otomatis pada draf luring di `sync.ts`; dukungan status `'completed'` di `notifications.ts`; fallback dosen belum ditentukan & `break-inside-avoid` pada `LampiranDua`; validasi `min_semester`/`min_sks`, paginasi server `AdminStudents`, `emit('updated')` + UTF-8 BOM + `DD/MM/YYYY` di `AdminPayments`, dialog konfirmasi hapus tema & guard drag-vs-select di Admin; dan perbaikan kontras mode gelap. |
| **Kebersihan Repositori** | Workspace & `scripts/` | Penghapusan artefak lokal/cache yang tidak terpakai (`.frontend-qa.local/`, `dev-dist/`, `graphify-out/`, `scripts/audit-results/`), 18 skrip usang/berbahaya (termasuk `scripts/fix-*.sql` dan skrip Stitch Python), 4 berkas mati di `src/`, serta pensiun toolchain Stitch (`.agents/`, `.stitch/`, `.cursor/`, `skills-lock.json`). Dokumen skripsi di `docs/` tetap dipertahankan utuh. |

### Verifikasi

| Gate | Hasil |
| --- | --- |
| `bun run typecheck` (`vue-tsc --noEmit`) | **PASS (0 errors)** |
| `bun run lint` (`eslint . --ext .ts,.vue`) | **PASS (0 errors)** |
| `bunx vitest run --no-file-parallelism` | **37 files / 182 tests PASS** |
| `bun run build` (dengan `TEMP` writable di Windows) | **PASS (`dist/sw.js`, 73 precache entries)** |
| `bun run test:e2e` (`e2e@0.26.1` + `@e2e-dev/web@0.17.2`, Chromium) | **4 files / 16 tests PASS** (8.50s) |

### Deploy produksi & verifikasi remote (2026-12-13)

- **Supabase Produksi (`skripsi-proposal-ucp` / `jskixyjnkeuvfqqtvdvs`):** Migrasi `0040` dan `0041` diterapkan (`41/41` lokal = remote). Keempat Edge Function diperbarui bersama `_shared/cors.ts`: `delete-ghost-user` (v4), `push-notify` (v14), `push-diag` (v7), dan `notification-dispatch` (v8); seluruh 5 fungsi berstatus `ACTIVE`.
- **Verifikasi remote:** `db advisors` turun dari 58 WARN menjadi **49 WARN / 0 ERROR** (hanya `check_nim_available` dan `get_nim_registration_info` yang dapat diakses `anon` sesuai kontrak); `bun run test:db` **12/12 PASS**; preflight `OPTIONS` `push-notify` mengembalikan HTTP `204` dengan `Access-Control-Allow-Origin: https://pengajuskripsiuncp.vercel.app`; keempat Edge Function mengembalikan HTTP `401` untuk panggilan anonim.
- **Vercel Produksi (`https://pengajuskripsiuncp.vercel.app`):** HTTP `200` dengan seluruh 6 header keamanan OWASP (`Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`) dan `/push-sw.js` `Cache-Control: public, max-age=0, must-revalidate`.
- **Catatan Staging (`evwppajopjpdwiwcfvay`):** `cli/login-role` mengembalikan `28P01` pada lingkungan staging sehingga migrasi `0040`–`0041` belum diterapkan ke staging.

