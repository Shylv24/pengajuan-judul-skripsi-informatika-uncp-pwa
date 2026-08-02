nfevwweftb	bn ubgbunbu

---
review_date: 2026-07-27
scope: Audit & Remediasi Menyeluruh (frontend, Supabase, Edge Functions, docs, tests)
baseline: lint 0 errors · typecheck pass · test 71/71 · build pass
migrations_remote: 0001–0014 applied · 0015 pending push
verdict: remediated — deploy 0015 + edge functions before production UAT
---
# REVIEW.md — Audit & Remediasi Menyeluruh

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
