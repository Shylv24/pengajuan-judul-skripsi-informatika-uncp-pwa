# AGENTS.md — Skripsi Proposal PWA (Universitas Cokroaminoto Palopo)

> Bun + Vite + Vue 3 + TypeScript + Tailwind + Supabase PWA for thesis title proposals.
> Technical blueprint: docs/PLANNING.md — architecture, data model, migrations, functional flows, security, glossary (read for deep work).
> Human docs: README.md — setup and deployment for humans.
> Deploy: docs/DEPLOY.md — Vercel (`pengajuskripsiuncp.vercel.app`).
> Always read docs/PLANNING.md at the start of a new conversation.
> For all UI work, follow docs/DESIGN.md.
> Before merging, run lint + typecheck + test; resolve Critical/High findings from docs/REVIEW.md when present.
>
> **Docs organization:** all markdown documentation lives in `docs/` (PLANNING, DESIGN, REVIEW, DEPLOY, Stitch guides, `docs/diagrams/`). Only `README.md` and this `AGENTS.md` stay at repo root. Update paths accordingly when referencing docs. (Former `docs/dokumentasi.md` merged into PLANNING.md + this file on 2026-08-07.)

## Setup & Commands

```bash
bun install                  # install dependencies
bun run dev                  # Vite dev server (default :5173)
bun run build                # production build (includes typecheck)
bun run preview              # preview production build — use for PWA install testing
bun run test                 # Vitest unit tests
bun run test -- -t "name"    # single test by name
bun run lint                 # ESLint
bun run typecheck            # vue-tsc --noEmit
bun run test:smoke           # API smoke script
bun run setup:push           # generate VAPID keys + print deploy steps
bun run db:clean             # interactive database cleanup script (proposals/students/reset)
bun run superadmin           # Superadmin CLI Control Center (manage admins, kaprodi, & DB)
```

**Troubleshooting (Windows):**
- Jika perintah `bun` tidak dikenali ("not recognized") setelah instalasi, **tutup dan buka kembali terminal** atau *restart* editor (VS Code / Antigravity IDE) agar variabel `PATH` sistem dimuat ulang.

**Environment** (`.env.local`, never commit):

```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
# Optional: custom staff login path segment (default portal-staf → /portal-staf)
VITE_STAFF_LOGIN_PATH=portal-staf
# Optional: Web Push VAPID public key (empty → push toggle hidden, in-app fallback)
VITE_VAPID_PUBLIC_KEY=
```

**Multi-Device Workflow (PC ↔ Laptop & `.env` Sync):**
- **Pull first:** Always run `git pull origin main` before starting work on PC or Laptop.
- **`.env` Changes:** Never commit `.env.local` or raw API keys. When adding or modifying environment variables, **always update `.env.example`** with placeholder keys and commit it (`git commit -m "docs: update .env.example with KEY"`).
- **Other device & Vercel:** Remind user to copy new variable values to `.env.local` on the alternate device and update Vercel Dashboard -> Environment Variables for production builds.
- **Push before switching:** Ensure working tree is clean and pushed (`git push origin main`) before moving between PC and Laptop.

**Superadmin CLI (`bun run superadmin`):**
- **Control Center:** Runs via `scripts/db-clean.ts` providing an interactive loop for managing admins, kaprodi, and database resets. No need to constantly re-enter `SERVICE_ROLE_KEY`.
- **Staff Portal & Maintenance:** Can toggle maintenance mode (lock/unlock staff login) and configure the custom staff login path dynamically (saves to `eligibility_rules`).
- **Self-Healing:** Automatically synchronizes `auth.users` and `public.profiles`. Deleting a user safely removes them from both, and the CLI checks for desyncs.
- **Integritas Akun (`[8]`):** diagnosa 1 NIM ↔ 1 Gmail (ghost/mismatch/unsync via `list_google_identity_issues`), hapus akun ghost Google, perbaiki mismatch (`resolve_google_identity`). Butuh migrasi `0027` ter-push; ada fallback diagnosa client-side bila RPC gagal.
- **Safeguards:** Deletion actions require explicit confirmation phrases (e.g., "HAPUS PROPOSAL") and display impact previews to minimize human error.

**Web Push (Phase 5):** client subscribes via `src/lib/push.ts` → row in `push_subscriptions`; `push-notify` Edge Function dispatches by `user_id` or `role` (role=`student`/`admin` = admin JWT only). `notification-dispatch` handles admin announcements + scheduled automation rules (`announcements`, `notification_rules`). SW display/click handlers live in `public/push-sw.js` (imported into the generated SW via `workbox.importScripts`). Edge Function secrets:

