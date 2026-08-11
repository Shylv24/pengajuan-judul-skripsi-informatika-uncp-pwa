---
status: active
version: 0.3.0
last_updated: 2026-08-11
owners: [Agung Prasetyo — Prodi Informatika Universitas Cokroaminoto Palopo]
related: [README.md, AGENTS.md, DESIGN.md, REVIEW.md, DEPLOY.md]
---

# PLANNING.md — Skripsi Proposal PWA (Universitas Cokroaminoto Palopo)

> Digital thesis title proposal system for Informatics students at Universitas Cokroaminoto Palopo, replacing manual PDF print-and-submit workflow with a mobile-first PWA. Status: **Phase 5 (push & polish done; remaining: on-device UAT + set semester berjalan)**. Read this first.
> Human docs: README.md • Agent rules: AGENTS.md • UI: docs/DESIGN.md • Review log: docs/REVIEW.md • Deploy: docs/DEPLOY.md
>
> **Docs organization:** all markdown documentation lives in `docs/` (PLANNING, DESIGN, REVIEW, DEPLOY, Stitch guides, `docs/diagrams/`). Only `README.md` and `AGENTS.md` stay at repo root. This document is the single technical blueprint: architecture, data model, migrations, functional flows, security, and glossary. (The former `docs/dokumentasi.md` was merged here and into AGENTS.md on 2026-08-07.)

## Abstract (Ringkasan)

Mahasiswa Program Studi Informatika Universitas Cokroaminoto Palopo mengajukan judul skripsi melalui alur manual berbasis cetak formulir (Lampiran 1 & 2) yang diisi tangan dan diserahkan langsung kepada Ketua Program Studi (Kaprodi). Alur ini menimbulkan antrean yang tidak menentu, biaya cetak dan perjalanan, ketiadaan pelacakan status, serta arsip fisik yang rapuh. Penelitian ini merancang dan membangun sebuah **Progressive Web App (PWA)** *mobile-first* dan *offline-first* yang menggantikan alur kertas dengan formulir digital terstruktur yang selaras dengan template resmi. Sistem menekankan pengisian **Temuan Masalah** (≥ 300 kata) dan **Usulan Solusi** (≥ 200 kata), unggah referensi jurnal, verifikasi kelayakan, serta persetujuan Kaprodi secara asinkron dengan notifikasi *Web Push*. Arsitektur menganut pola *thin client, fat RLS*: seluruh aturan bisnis dan keamanan ditegakkan pada lapisan basis data (PostgreSQL + Row Level Security) melalui Supabase, sementara klien memperlakukan dirinya sebagai pihak tak-tepercaya.

**Rumusan masalah:** (1) bagaimana merancang sistem pengajuan judul skripsi digital yang selaras dengan template resmi (Lampiran 1 & 2) namun tetap fleksibel terhadap perubahan formulir; (2) bagaimana menjamin integritas aturan kelayakan dan transisi status pengajuan meskipun klien tidak tepercaya; (3) bagaimana menghadirkan pengalaman *mobile-first* yang tetap berfungsi pada koneksi tidak stabil (offline-first) dengan biaya kuota rendah.

**Tujuan:** (a) mendigitalkan formulir Lampiran 1 secara terstruktur dan dapat dikonfigurasi admin; (b) menegakkan kelayakan dan alur persetujuan pada lapisan basis data; (c) menyediakan penyimpanan draf offline yang tahan kehilangan koneksi; (d) memberi notifikasi status secara asinkron; (e) mengekspor Lampiran 2 (Form Judul) setelah disetujui.

**Manfaat:** bagi mahasiswa — pengajuan dan pelacakan dari ponsel kapan saja; bagi Kaprodi — peninjauan asinkron dengan notifikasi; bagi admin/prodi — rekap dan arsip digital yang terlacak dan tersimpan aman.

## Vision & Problem

Informatics students at Universitas Cokroaminoto Palopo currently submit thesis title proposals using a printed PDF template (Lampiran 1 & 2), filled by hand and delivered in person to the Head of Program (Kaprodi). This creates unpredictable queues, wasted travel and printing costs, opaque status tracking, and fragile physical archiving. Academic staff face inefficient recap and human-error-prone filing.

This PWA replaces the paper workflow with a structured digital form aligned to the official template — focusing on **Temuan Masalah** (≥300 words) and **Usulan Solusi** (≥200 words), journal reference uploads, and Kaprodi approval — while prioritizing high performance, low data usage, and offline-first draft saving on mobile devices.

**Research boundary:** This system is a **thesis title proposal submission platform only** — not a full skripsi lifecycle tool. It does not manage supervision quotas, bimbingan progress, or chapter submissions.

**Target users:** Informatics students (semester 7+), Kaprodi, prodi admin.

**Value proposition:** Students submit and track proposals from their phone anytime eligibility and schedule allow; Kaprodi reviews asynchronously with push notifications; all decisions are logged and searchable.

## Scope & Success Metrics

### In scope (v1)

- Role-based auth: student, kaprodi, admin (3 roles only — no lecturer login)
- Student signup/login via **NIM** (synthetic `{nim}@student.uncp.ac.id` for Supabase Auth; no campus email required)
- Optional **Google OAuth** for students (1 NIM ↔ 1 Gmail); staff (kaprodi/admin) use registered email + password only
- Manual eligibility verification queue: student requests → admin cross-checks → fills SKS/semester/PDK/registrasi/konsentrasi/angkatan
- [x] Digital form mirroring official Lampiran 1 fields (including Rencana Software via dynamic `form_fields` / `extra_answers`)
- Eligibility gate before submit (SKS, semester, PDK, registration)
- Admin-configurable submission days (day-of-week)
- Proposal workflow: draft → submit → Kaprodi review → approve / revise / reject
- Kaprodi approve / revise / reject titles only (no `submission_stage` UI; no supervisor assignment)
- Admin assigns Pembimbing I & II after approval (search/sort on Dosen + Mahasiswa tabs; **load visibility** for fair distribution, **no hard quota**)
- Journal reference list (≥5) + file upload per reference
- Offline draft persistence (IndexedDB) with online sync via `online` / `visibilitychange` (universal; including iOS)
- Web Push notifications via Supabase Edge Functions
- Export / generate Lampiran 2 (Form Judul) after approval
- Audit log of all Kaprodi actions

