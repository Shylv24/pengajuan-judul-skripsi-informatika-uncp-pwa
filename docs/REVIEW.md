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