```bash
supabase secrets set VAPID_PUBLIC_KEY=… VAPID_PRIVATE_KEY=… VAPID_SUBJECT=mailto:admin@uncp.ac.id
supabase secrets set NOTIFICATION_CRON_SECRET=…   # optional, for cron header
supabase functions deploy push-notify
supabase functions deploy notification-dispatch
```

Supabase local (when initialized):

```bash
supabase start               # local Supabase stack
supabase db push             # apply pending migrations (0010–0035; see migrations/)
supabase functions serve     # local Edge Functions
```

## Architecture

```
src/
├── features/
│   ├── auth/          # login, register, Google OAuth, session, role guards
│   ├── proposals/     # form, draft, submit, status, studentNav config, Lampiran print
│   ├── kaprodi/       # review queue; approve/revise/reject titles only (no tahap, no supervisors)
│   ├── admin/         # schedules, eligibility, students (search/sort), supervisors
│   │                  #   (assignment + load), stats, form fields, announcements,
│   │                  #   payment CSV imports (auto-sync registration), writing guides
│   ├── notifications/ # in-app center — role-specific sources & deep links
│   └── profile/       # account settings, install app entry
├── layouts/           # TabShellLayout — persistent shell + keep-alive tabs
├── components/        # AppShell, BottomNav, StudentSidebar, KaprodiSidebar,
│                      # SidebarAccountNav, PwaPrompt, auth/AuthDesktopPanel, …
│                      # (AdminSidebar lives in features/admin/)
├── composables/       # useEligibility, useOfflineSync, usePwaInstallPrompt,
│                      # useSlidingHighlight, useShellChrome, useStudentProposalFab,
│                      # useMobileKeyboard
├── stores/            # auth, pwa, theme, sync, notifications, studentNav, studentProposals, adminNav
├── lib/
│   ├── supabase/      # typed client + query helpers (only entry to Supabase)
│   ├── db.ts          # Dexie offline drafts
│   ├── proposalAccess.ts  # lampiran ownership helper
│   └── pwaInstall.ts  # install prompt snooze & platform detection
└── router/            # Vue Router + role meta guards

supabase/
├── migrations/        # SQL schema + RLS + perf (0010–0035; academic_periods, supervisor NUPTK, stats RPC, role guard, portal settings, payment import, writing guides, boolean rules, identity integrity, NFR hardening/RLS merges)
└── functions/         # Edge Functions (push-notify, notification-dispatch, push-diag, delete-ghost-user)
```

**Module map:**

- **`src/lib/supabase/`** (satu-satunya pintu ke Supabase dari UI): `client.ts` (klien + `isSupabaseConfigured`), `types.ts` (tipe & label domain), `proposals.ts` (+ `assignProposalSupervisors`, `listApprovedForAssignment`), `profiles.ts` (+ `checkEligibility`, `isSubmissionDayOpen`, `searchStudents`, `listStudentDirectory`), `references.ts`, `supervisors.ts` (+ `listSupervisorsWithLoad`), `schedules.ts`, `verification.ts`, `formFields.ts`, `researchThemes.ts`, `announcements.ts`, `notificationRules.ts`, `paymentImports.ts` (+ `parsePaymentCsv`), `writingGuides.ts`, `adminStats.ts`, `pushSubscriptions.ts`, `notify.ts`, `pushDiag.ts`, `googleAuth.ts`, `identityIntegrity.ts` (+ `getNimRegistrationInfo` gmail tersensor, `deleteGhostAccount`, `classifyGoogleAuthMode`), `errors.ts`, `index.ts`.
- **`src/stores/`** (Pinia): `auth.ts` (+ `dispose()` untuk unsubscribe auth listener), `pwa.ts`, `theme.ts` (mode tampilan `system`/`light`/`dark` + persist + meta theme-color), `sync.ts`, `notifications.ts` (+ `MAX_READ_IDS` pruning localStorage), `studentNav.ts`, `studentProposals.ts` (cache + inflight dedupe), `adminNav.ts`.
- **`src/composables/`**: `useEligibility.ts`, `useOfflineSync.ts`, `usePwaInstallPrompt.ts`, `useSlidingHighlight.ts`, `useShellChrome.ts`, `useStudentProposalFab.ts`, `useIsDesktop.ts`, `studentFabContext.ts`, `useMobileKeyboard.ts`.
- **`supabase/functions/`** (Deno Edge): `push-notify/` (dispatch per user/role), `notification-dispatch/` (pengumuman + aturan otomatis + cron), `push-diag/` (diagnostik), `delete-ghost-user/` (hapus akun Google tanpa NIM & tanpa proposal — dipanggil saat "Batal" di popup "Akun belum terdaftar").