### Non-goals (explicit)

- §3 "Rencana Software/Aplikasi" as a hard-coded-only field — now admin-configurable via Formulir tab
- SIAKAD / campus ERP integration (v1 uses admin-managed profile flags)
- Native mobile apps (App Store / Play Store)
- Real-time chat between student and supervisor
- Legal digital signatures (status + audit log sufficient for v1)
- Multi-faculty / multi-program support
- Plagiarism detection or AI review
- Complex PDF generation beyond Lampiran 2 summary
- Supervision quota / bimbingan load management per lecturer
- Full skripsi monitoring (bab, progress bimbingan, sidang)
- Lecturer/dosen login or dashboard
- Algorithmic supervisor auto-assignment

### Success metrics

| Metric | Target | Validation |
|---|---|---|
| Lighthouse PWA score (mobile) | ≥ 90 | Lighthouse CI |
| First Contentful Paint (4G) | < 1.8s | Lighthouse |
| Initial JS bundle (gzip) | < 200 KB | `vite build` analyzer |
| Offline draft save latency | < 500 ms | Manual / E2E test |
| End-to-end submit → approve flow | Works on Chrome Android + Safari iOS | UAT checklist |
| Form word-count validation | Enforced server-side | API / RLS test |

## Architecture

### System overview

```
[PWA Client — Vue 3]
  ├── Views (role dashboards, proposal form)
  ├── Pinia (auth, draft, sync queue)
  ├── IndexedDB via Dexie (offline drafts + pending mutations)
  └── Service Worker (Workbox via vite-plugin-pwa)
         │
         ▼ HTTPS
[Supabase]
  ├── Auth (NIM/password for students; email login retained for staff/test)
  ├── PostgreSQL + RLS (all business rules enforced here)
  ├── Storage (journal reference PDFs)
  ├── Realtime (optional — not required v1)
  └── Edge Functions (Deno — Web Push on status change)
```

### Primary data flow — student submit

```
Student fills form → save draft to IndexedDB (always)
  → if online: upsert to Supabase proposals (status=draft)
  → on submit: eligibility check (client + RLS) + submission day check
  → status=submitted → Edge Function → push to Kaprodi
  → Kaprodi: approve | revise | reject
  → on approve: assign advisors → generate Lampiran 2 data → push to student
```

### Architectural patterns

| Pattern | Why |
|---|---|
| **Thin client, fat RLS** | Eligibility and status transitions enforced in PostgreSQL; client is untrusted |
| **Offline-first drafts** | Students may lose signal while writing long text fields; drafts must never be lost |
| **Offline-safe sync** | Replay drafts on `online` + `visibilitychange` (all browsers, including iOS). Do not register Background Sync without a SW handler. |
| **Idempotent offline writes** | Each draft carries a client-generated UUID to prevent duplicate rows on replay |
| **BaaS monolith** | Supabase covers auth, DB, storage, serverless — no separate Node backend for skripsi scope |

### ASCII diagram

```
┌──────────────┐     ┌─────────────────────────────────┐
│   Student    │────▶│  PWA (Vue 3 + SW + IndexedDB)   │
│   Kaprodi    │────▶│  Pinia · Vue Router · Tailwind  │
│   Admin      │────▶└──────────────┬──────────────────┘
└──────────────┘                    │ REST / Realtime
                                    ▼
                    ┌───────────────────────────────┐
                    │ Supabase                      │
                    │  Auth │ PostgreSQL+RLS │ Storage│
                    │  Edge Functions (Push)        │
                    └───────────────────────────────┘
```

## Technology Stack

| Layer | Choice | Version | Why / Alternative rejected |
|---|---|---|---|
| Runtime | Bun | 1.x | Fast install/scripts; Node.js rejected (slower DX for this solo project) |
| Build | Vite | 6.x | Fast HMR, optimized bundles; webpack rejected (slower) |
| Language | TypeScript | 5.x | Type safety for auth/RLS contracts; plain JS rejected |
| Framework | Vue 3 (`<script setup>`) | 3.5.x | Lightweight, Composition API; React rejected (heavier ecosystem for solo dev) |
| Router | Vue Router | 4.x | Role guards; required for multi-role app |
| State | Pinia | 2.x | Auth session + offline queue; no global store rejected |
| CSS | Tailwind CSS | 4.x | Mobile-first utilities; Bootstrap rejected (heavier) |
| Tailwind plugins | `@tailwindcss/forms`, `@tailwindcss/typography` | latest | Form consistency; `prose` for long text fields |
| UI primitives | `@headlessui/vue` | latest | Accessible modals/menus without CSS bloat |
| Icons | `lucide-vue-next` | latest | Tree-shakeable SVG icons |
| Backend | Supabase (PostgreSQL) | latest | Auth + RLS + Storage in one; Firebase rejected (weaker relational/RLS) |
| Supabase client | `@supabase/supabase-js` | 2.x | Official client |
| Serverless | Supabase Edge Functions | Deno | Push triggers; separate Express server rejected (overkill) |
| PWA | `vite-plugin-pwa` + Workbox | latest | Industry-standard SW generation; hand-written SW rejected (error-prone) |
| Offline storage | Dexie.js | 4.x | IndexedDB wrapper; raw IndexedDB rejected (verbose) |
| Form validation | VeeValidate + Zod | latest | Word counts, required fields; ad-hoc validation rejected |
| Testing | Vitest + `@vue/test-utils` | latest | Unit/component tests aligned with Vite |
| Deploy (frontend) | Vercel | — | Production: `pengajuskripsiuncp.vercel.app` |