**Data flow:** View → Pinia/composable → `lib/supabase` service → Supabase (RLS enforced). Offline drafts → Dexie → sync queue → replay on `online` / `visibilitychange` only (no Background Sync registration — SW has no `sync` handler).

**PWA flow:** `vite-plugin-pwa` registers SW → `PwaPrompt.vue` handles update/offline/install UI → `usePwaInstallPrompt` schedules install banner → `stores/pwa.ts` holds `beforeinstallprompt` deferred event.

**Theme (dark mode):** all colors flow through `@theme` CSS variables in `src/style.css`; `html.dark { --color-*: … }` overrides them so Tailwind utilities re-theme automatically. `stores/theme.ts` holds `light|dark|system` (default **light**, persist `localStorage['uncp-theme']`; `system` mengikuti OS live), applies `.dark` + `color-scheme` + meta `theme-color`, and follows OS changes live in system mode. Anti-FOUC inline script in `index.html` pre-applies before first paint (dark hanya bila pref = `dark` atau `system`+OS gelap). Toggle UI: `ThemeModeSelect.vue` (segmented Terang/Gelap/Sistem) in Profil — all roles. Keep Lampiran sheets white (paper preview = print); never pair fixed-light fills (`bg-primary-fixed`, `bg-success`) with light-on tokens in dark; **never use dark tokens (`text-on-primary`/`text-on-secondary`) on `bg-*-container` in dark** — the dark-olive text/icon melts into the container (~1.6–1.9:1). Logo/avatar/icon on containers use mode-aware `text-on-primary dark:text-on-primary-container`. See docs/DESIGN.md §Dark mode.

**Roles (do not mix workflows):**
- **Student** — draft/submit proposals, track status, print Lampiran when eligible. Login/registrasi: **Google OAuth (utama)** + **NIM & password (opsi)** — kampus tanpa akun email, Gmail disarankan; email sintetis `{nim}@student.uncp.ac.id` tetap dipakai untuk opsi NIM.
- **Kaprodi** — approve / revise / reject **titles only**. No `submission_stage` UI; no Pembimbing I/II selection. Home: `/kaprodi` only (`roles: ['kaprodi']`).
- **Admin** — schedules, eligibility verification, students, **assign Pembimbing I & II** after `approved` (tab Dosen), load visibility per dosen, form fields, announcements, **import pembayaran keuangan via CSV** (tab Pembayaran → auto-sync `is_registered_current_semester` + auto-approve verifikasi tertunda bila kelayakan terpenuhi), **unggah panduan PDF** (tab Panduan → terlihat mahasiswa setelah `approved`/`completed`). Never land on Kaprodi routes (router redirects `kaprodi-dashboard` / `kaprodi-review` → `admin-dashboard`).

**In-app notifications (`stores/notifications.ts`):**
- Student → own proposal status + announcements → student dashboard / notifications.
- Kaprodi → review queue → `kaprodi-review`.
- Admin → pending verification (`?tab=verification`) + approved awaiting supervisors (`?tab=supervisors`) — **not** Kaprodi queue.
- Opening `/notifikasi` (`NotificationsView`) marks all visible items read (`markAllRead`) so the red badge clears immediately (also on `keep-alive` re-activate).

**Shell / nav pattern:**
- Shared chrome: `AppShell` (sticky header `z-30`) + role sidebars (`lg+`) + `BottomNav` (mobile).
- Desktop sidebar (`lg+`): sticky **in-flow** rail `4.75rem` → expands to `15rem` on hover/`focus-within` and **pushes** main content (not a fixed overlay). Inner layout stays 15rem; outer width clips then reveals labels (fade-in). Styles in `src/style.css` (`.desktop-sidebar*`).
- Tab routes (`/mahasiswa`, `/kaprodi`, `/admin`, `/notifikasi`, `/profil`) use `TabShellLayout` + `keep-alive`.
- Account actions (Notifikasi / Profil / Keluar) live in sidebar footer via `SidebarAccountNav` — **not** in the top header. Header shows title (+ optional `header-actions` slot) only.
- Student: Notifikasi & Profil stay in main nav; footer is Keluar (+ FAB when applicable).
- Admin sidebar tab clicks must `router.push` to `admin-dashboard` when leaving Notifikasi/Profil (dashboard unmounts otherwise).
- Active tabs: `NavSlidingHighlight` + `data-nav-key` + `useSlidingHighlight`. Student config: `features/proposals/studentNav.ts`; admin tabs: `features/admin/adminNav.ts`.
- Forms: prefer `AppSelect.vue` (Headless UI) over native `<select>`. Mobile keyboard: `useMobileKeyboard` hides bottom chrome while typing.
- Dynamic Lampiran fields: `form_fields` + `proposals.extra_answers`. Print: `/lampiran-1/:id`, `/lampiran/:id` — `meta.roles: ['student','kaprodi']` + `canViewProposal` ownership check (student = own only; kaprodi may open from review). Print views enforce formal styling: Times New Roman, 3-column grid header for logos, and `break-inside-avoid` to prevent signature orphans.
- Review detail back/home (`ReviewDetail.vue`) uses role: admin → `admin-dashboard`, kaprodi → `kaprodi-dashboard`.

**Admin staff UI (search / sort):**
- `AdminStudents` — gelombang tabs (Semester berjalan / Semua / Ganjil–Genap per tahun); search nama/NIM/telepon/email/angkatan; sortable columns including pembimbing when assigned.
- `AdminSupervisors` — sub-tab **Kelola Dosen** (CRUD: nama, NIDN/NUPTK min satu, bidang wajib) + **Penugasan** (period filter + pending/done/all + search); `assignProposalSupervisors` → `completed` when both I & II set.
- `AdminStatsOverview` — monthly trend bar chart needs a definite-height track (`h-44`); bars use `%` height inside that track (do not nest `%` height in auto-height flex columns).
- `AdminPayments` — upload CSV (col `nim` wajib, `paid_at` opsional); parsed client-side (`parsePaymentCsv`) → `import_payments(jsonb, uuid, text)` SECURITY DEFINER RPC upserts `payment_records`, flips `is_registered_current_semester`, and auto-approves pending verification requests when `check_student_eligibility` returns `ok=true`. Unmatched NIMs stay in the manual verification queue. Riwayat import audit per batch (`payment_imports`). Drag-and-drop uploads must use `<div role="button">` instead of `<label>` to prevent event bubbling conflicts with hidden inputs.
- `AdminWritingGuides` — CRUD panduan PDF (judul, deskripsi, kategori `proposal`/`skripsi`/`lainnya`, toggle `visible_after_approval`, sort order, toggle aktif). Upload via `writingGuides.ts` → bucket `guides` (public URL). Delete memakai `window.prompt` dengan frase `HAPUS PANDUAN <title>` (mirror pattern penghapusan `AdminSupervisors`). Section "Panduan Penulisan" muncul di `StudentDashboard` hanya bila ada proposal `approved`/`completed`. Drag-and-drop PDF uploads must use the same `<div>` pattern as `AdminPayments`.

**Eligibility rules (admin-configurable via tab Kriteria):**
- `min_sks`, `min_semester` (numeric) — setiap rule punya toggle **aktif/nonaktif** + input nilai. Nonaktif → rule tidak diperiksa (di-omit dari checklist mahasiswa & skip di `check_student_eligibility`).
- `require_pdk`, `require_registration`, `use_payment_import` (boolean toggles) — enforcement **hanya** dikontrol toggle `is_active` (aktif = diwajibkan `true`, nonaktif = tidak diperiksa). Tidak ada sub-toggle nilai di UI; `rule_value` di-normalisasi otomatis saat toggle (`AdminRules.toggleActive`) dan tidak lagi dibaca oleh `check_student_eligibility` (migrasi 0026).
- `use_payment_import` — when active, `check_student_eligibility` prefers `payment_records` for the current academic period as the registration source of truth, falling back to `profiles.is_registered_current_semester`. Toggle dimatikan → sistem kembali ke mode flag manual.
- Checklist mahasiswa (`buildChecklist`) honor rule aktif: rule nonaktif di-omit dari daftar; nilai numeric dipakai sebagai threshold aktual. FAB "Ajukan" juga fetch rules agar tidak memblokir mahasiswa saat rule dimatikan admin. Komponen UI *Status Kelayakan* menggunakan tata letak *adaptive flex-wrap* agar kartu tetap proporsional (melebar memanjang) jika hanya sedikit *rule* yang diaktifkan.