## Constraints & Assumptions

### Constraints

- **Stack is fixed** — Bun, Vite, Vue 3, Tailwind, Supabase, PWA offline-first (non-negotiable for skripsi alignment)
- **UI language:** Bahasa Indonesia for all user-facing labels
- **Code/comments:** English
- **No secrets in repo** — `.env.local` only; Supabase keys via env vars
- **Offline sync is universal via page events** — do not register Background Sync without a service-worker `sync` handler; `online`/`visibilitychange` is the supported path (including iOS)
- **Kaprodi has full approval authority** — no supervisor pre-approval required for title
- **Supervisor assignment is prodi-controlled** — manual in v1

### Assumptions

- v1 student profile data (SKS, semester, PDK flag, registration) is **admin-maintained** (no SIAKAD API) — *risky; validate with prodi before UAT*
- Students use modern mobile browsers (Chrome Android, Safari iOS 16.4+ for push if installed to Home Screen)
- Single **academic period** (`academic_periods.is_current`) active for submission pipeline at a time; tahun akademik may have ganjil + genap periods
- Journal reference files are PDF, ≤ 5 MB each
- UI colors follow Color Hunt palette `#FFBF00 #FFF78D #467235 #283F24` (see DESIGN.md)

## Conventions & Patterns

- Feature-folder layout under `src/features/{auth,proposals,admin,kaprodi}/`
- Supabase queries only through `src/lib/supabase/` service modules — no raw client in components
- RLS policies co-located in `supabase/migrations/` — never bypass with service role on client
- All proposal status changes go through PostgreSQL functions or constrained updates checked by RLS
- Enforcement details (lint, exact commands) live in AGENTS.md

## Roadmap / Milestones

- [x] **Phase 0 — Contract**: PLANNING + AGENTS + DESIGN finalized. Scope boundary (title submission only) and palette locked.
- [x] **Phase 1 — Foundation**: Vite+Vue+TS+Tailwind+Supabase scaffold, auth (NIM + Google + staff portal), roles, route guards.
- [x] **Phase 2 — Core workflow**: Proposal CRUD, eligibility gate, submission day check, Kaprodi review actions.
- [x] **Phase 3 — References & admin**: Journal uploads (Storage), admin schedule + eligibility UI, student profile flags, verification queue.
- [x] **Phase 4 — Offline & PWA**: Dexie drafts, Workbox caching, sync queue via `online`/`visibilitychange`, install prompt with snooze.
- [x] **Phase 5 — Push & polish**: Web Push end-to-end (client subscribe + SW handlers + `push-notify` by user/role), Lampiran 2 (Form Judul) printable export after approval, notification toggle in Profil, Lighthouse audit (94/98/100/100) + runtime workflow validation. **Remaining: UAT sign-off on-device + set semester berjalan di tab Jadwal.**
- [x] **Phase 5b — Keuangan & dokumen**: Payment CSV import (ADR-008, `0024`) auto-sync registrasi; writing guides PDF post-approval (ADR-009, `0025`); flexible eligibility rules with `is_active` toggles (`0026`).

## Non-Functional Requirements

| NFR | Target | Consequence if breached |
|---|---|---|
| Mobile performance | Lighthouse Performance ≥ 80 mobile | Optimize before sidang demo |
| PWA installability | Manifest + SW valid; Lighthouse PWA ≥ 90 | Fix before claiming "PWA" in thesis |
| Accessibility | WCAG 2.1 AA for forms and modals | Fix before UAT |
| Security | All tables RLS-enabled; no anon write to proposals | Release blocker |
| Offline draft durability | Zero data loss on connection drop during edit | Release blocker for offline feature |
| Availability | Supabase free/pro tier acceptable for skripsi demo | Document downtime in runbook |

## Architecture Decision Records

#### ADR-001: Supabase over custom Node backend (Status: accepted, 2026-07-08)
- **Context:** Solo skripsi project; need auth, relational data, file storage, RLS.
- **Decision:** Supabase BaaS.
- **Consequences:** Faster delivery; vendor lock-in acceptable for scope; Edge Functions for push only.

#### ADR-002: Offline sync via page lifecycle events (Status: accepted, updated 2026-07-27)
- **Context:** iOS Safari does not support Background Sync API; registering `sync-proposals` without a SW `sync` handler is dead code.
- **Decision:** Sync exclusively via `online` / `visibilitychange` replay in `useOfflineSync.ts` + `stores/sync.ts`. Do not register Background Sync.
- **Consequences:** One code path for all browsers; slightly less opportunistic background flush on Chrome Android when the tab is closed (acceptable for title-draft scope).

#### ADR-003: Admin-managed eligibility flags over SIAKAD integration (Status: accepted, 2026-07-08)
- **Context:** No SIAKAD API available for v1.
- **Decision:** `profiles` table holds `total_sks`, `current_semester`, `pdk_completed`, `is_registered_current_semester`; admin updates each semester.
- **Consequences:** Fast to build; manual data entry burden on admin; CSV import as future improvement.

#### ADR-004: Rencana Software via dynamic form fields (Status: accepted, superseded 2026-07-12)
- **Context:** Official Lampiran 1 includes §3 "Rencana Software/Aplikasi"; campus may add fields later.
- **Decision:** Store custom answers in `proposals.extra_answers` (jsonb). Field definitions live in `form_fields` (admin-editable labels, min words, required, order). Core columns (`problem_statement`, `proposed_solution`, `proposed_title`, `research_theme`, `research_location`) remain for Kaprodi/Lampiran 2.
- **Consequences:** Seed includes `software_plan`; admin tab **Formulir** manages fields without schema migrations per new question.

#### ADR-004-old: Defer §3 Rencana Software field (Status: superseded, 2026-07-08)
- Replaced by dynamic `form_fields` + `extra_answers` (2026-07-12).

#### ADR-005: Title submission only — load visibility without hard quota (Status: accepted, updated 2026-07-13)
- **Context:** Research scope limits the system to thesis **title proposal** submission, not full bimbingan management. Fair distribution of supervisors still needs visibility.
- **Decision:** No hard lecturer quota, no dosen login, no bimbingan progress. Kaprodi only approves/rejects/revises titles. **Admin** assigns Pembimbing I & II after approval and sees per-dosen load counts (approved/completed in current **academic period**) to distribute fairly.
- **Consequences:** Simpler Kaprodi review; Admin Dosen tab owns assignment + load badges; hard caps and lecturer dashboards remain out of scope.

## Data Model

### Core entities

```
profiles (extends auth.users)
  id, role [student|kaprodi|admin]
  nim, full_name, phone, email
  student_status [reguler|konversi]
  concentration [rpl|jaringan|sig|multimedia|desain_web]
  total_sks, current_semester
  pdk_completed (bool)        -- Praktek Dunia Kerja passed (sem 6)
  is_registered_current_semester (bool)

academic_periods (migration 0013 — replaces academic_years)
  id, label, is_current   -- ganjil/genap; satu periode aktif per pipeline

eligibility_rules (admin-configurable via tab Kriteria)
  rule_key, rule_value, is_active
  -- seed: min_sks=130, min_semester=7, require_pdk=true, require_registration=true, use_payment_import=true
  -- boolean rules (require_*/use_*) enforced by is_active ONLY (migration 0026); rule_value no longer read

submission_schedules
  academic_period_id, day_of_week (0=Sun..6=Sat), is_active

supervisors (lookup only — no auth; load counts for Admin fairness)
  id, full_name, nidn, nuptk, bidang, is_active   -- nuptk + bidang required (0012)

payment_records (ADR-008, migration 0024)
  student_id, academic_period_id, paid_at   -- registration fact per period; preferred by check_student_eligibility when use_payment_import active
payment_imports
  -- batch audit of CSV imports (file_name, row_count, imported_by, created_at)

writing_guides (ADR-009, migration 0025)
  id, title, description, category [proposal|skripsi|lainnya]
  file_path (public `guides` bucket), visible_after_approval, sort_order, is_active

proposals
  id, client_id (UUID, unique, offline idempotency)
  student_id, academic_period_id
  concentration, research_theme, research_location, proposed_title
  problem_statement       -- min words from form_fields
  proposed_solution       -- min words from form_fields
  extra_answers (jsonb)   -- custom fields e.g. software_plan
  status [draft|submitted|under_review|revision_required|approved|rejected|completed]
  submission_stage        -- legacy/optional column; Kaprodi UI no longer sets it
  revision_notes, approved_at, approved_by
  supervisor_1_id, supervisor_2_id (nullable FK → supervisors; Admin fills after Kaprodi approval)
  created_at, updated_at, submitted_at

form_fields (admin-configurable Lampiran sections)
  field_key, label, field_type [short_text|long_text|select|references]
  storage_kind [proposal_column|extra], proposal_column, min_words, min_count
  required, sort_order, is_active, is_system, print_on_cover, print_on_attachment

proposal_references
  proposal_id, citation_text, sort_order, file_path (Storage)

approval_logs
  proposal_id, actor_id, action, notes, created_at

push_subscriptions
  user_id, endpoint, p256dh, auth_key
```

### Key invariants

- Only **one active proposal pipeline** per student per **academic period** (`academic_period_id`, ganjil/genap) — statuses `draft`, `submitted`, `under_review`, or `revision_required` count as active; at most one such record at a time per period
- On `rejected`: archive that proposal (read-only history); student may start a **new** proposal if still eligible
- On `revision_required`: student edits the **same** proposal record (no duplicate)
- On `approved` → `completed`: no second submission in the same academic period unless Kaprodi/admin resets *(edge case — admin only)*
- `submitted` only if eligibility rules pass AND current day is in `submission_schedules` for the **current** academic period
- `pdk_completed` must be `true` (student has **passed** Praktek Dunia Kerja, semester 6)
- Status transitions only: `draft→submitted→under_review→{approved|revision_required|rejected}`; `revision_required→draft`; `approved→completed` after Admin assigns both Pembimbing I & II
- Admin may reassign supervisors on `approved`/`completed`; incomplete pair keeps/reverts status to `approved`

### Eligibility rules (v1 seed)

| Rule | Value | Toggle |
|---|---|---|
| `min_sks` | 130 | active/inactive + numeric input |
| `min_semester` | 7 | active/inactive + numeric input |
| `require_pdk` | true (passed Praktek Dunia Kerja) | **is_active only** (0026) |
| `require_registration` | true (current semester registration) | **is_active only** (0026) |
| `use_payment_import` | true — `payment_records` is source of truth for current-period registration, fallback to legacy flag | **is_active only** (0026) |
| `min_ipk` | none | — |

Inactive rules are omitted from the student checklist (`buildChecklist`) and skipped by `check_student_eligibility`; boolean rules have no value sub-toggle (values normalized by migration 0026); numeric values are used as the actual threshold. The FAB "Ajukan" also fetches rules so students are not blocked when an admin disables a rule.