**Sticky header (do not regress):**
- `AppShell` header is `sticky top-0`. Ancestors must **not** use `overflow-x: hidden` (breaks sticky in browsers). Use `overflow-x: clip` on `html`/`body`/`App.vue` root, and `overflow-x-clip` on `main` only.
- Same sticky pattern on Lampiran print toolbars (`LampiranSatu` / `LampiranDua`).

**Accent / revisi contrast:**
- `AppButton` variant `accent` = `bg-tertiary-fixed-dim` + `text-on-tertiary-fixed` (dark brown on amber). Never pair amber fill with `text-on-tertiary-container` (low contrast — “nyaru”).
- Same pairing for `StatusChip` `revision_required` and offline `OfflineBar` amber tone.

**Performance (staff scale & frontend):**
- **Vite Chunk Splitting:** Explicit `manualChunks` in `vite.config.ts` separates `vendor-core` (Vue, Router, Pinia) and `vendor-forms` to prevent "Unused JavaScript" penalties on initial load.
- **Animations:** Use GPU-accelerated CSS (`transform`, `opacity`) instead of heavy repaints (`filter: blur`, `left`/`top`). **Halaman auth: dekorasi statis saja** (radial-gradient/tekstur titik, tanpa `blur-3xl` berukuran besar dan tanpa loop infinite pada area luas) — audit Lighthouse 2026-08-12: blob blur + drift menaikkan Speed Index (mobile 12.5s); setelah dihapus → 92/99. **Motion auth desktop yang diizinkan:** entrance terbatas & LCP-safe (headline statis; slide/rise stagger ≤0.6s, semua `lg:`), pulse kecil di satu chip, shine hover — hasil desktop 100 (SI 1.1s). Motion lain hanya untuk feedback interaksi.
- Prefer lean column selects + pagination in `lib/supabase/proposals.ts` / `profiles.ts` (avoid unbounded `select('*')`).
- Admin dashboard stats: call `admin_dashboard_stats(p_period_id)` RPC first (`adminStats.ts`); client aggregation is fallback only (or when `allPeriods: true`).
- Supervisor load: `supervisor_load_stats()` RPC first (`supervisors.ts`); client aggregation is fallback.
- Student proposal list: shared `stores/studentProposals.ts` with inflight dedupe (AppShell FAB + views).
- Kaprodi dashboard: single lean fetch + count helpers — avoid triple full-table downloads.
- Push fan-out: Edge Functions chunk recipients (~40). Migrations `0010`–`0035` must be applied on remote for RPCs, indexes, role guard bypass, portal settings, payment import pipeline, writing guides storage bucket, boolean-rule simplification, identity integrity, and NFR hardening (function EXECUTE revokes + merged RLS policies, `0034`–`0035`).
- **RLS convention (audit 0034–0035):** satu policy permissive **per aksi** per role-group dengan kondisi OR (jangan buat banyak policy tumpang tindih — tiap policy dievaluasi per baris); policy `for all` admin dipecah per-aksi; fungsi internal **SECURITY DEFINER hanya `grant execute to authenticated`** (revoke dari anon/PUBLIC — hanya `check_nim_available` + `get_nim_registration_info` yang anon); helper RLS (`is_staff`/`is_admin`/`is_kaprodi`/`my_role`) tetap dieksekusi authenticated karena dipanggil dari ekspresi policy. Verifikasi berkala: `supabase db advisors --linked` (baseline 2026-08-12: 58 WARN — lihat docs/REVIEW.md §11).
- **Academic periods:** `academic_periods` (ganjil/genap + `is_current`) scopes submission schedules, proposal pipeline (one active per period), staff filters, and `is_submission_day_open()`. Admin sets semester berjalan in tab Jadwal.
- **Notification read IDs:** `stores/notifications.ts` caps `localStorage` read IDs at 500 entries (prune oldest) to prevent unbounded growth over semesters.
- **Auth listener:** `stores/auth.ts` stores `onAuthStateChange` subscription and exposes `dispose()` for cleanup; skips `loadProfile()` on `TOKEN_REFRESHED` when profile is already loaded (saves ~1 request/hour per open tab).
- **Lampiran availability:** `isLampiranAvailable(status)` accepts both `approved` and `completed` — aligned with UI in `ReviewDetail.vue`.
- **Payment records:** `listMyPaymentRecords` uses `!inner` join to filter `is_current` server-side (not client-side).
- **RPC return validation:** `decideProposal` and `assignProposalSupervisors` validate `data?.id` before `normalizeFullRow` — throw if RPC returns null.