#### ADR-006: One proposal pipeline per student per academic period (Status: accepted 2026-07-08, updated 2026-07-27)
- **Context:** Need a clear rule for concurrent submissions; years now split into ganjil/genap (`academic_periods`).
- **Decision:** One active pipeline **per academic period**; revision reuses the same record; rejection archives and allows a new submission (still within eligibility / schedule rules).
- **Consequences:** Students can have separate pipelines across ganjil vs genap; Admin Jadwal sets `is_current` period.

#### ADR-007: Deferred PWA install prompt with platform-specific UX (Status: accepted, 2026-07-09)
- **Context:** Native `beforeinstallprompt` is Chrome/Android-only; iOS requires manual Add to Home Screen; immediate popup on login feels intrusive.
- **Decision:** Schedule install banner 4s after app open (skip auth routes), 2s after login; snooze 3d (Nanti) / 7d (dismiss); iOS shows Share-sheet instructions; update banner takes priority over install.
- **Consequences:** Better UX on first visit; install testing requires `bun run preview` (SW disabled in dev). Implementation: `lib/pwaInstall.ts`, `stores/pwa.ts`, `composables/usePwaInstallPrompt.ts`, `components/PwaPrompt.vue`.

#### ADR-008: Payment imports as the preferred registration source (Status: accepted, 2026-08-05)
- **Context:** No SIAKAD / bagian keuangan API. Admin needed an auditable way to mass-update registration status without flipping profile flags one-by-one. The legacy `is_registered_current_semester` toggle has no audit trail.
- **Decision:** Add `payment_imports` (batch audit) + `payment_records` (raw fact per NIM per academic period) tables. Admin uploads a CSV (`nim` wajib, `paid_at` opsional) via tab Pembayaran. `import_payments(jsonb, uuid, text)` SECURITY DEFINER RPC upserts records, flips `is_registered_current_semester=true` for matched students, and auto-approves pending `eligibility_verification_requests` when `check_student_eligibility` returns `ok=true` (so disabling other rules still lets payment matches auto-approve). Unmatched NIMs remain in the manual verification queue. New boolean rule `use_payment_import` (default active); when active, `check_student_eligibility` prefers `payment_records` for the current academic period, falling back to the legacy flag.
- **Consequences:** Audit trail via `payment_imports`; registration status becomes import-driven but still admin-fallback-compatible. Client-side CSV parsing keeps the stack dependency-free (no new CSV library). NIM is the sole matching key (consistent with `handle_new_user` synthetic email).

#### ADR-009: Post-approval writing guide downloads (Status: accepted, 2026-08-05)
- **Context:** Once a proposal is approved by Kaprodi, students need downloadable guidance for proposal/skripsi writing. The set of guides evolves each semester and is admin-controlled, not hard-coded.
- **Decision:** Add `writing_guides` table + public `guides` storage bucket. Admin CRUD via tab Panduan (`AdminWritingGuides.vue` + `writingGuides.ts`); each guide is one PDF (`title`, `description`, `category ∈ proposal/skripsi/lainnya`, `visible_after_approval` toggle, `sort_order`, `is_active` toggle). Student dashboard section "Panduan Penulisan" appears only when the student has at least one `approved`/`completed` proposal, fetching `listWritingGuides({ postApprovalOnly: true })`. Bucket is public-read; admin-only writes enforced by `storage.objects` RLS policies invoking `is_admin()`.
- **Consequences:** Flexible document set; no migration required when campus adds new guides. Public URLs allow direct downloads (no signed-URL overhead).

| Integration | Purpose | Auth | Failure handling |
|---|---|---|---|
| Supabase Auth | Login, JWT | Email/password | Show IDR error; retry |
| Supabase PostgreSQL | All CRUD | JWT + RLS | Queue offline; replay on reconnect |
| Supabase Storage | Journal PDF uploads | JWT + bucket policy | Block submit if required file missing online |
| Supabase Edge Functions | Web Push dispatch | Service role (server) | Log failure; student sees in-app notification as fallback |
| Web Push (VAPID) | Status change alerts | Subscription per device | Graceful degrade — in-app badge if push denied |

## Database Migrations

Schema, RLS, dan seed berada di `supabase/migrations/` dan diterapkan berurutan via `supabase db push` (lihat README Langkah 4):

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

## Functional Flows

### Autentikasi & peran

| Peran | Cara masuk | Catatan |
|---|---|---|
| Mahasiswa | NIM + kata sandi di `/login` | Email sintetis `{nim}@student.uncp.ac.id` |
| Mahasiswa | Google OAuth (opsional) | 1 NIM ↔ 1 Gmail; onboarding di `/lengkapi-profil` bila NIM belum ada |
| Kaprodi / Admin | Email + kata sandi di `/portal-staf` | Portal terpisah (`noindex`); bukan halaman mahasiswa |

Sumber logika: `src/stores/auth.ts` (state sesi, `role`, `needsGoogleOnboarding`, `canLinkGoogle`), `src/lib/supabase/googleAuth.ts`, `src/lib/nimAuth.ts`. Setelah login, `/beranda` (`RoleRedirect.vue`) mengarahkan ke dashboard sesuai peran. *Guard* rute di `src/router/index.ts` (`beforeEach`): cek `requiresAuth`, `roles`, onboarding Google, dan pengalihan ke portal staf bila path adalah area staf.

### Siklus hidup proposal (Mahasiswa)

1. **Kelayakan.** `StudentDashboard.vue` menampilkan checklist (`useEligibility`) + status hari pengajuan.
2. **Pengisian.** `ProposalForm.vue` (rute `proposal-form`, mode fokus tanpa bottom nav): draf otomatis tersimpan ke IndexedDB (Dexie) dan ter-upsert ke Supabase saat online. Field dinamis dirender dari `form_fields`; teks panjang divalidasi hitung kata (`WordCountField.vue`).
3. **Referensi.** `ReferenceManager.vue` mengelola ≥ 5 sitasi + unggah PDF ke Storage.
4. **Submit.** Gerbang kelayakan + hari pengajuan; status → `submitted`; Edge Function `push-notify` mengirim ke Kaprodi.
5. **Pelacakan.** `ProposalListView.vue` (filter Semua/Berjalan/Riwayat) + `StatusChip`.

### Peninjauan (Kaprodi)

`KaprodiDashboard.vue` (antrean + filter Antrian/Semua) → `ReviewDetail.vue` (`/kaprodi/proposal/:id`). Tindakan: **Tolak** (`danger`), **Revisi** (`accent`), **Setujui** (`primary`). Saat approve: konfirmasi judul saja — **tanpa** tahap pengajuan maupun memilih pembimbing. Setiap tindakan tercatat di `approval_logs` dan memicu push ke mahasiswa.

### Administrasi (Admin)

`AdminDashboard.vue` dengan tab tersinkron URL (`/admin?tab=…`):

- **Ringkasan** (`AdminStatsOverview`): metrik dari RPC `admin_dashboard_stats(p_period_id)` (fallback client); tren 6 bulan = bar chart CSS dengan track tinggi tetap (`h-44`).
- **Verifikasi**: antrean verifikasi NIM/kelayakan.
- **Jadwal**: hari pengajuan per `academic_period_id` + aktifkan semester berjalan (ganjil/genap). Activity: [`diagrams/activity-admin-08-jadwal.puml`](diagrams/activity-admin-08-jadwal.puml).
- **Mahasiswa** (`AdminStudents`): tab gelombang semester; cari nama/NIM/telepon/email/angkatan; tabel sortable (termasuk kolom pembimbing bila judul sudah disetujui); edit flag kelayakan.
- **Dosen** (`AdminSupervisors`): kelola `supervisors` (NIDN/NUPTK + bidang) — [`activity-admin-09-kelola-dosen.puml`](diagrams/activity-admin-09-kelola-dosen.puml); penugasan Pembimbing I & II — [`activity-admin-05-penugasan-pembimbing.puml`](diagrams/activity-admin-05-penugasan-pembimbing.puml); RPC `supervisor_load_stats` / fallback.
- **Formulir**: kelola `form_fields` (drag-and-drop urutan) + `research_themes` (per tahun akademik).
- **Notifikasi**: kirim pengumuman manual + atur `notification_rules` via `notification-dispatch` (rule `verified_not_submitted` di-scope semester berjalan).
- **Pembayaran** (`AdminPayments`, ADR-008): import CSV keuangan — kolom `nim` wajib, `paid_at` opsional; parse client-side (`parsePaymentCsv`, tanpa dependensi baru) → RPC `import_payments` SECURITY DEFINER men-*upsert* `payment_records`, mem-flip `is_registered_current_semester`, dan **auto-approve** verifikasi tertunda bila `check_student_eligibility` mengembalikan `ok=true`. NIM tak terpadankan tetap di antrean verifikasi manual. Riwayat import per batch di `payment_imports`.
- **Panduan** (`AdminWritingGuides`, ADR-009): CRUD panduan PDF (judul, deskripsi, kategori `proposal`/`skripsi`/`lainnya`, toggle `visible_after_approval`, sort order, toggle aktif). Unggah via `writingGuides.ts` → bucket publik `guides`. Section **Panduan Penulisan** muncul di `StudentDashboard` hanya bila mahasiswa punya proposal `approved`/`completed`.
- **Kriteria** (`AdminRules.vue`): toggle aktif/nonaktif + nilai untuk setiap rule kelayakan; sinkron dengan `buildChecklist` dan `check_student_eligibility`.