## Code Style

- `<script setup lang="ts">` for all Vue SFCs; Composition API only
- Named exports; no default exports except Vue SFC components
- Comments and identifiers in **English**; UI strings in **Bahasa Indonesia**
- Supabase client never imported directly in `.vue` files — use `src/lib/supabase/` modules
- Proposal status changes only via allowed transitions (see docs/PLANNING.md invariants)

## Testing

- Vitest + `@vue/test-utils` for units/composables
- **Note on Windows:** `bun run test` may fail with `EUNKNOWN, uv_spawn` due to a known `tinypool` issue on Bun+Windows. Use `bun run test:smoke` for primary integration validation, or run Vitest natively via Node (`npm run test`) if needed.
- Test eligibility logic, word-count validation, sync queue replay, PWA install helpers
- Do not mock Supabase in integration-critical tests without a documented reason
- File naming: `*.spec.ts` colocated or under `src/**/__tests__/`
- E2E/manual scripts live in `scripts/` (not Vitest)

## Git

- Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`
- Branch naming: `feat/`, `fix/`, `chore/` prefixes
- Lint + typecheck + test green before declaring done

## Docs maintenance protocol

Dokumentasi **hidup bersama kode** — perbarui saat terjadi perubahan materiil:

1. **Kapan memperbarui:** perubahan struktur folder, rute, model data/migrasi, alur fungsional, pola UI/desain, aturan kelayakan/status, tumpukan teknologi, atau strategi deploy/performa.
2. **Sumber kebenaran:** `package.json` (versi), `src/router/index.ts` (rute), `supabase/migrations/` (skema), `docs/DESIGN.md` (UI), `docs/DEPLOY.md` (operasional), `docs/REVIEW.md` (log audit).
3. **Konsistensi lintas-dokumen:** perintah/struktur berubah → `AGENTS.md`; perilaku pengguna/UI berubah → `README.md`/`DESIGN.md`/`PLANNING.md`; operasional berubah → `DEPLOY.md`; keputusan arsitektur → `PLANNING.md` (ADR + changelog).
4. **Catat riwayat:** naikkan `last_updated`/`version` dan tambahkan baris changelog di `PLANNING.md` untuk setiap sinkronisasi besar.
5. **Setelah edit kode:** jalankan `graphify update .` agar graf pengetahuan tetap mutakhir.

## Boundaries

### Always (do without asking)

- Read docs/PLANNING.md at conversation start (architecture, data model, flows, security, glossary)
- Run lint + typecheck before declaring done
- Update AGENTS.md when commands, folder structure, or role workflows change
- Update `.env.example` whenever new environment variables are added or modified (never commit `.env.local`)
- Update README.md / docs/DESIGN.md / docs/PLANNING.md when user-facing behavior or UI patterns change materially
- Enforce RLS on every new Supabase table
- After code edits, keep `graphify-out/` current when the graphify toolchain is available (`graphify update .`)

### Ask first

- Adding npm/bun dependencies
- Changing database schema or RLS policies
- Changing proposal status enum or eligibility rules
- Adding new user roles
- Adding hard supervision quotas or lecturer login

### Never

- Commit `.env`, `.env.local`, or any API keys
- Use Supabase `service_role` key in client code
- Bypass RLS with unchecked anon policies on proposals
- Edit `dist/` or build output
- Implement §3 "Rencana Software" as the only path without `form_fields` — use Admin Formulir / `extra_answers` instead
- Register Background Sync (`sync-proposals`) — there is no SW `sync` handler; use `online` / `visibilitychange` only (`useOfflineSync.ts`)
- Add hard supervision quota, lecturer login, or bimbingan progress features (title submission only; Admin load **visibility** is allowed)
- Put `overflow-x-hidden` on ancestors of the sticky `AppShell` header (use `overflow-x-clip` instead)
- Route Admin notification deep-links into Kaprodi queue/home (use admin tabs instead)
- Reintroduce Kaprodi UI for `submission_stage` or supervisor assignment