> Diagram aktivitas PlantUML admin lainnya ada di folder [`diagrams/`](diagrams/) (`activity-admin-*.puml`). Render dengan ekstensi PlantUML / [plantuml.com](https://www.plantuml.com/plantuml).

### Notifikasi

- **In-app:** `stores/notifications.ts` + `NotificationsView.vue` (badge di bottom nav / sidebar). Sumber & deep-link **per peran**: mahasiswa → status proposal + pengumuman; Kaprodi → antrean tinjau → `kaprodi-review`; Admin → verifikasi pending (`?tab=verification`) + penugasan pembimbing (`?tab=supervisors`) — **bukan** antrean Kaprodi.
- Membuka halaman Notifikasi menandai semua item terbaca (`markAllRead`) sehingga badge merah hilang segera (termasuk saat tab `keep-alive` diaktifkan kembali).
- **Web Push:** klien subscribe via `src/lib/push.ts` → baris di `push_subscriptions`. Edge Function `push-notify` men-*dispatch* per `user_id` atau `role` (role `student`/`admin` = JWT admin saja). Handler `push`/`notificationclick` di `public/push-sw.js` (di-*import* ke SW terbangun via `workbox.importScripts`). Fan-out di-*chunk* (~40 penerima). Tanpa VAPID, toggle push disembunyikan dan sistem *graceful degrade* ke notifikasi in-app.

### Ekspor Lampiran

- **Lampiran 1** (`/lampiran-1/:id`, `LampiranSatu.vue`): mengikuti data pengajuan; tersedia setelah diajukan.
- **Lampiran 2 / Form Judul** (`/lampiran/:id`, `LampiranDua.vue`): tersedia setelah `approved`/`completed`. Builder data murni & teruji (`lampiranSatu.ts`, `lampiran.ts`); CSS cetak mengisolasi lembar; cetak/simpan PDF via dialog browser.

## Security

- **RLS wajib** pada setiap tabel Supabase baru — tidak ada penulisan anon ke `proposals`.
- **`service_role` tidak pernah** dipakai di kode klien; lookup lintas-peran (mis. mencari semua Kaprodi untuk push) dijalankan **server-side** di Edge Function dengan service role, menjaga RLS tetap utuh.
- Rahasia (`.env`, `.env.local`, VAPID private key) tidak pernah di-commit.
- Kebijakan RLS berlokasi bersama migrasi di `supabase/migrations/`.
- Eskalasi role: staf hanya dibuat via `service_role` (CLI Superadmin); signup publik selalu `student` (migrasi `0021`).

## Glossary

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

## Risks, Mitigations & Technical Debt

| Risk | L / I | Mitigation |
|---|---|---|
| iOS / closed-tab sync | H / M | Rely on `online`/`visibilitychange` when app reopens; document in thesis |
| Admin-managed SKS data stale | M / H | **Solved** — payment CSV import (0024) auto-syncs registration; remaining flags (SKS/semester) manual via Admin Mahasiswa |
| Push not granted on iOS | M / M | In-app notification center as fallback |
| Scope creep (SIAKAD, bimbingan module) | H / H | Non-goals enforced; ADR log |

| Debt | Why | Payoff plan |
|---|---|---|
| No SIAKAD integration | No API v1 | **Done** — CSV bulk import (0024) for registration; SKS/semester still admin-managed |
| Dynamic form field versioning | Soft deactivate only | Snapshot answers at submit if campus needs audit of old form versions |
| ~~Remote may lack migration `0010`–`0023`~~ | **Resolved** — `supabase db push` applied through `0026`; verify with `supabase migration list` after fresh project setup | Apply before load testing / UAT staff dashboards |

## Open Questions & Decision Changelog

### Open questions

| Question | Blocking? | Owner |
|---|---|---|
| Frontend hosting provider | **Resolved — Vercel** (`pengajuskripsiuncp.vercel.app`) | — |
| Lampiran 2 PDF template exact layout | No | Kaprodi |

### Changelog

| Date | Change | Why |
|---|---|---|
| 2026-07-08 | Initial plan | Project kickoff |
| 2026-07-08 | min_sks 130, PDK = passed Praktek Dunia Kerja | Domain confirmation from prodi |
| 2026-07-08 | No supervision quota; title-only scope; Color Hunt palette | Research boundary + design lock |
| 2026-07-08 | One proposal pipeline per student per year (ADR-006) | Domain confirmation — Option A |
| 2026-07-09 | Sliding nav highlight (mahasiswa + staf), scrollbar policy, admin tab grid | UI polish — DESIGN.md sync |
| 2026-07-09 | PWA install prompt with snooze + iOS guide (ADR-007) | Install UX without blocking auth |
| 2026-07-09 | Dokumentasi README / AGENTS / PLANNING / DESIGN diperbarui | Reflect current codebase |
| 2026-07-10 | Phase 5: Web Push (subscribe + SW + role targeting), Lampiran 2 export, toggle notifikasi | Push & polish milestone |
| 2026-07-12 | Dynamic form_fields + extra_answers; Lampiran 1 print; lock edit after submit | Campus-flexible Lampiran + PDF parity |
| 2026-07-13 | Sidebar account footer; sticky AppShell header (`overflow-x: clip`); accent/Revisi contrast; lean queries + migration `0010` (`admin_dashboard_stats`, indexes); `studentProposals` store | Nav UX + a11y contrast + staff-scale perf — AGENTS/DESIGN/README sync |
| 2026-07-13 | Admin assigns Pembimbing I & II + load visibility; Kaprodi title-only decisions; migration `0011_supervisor_load_stats` | Fair distribution without hard quota — ADR-005 update |
| 2026-07-13 | Remove Kaprodi `submission_stage` UI; Admin students/supervisors search+sort; role-split notifications (admin ≠ kaprodi queue) | UX + role hygiene — AGENTS/dokumentasi sync |
| 2026-07-27 | Academic periods (0013–0015); fluid sidebar pushes content; mark-all-read on Notifikasi open; AppSelect + mobile keyboard; remove dead Background Sync registration; admin trend chart height fix; institution naming → Universitas Cokroaminoto Palopo | Audit remediation + UX polish — full docs sync |
| 2026-08-05 | Docs sync: migrations 0016–0020 (role guard bypass, portal settings, supervisor FK cascade, `handle_new_user` fix) documented in dokumentasi/AGENTS/README/DEPLOY; REVIEW.md garbage line removed; `dev-dist/` untracked + gitignored | Documentation drift cleanup |
| 2026-08-05 | Audit mendalam: migrations 0021–0023 (pg_trgm + `search_students` RPC, fix eskalasi role signup, guard kolom staf, `decide_proposal` & `assign_proposal_supervisors` atomik); sync batch offline (concurrency 4); Kaprodi queue independen + load-more; lean notifikasi admin; `devOptions.enabled=false`; push-notify graceful VAPID | High-traffic readiness — REVIEW §9 |
| 2026-08-05 | Verifikasi final: Lighthouse mobile 94/98/100/100 (FCP 2.1s, LCP 2.5s, TBT 10ms, CLS 0.003); workflow runtime live 11/11 PASS; guard regression matrix; data uji 0 baris; migrasi 0001–0023 + Edge Functions deployed; frontend pushed (Vercel auto-deploy) | Delivery & validation — REVIEW §9 |
| 2026-08-05 | ADR-008 Payment Imports: migration `0024_payment_imports.sql` menambah `payment_imports` + `payment_records`, RPC `import_payments` (auto-approve verifikasi tertunda bila `check_student_eligibility` ok), rule `use_payment_import`, modifikasi `check_student_eligibility` agar prefer `payment_records`, RLS. UI: tab `Pembayaran` (`AdminPayments.vue`) + checklist mahasiswa "Pembayaran registrasi"; client-side CSV parser (`parsePaymentCsv`, tanpa dep baru); tests `payments.spec.ts` | Registrasi auto-sync via import data keuangan |
| 2026-08-05 | ADR-009 Writing Guides: migration `0025_writing_guides.sql` menambah `writing_guides` + bucket public `guides` + RLS storage.objects. UI: tab `Panduan` (`AdminWritingGuides.vue` + `writingGuides.ts`); section "Panduan Penulisan" muncul di `StudentDashboard` hanya bila ada proposal `approved`/`completed` (`visible_after_approval` toggle). Hapus pakai `window.prompt` frase `HAPUS PANDUAN`. Tests `writingGuides.spec.ts` | Dokumen panduan fleksibel post-approval |
| 2026-08-05 | Kriteria fleksibel: semua rule (`min_sks`, `min_semester`, `require_pdk`, `require_registration`, `use_payment_import`) kini punya toggle `is_active` di tab Kriteria (`AdminRules.vue` via `updateRuleFull`). `buildChecklist` + FAB honor rule aktif (rule nonaktif di-omit dari checklist mahasiswa; threshold numeric pakai nilai terkonfigurasi). Backend `check_student_eligibility` sudah hormat `is_active` sejak 0024. Tests `useEligibility.spec.ts` +14 (legacy & rules-aware). | FE/BE coherence untuk kriteria nonaktif |
| 2026-08-05 | Boolean rules disederhanakan (migrasi 0026): `require_pdk`, `require_registration`, `use_payment_import` kini diperkuat **hanya** oleh `is_active` — sub-toggle "Nilai Ya/Tidak" dihapus dari `AdminRules.vue`; saat toggle aktif/nonaktif, `rule_value` di-normalisasi otomatis. `check_student_eligibility` tidak lagi membaca `rule_value` untuk rule boolean (nilai lama di-normalisasi via migrasi). | Satu sumber kebenaran per rule, UI lebih bersih |
| 2026-08-07 | Reorganisasi dokumentasi: seluruh markdown docs dipindah ke `docs/` (kecuali `README.md` + `AGENTS.md`); path & cross-link diperbarui; dokumentasi/AGENTS/DESIGN/REVIEW/DEPLOY disinkronkan ke migrasi 0024–0026 (payment import, writing guides, boolean rules) | Docs hygiene — satu folder dokumen, referensi konsisten |
| 2026-08-07 | `docs/dokumentasi.md` dihapus — isinya disebar: Abstrak, tabel migrasi 0001–0026, alur fungsional, keamanan, glosarium → **dokumen ini**; peta modul & protokol pemeliharaan → **AGENTS.md**; README/tabel docs diperbarui | Satu blueprint tunggal (`PLANNING.md`) tanpa dokumen perantara |
| 2026-08-09 | Form Lampiran 1 & 2 di-styling resmi (Times New Roman, 3-column Grid header berlogo, border tegas, `break-inside-avoid`). UI Status Kelayakan dibuat adaptif (`flex-wrap`). Tombol Panduan Penulisan berganti "Lihat" (`target="_blank"`). *Race condition* DND unggah PDF/CSV diperbaiki dengan mengubah label jadi div terpisah | Peningkatan UX pencetakan resmi, responsivitas fluid komponen aktif, & kestabilan event DOM pada Drag and Drop |
| 2026-08-09 | Menambahkan fitur Lupa Kata Sandi dengan OTP 6-digit via Email (Supabase Auth + Resend SMTP) ke halaman login mahasiswa dan staf. Memperbaiki pesan eror saat login dan registrasi gagal (Invalid login credentials & User already registered) agar lebih komunikatif ke pengguna. Meningkatkan limit ukuran *cache* PWA (`maximumFileSizeToCacheInBytes`) ke 5MB untuk mengakomodasi Logo UNCP *offline*. | Pemulihan akun mandiri (UX *self-service*), penanganan error ramah pengguna, & perbaikan gagal *build* Vite PWA akibat gambar ukuran besar |
| 2026-08-11 | **Dark mode menyeluruh (semua role & semua halaman):** token `@theme` di-*override* oleh `html.dark { --color-* }` (palet Material dark warm-olive; `color-scheme` ikut gelap; token baru `on-success`). Store baru `stores/theme.ts` (`system`/`light`/`dark`, persist `localStorage['uncp-theme']`, listener `prefers-color-scheme` live saat mode Sistem, update meta `theme-color`); skrip anti-FOUC di `index.html`; kontrol **Mode Tampilan** (segmented Terang/Gelap/Sistem via `ThemeModeSelect.vue`) di halaman Profil — semua role; transisi seamless `html.theme-transition` (±350ms, hormati reduced-motion). Perbaikan kontras token-on-token di dark (`text-on-success`, `text-primary-container`, `text-on-tertiary-fixed-variant`); overlay modal `dark:bg-black/60`; lembar Lampiran tetap putih (preview layar = hasil cetak). Tes `theme.spec.ts` (7 kasus: default sistem, persist, apply class/color-scheme/theme-color, sticky eksplisit, follow OS live) | Peningkatan UX: tema mengikuti perangkat, pilihan per pengguna, tanpa kedipan (FOUC) |
| 2026-08-11 | **Password manager & keamanan ganti sandi:** atribut `autocomplete`/`name` pada form Registrasi & Login diperbaiki (`nim` → `autocomplete="username"`, password → `new-password`/`current-password`) agar password manager menyimpan **NIM** sebagai username (sebelumnya tersimpan no. telepon). Ganti kata sandi di Profil kini **wajib verifikasi OTP 6-digit email** terlebih dahulu (`ProfileChangePasswordModal.vue`, 3 langkah: kirim kode → verifikasi OTP → sandi baru; reuse `requestPasswordResetOtp`/`verifyPasswordResetOtp`/`changePassword` di `stores/auth.ts`) | Kepatuhan autofill & keamanan akun (anti perubahan sandi tanpa verifikasi) |
