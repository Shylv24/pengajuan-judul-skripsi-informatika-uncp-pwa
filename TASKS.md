# TASKS.md — UNCP Skripsi Proposal PWA Execution & Session Memory

> **Active Milestone:** v1.0 title-submission PWA · **Last Updated:** `2026-12-13`
> **Contract Links:** [`AGENTS.md`](AGENTS.md) · [`ARCHITECTURE.md`](ARCHITECTURE.md) · [`PRD.md`](PRD.md) · [`DESIGN.md`](DESIGN.md)

## 1. 🔄 Session State & Handoff

- **Current Active Task:** `Task 6.2 — On-device UAT sign-off`.
- **Production Supabase & Vercel deploy verified (2026-12-13).** Applied migrations `0040`–`0041` on production `skripsi-proposal-ucp` (`jskixyjnkeuvfqqtvdvs`; 41/41 local = remote). Deployed updated Edge Functions with `_shared/cors.ts` (`delete-ghost-user` v4, `push-notify` v14, `push-diag` v7, `notification-dispatch` v8; all 5 production functions `ACTIVE`). Verified `db advisors` improved from 58 WARN → **49 WARN / 0 ERROR** (only `check_nim_available` & `get_nim_registration_info` remain anon-callable per contract), `bun run test:db` **12/12 PASS**, `push-notify` CORS preflight HTTP 204 for `https://pengajuskripsiuncp.vercel.app`, anonymous calls blocked with HTTP 401 on all 4 deployed functions, and live Vercel serving HTTP 200 with all 6 OWASP headers + `/push-sw.js` `max-age=0, must-revalidate`. Note: staging (`evwppajopjpdwiwcfvay`) still needs DB login-role recovery/password before pushing `0040`–`0041` to staging.
- **Full-stack audit, hardening, E2E suite, and cleanup (2026-12-13).** Completed full-stack Frontend, Backend/Edge Functions, and Database/RLS audit after unified academic onboarding (`0040`), created append-only hardening migration `0041_db_audit_hardening.sql` + `supabase/tests/security_invariants.sql`, added shared Edge Function CORS/security utilities (`_shared/cors.ts`), added OWASP headers + CSP in `vercel.json`, removed shared-device `supabase-api` SW runtime cache, closed FW-01 (`StaffLoginView.vue`), fixed NIM password changes (`changePasswordWithCurrent`), always-visible writing guides, optional `min_words`, Lampiran 1/2 guards, dark contrast, and all Admin/Kaprodi/Student form/race/validation defects. Installed `e2e@0.26.1` + `@e2e-dev/web@0.17.2` and added a 16-test cross-role E2E suite (`e2e/*.e2e.ts`). Removed obsolete scripts, 4 dead `src/` files, temp/cache folders, and retired the legacy Stitch toolchain (preserving all thesis files in `docs/`). Verified `typecheck` (0 errors), `lint` (0 errors), Vitest (37 files / 182 tests), PWA build (`dist/sw.js`, 73 precache entries), and `bun run test:e2e` (4 files / 16 tests PASS). [Audit log](docs/REVIEW.md#17-audit-menyeluruh-full-stack-dan-pengujian-e2e-2026-12-13)
- **Unified student academic onboarding (2026-12-13).** Extended `/lengkapi-profil` (`CompleteGoogleProfileView.vue`), `useAuthStore` (`needsAcademicOnboarding`, `needsProfileOnboarding`), router guards, `RoleRedirect.vue`, and `RegisterView.vue` so **both** Google and NIM + password signups must fill **Konsentrasi** and **Angkatan** once before entering `/mahasiswa`. Added migration `0040_student_academic_onboarding_all_methods.sql` with `complete_student_academic_profile`, aligned `get_student_onboarding_cohorts()` to read stored `min_semester` even when inactive, and updated `guard_student_profile_fields()`. Surfaced student cohort and concentration across Admin (`AdminVerification.vue`, `AdminStudents.vue`, `AdminSupervisorAssignments.vue`) and Kaprodi (`proposals.ts`, `KaprodiDashboard.vue`, `ReviewDetail.vue`).
- **Onboarding cohort picker (2026-12-08).** The user clarified that the semester minimum applies to the displayed cohort choices. The profile view reads the stored minimum from `min_semester` even when the proposal eligibility toggle is off. For `2026/2027 Ganjil` with the stored value `7`, the visible range is `2020`–`2023`. Focused Vitest, lint, and typecheck passed.
- **Production Supabase (2026-12-08).** Applied and verified migrations `0037`–`0039` on `skripsi-proposal-ucp`. Deployed `verify-reference-pdf` and confirmed it is active and returns HTTP 401 for an anonymous request. Verified the title similarity and PDF RPCs exist, with both onboarding RPCs executable by `authenticated` and restricted from `anon`. Production reports `2025/2026 Ganjil` as the active period and a stored but inactive `min_semester` rule of `7`.
- **Student cohort onboarding (2026-12-08).** `CompleteGoogleProfileView.vue` shows concentration and cohort choices with an estimate from the active `min_semester` rule through semester 14. Migration `0039` validates the range and saves the initial academic data in the Google identity transaction. Admin verification supplies the official semester. The semester cap passed typecheck, focused lint, two focused Vitest tests, 29 SQL fixture checks, and Chrome verification at 320, 390, and 1440 px. Evidence is in `.frontend-qa.local/student-cohort-cap-evidence/`.
- **Supervisor picker refinement (2026-12-08).** The `AdminSupervisorAssignments.vue` dialog shows each supervisor’s name and current-semester load. `AppSelect.vue` keeps the load visible when long names wrap. The selected supervisors’ expertise, NIDN, and NUPTK are in an expandable section. Typecheck, PWA build, and 165 Vitest tests passed. Chrome verified the picker, detail disclosure, keyboard behavior, and save at 320, 390, 694, and 1440 px without horizontal overflow. Evidence is in `.frontend-qa.local/supervisor-picker-evidence/`. Task 6.2 remains the next release check.
- **Admin verification and assignment UX (2026-12-08).** Implemented the paginated queues for `REQ-ELIG-02` and `REQ-ADM-03` in `AdminVerification.vue` and `AdminSupervisorAssignments.vue`. Verification prefills the profile and advances within the search after approval. Assignment defaults to incomplete proposals in the current semester and keeps the search and filter after a save. The detail view shows title similarity, supervisor field, and load. Typecheck, focused lint, 164 Vitest tests, and the PWA build passed. Chrome exercised both queues with 206 fixture rows at 320, 390, and 1440 px, including retry, focus, and save flows. Evidence is in `.frontend-qa.local/admin-queue-evidence/`. Repository-wide lint reports errors in generated QA assets. Task 6.2 remains open for on-device UAT.
- **Theme and motion audit (2026-11-27):** Added themed dialogs, disclosures, choice controls, and validation feedback. Verified 270 Chrome route combinations and 108 follow-up checks across roles, themes, and viewport sizes. Focused interactions covered keyboard navigation, reduced motion, typed confirmations, notification scheduling, and modal focus. Build, typecheck, and 161 Vitest tests passed. [Audit details](docs/REVIEW.md#16-audit-tema-dan-transisi-lintas-peran-2026-11-27)
- **Session Status:** Cross-role UX audit completed locally. The five P1 findings are prioritized in [REVIEW §15](docs/REVIEW.md#15-audit-pengalaman-pengguna-mahasiswa-kaprodi-dan-admin-2026-11-27). The title and reference workflow passed its Supabase staging smoke test. On-device UAT remains open.
- **Title and reference feature (2026-11-27):** Implemented `REQ-REV-04` and updated `REQ-PROP-03`. Kaprodi and Admin share the title results component. Students can enter a citation or verify a public PDF link. Migrations `0037` and `0038` add the archive RPC, link verification state, submission guard, and legacy PDF reads.
- **Feature verification:** Typecheck, production build with 70 Workbox precache entries, and 148 Vitest tests passed. PostgreSQL passed 29 SQL checks and three two-session reference/submit races. Deno checked a public PDF. Chromium fixtures covered all three roles, both PDF link types, offline controls, retry, keyboard focus, and the printed URL in Lampiran 1. The local database fixture supplied managed Supabase schemas and the legacy `app_settings` relation expected by migration `0034`.
- **Supabase staging (2026-11-27):** The Free project `skripsi-proposal-staging` in Singapore (`evwppajopjpdwiwcfvay`) has migrations `0001`–`0038` and five active Edge Functions. All 23 public tables have RLS enabled. The hosted smoke test passed password sign-in, public PDF verification, HTML rejection, submission after a required recheck, archived title matching and role restrictions, and legacy signed PDF access. The test accounts and records were removed and the submission schedule was restored. The local PWA starts and builds against staging with `--mode staging`. The CLI remains linked to the production project. [Staging setup and bootstrapping](docs/DEPLOY.md#supabase-staging)
- **Book cover verification (2026-11-26):** Both student auth pages passed the 20 Chromium layout combinations and local fixture flows. Mobile Lighthouse measured Performance 99 and Accessibility 100 on each page. Typecheck, production build, the focused login test and lint passed with 314 existing lint warnings. Updated screenshots are in `docs/screenshoot/terbaru/`.
- **2026-11-26 orientation:** Reviewed the project contracts and traced draft saving, online submission, Kaprodi decisions, and Admin supervisor assignment through the Vue and SQL implementation. `TASKS.md` was the only file edited. Typecheck passed and lint reported 0 errors and 647 warnings. Tasks 6.2 and 6.7c are still open.
- **2026-11-26 Git and documentation check:** GitHub `main` pointed to `dbb2adb`. Local `main` was two screenshot documentation commits ahead at `efac315`. README, deployment instructions, architecture map, and PRD migration history stop at `0035`. The PRD also predates the `0036` staff guard and current push authorization. Its offline conflict rule still needs the B-05 check. Follow up on these documentation differences alongside the open release checks.
- **Active Worktree / Branch:** `main` includes the frontend modernization and updated setup, deployment, and design documentation.
- **Last Completed Task:** Full-stack audit, hardening (`0040`–`0041` + Edge + Frontend), `e2e-inc/e2e` suite, workspace cleanup, and documentation sync (2026-12-13).
- **Cross-role UX audit (2026-11-27):** Chromium covered 270 route, viewport, and theme combinations. Local evidence is in `.frontend-qa.local/ux-evidence/`.
- **Recently Modified Files:**
  - `supabase/migrations/0040_student_academic_onboarding_all_methods.sql`, `supabase/migrations/0041_db_audit_hardening.sql`, `supabase/tests/student_academic_onboarding.sql`, `supabase/tests/security_invariants.sql` — unified onboarding + full DB/RLS hardening + pgTAP tests.
  - `supabase/functions/_shared/cors.ts`, `push-notify`, `notification-dispatch`, `delete-ghost-user`, `push-diag`, `public/push-sw.js`, `vercel.json`, `vite.config.ts`, `scripts/db-clean.ts` — backend/PWA/CLI security & reliability fixes.
  - `src/stores/*`, `src/router/index.ts`, `src/lib/*`, `src/features/*`, `src/components/*` — unified onboarding, P0–P3 frontend fixes, FW-01 closure, and regression specs (`formValidation.spec.ts`, `payments.spec.ts`, `adminQueues.spec.ts`, `adminStats.spec.ts`, `pwaInstall.spec.ts`, `router/index.spec.ts`).
  - `e2e.config.ts`, `e2e/support/mockSupabase.ts`, `e2e/*.e2e.ts` — 16-test cross-role E2E suite using `e2e-inc/e2e` + `@e2e-dev/web`.
  - `AGENTS.md`, `ARCHITECTURE.md`, `PRD.md`, `README.md`, `TASKS.md`, `docs/DEPLOY.md`, `docs/REVIEW.md` — full doc sync + §17 audit record.
  - `src/components/AppDialog.vue`, `AppDisclosure.vue`, `ConfirmModal.vue`, `AppSelect.vue`, and `src/style.css` — shared controls, keyboard focus, and motion.
  - `docs/DEPLOY.md` — staging environment, explicit CLI targets, and fresh database prerequisites.
  - `docs/screenshoot/` — refreshed the 27 role-based combined screenshots and aligned the page descriptions and manifest with the current frontend.
  - `docs/REVIEW.md` — cross-role UX findings, copy proposals, reproduction steps, and acceptance criteria.
  - `docs/screenshoot/umum/04-lengkapi-profil-umum.png` — refreshed desktop and mobile profile completion screenshot using simulated data.
  - `src/features/auth/CompleteGoogleProfileView.vue` — aligned Google profile completion with the student authentication layout.
  - `docs/screenshoot/terbaru/` and `docs/screenshoot/README.md` — updated login and registration screenshots, including combined 300 DPI desktop and mobile views.
  - `src/components/auth/StudentAuthLayout.vue`, `src/features/auth/LoginView.vue`, and `src/features/auth/RegisterView.vue` — shared student auth layout, form accessibility, and registration confirmation.
  - `src/features/auth/__tests__/LoginView.spec.ts` — ensures the email recovery field starts empty even if the student entered a NIM on the login form.
  - `src/features/proposals/`, `src/stores/sync.ts`, and `src/lib/db.ts` — student next action, autosave, duplicate submission guard, and recovery for conflicting drafts.
  - `src/components/`, `src/features/admin/`, `src/features/kaprodi/`, and auth/profile/notifications views — navigation, keyboard access, and presentation.
  - `DESIGN.md`, `PRD.md`, `ARCHITECTURE.md`, and `docs/REVIEW.md` — updated UX and sync behavior with audit findings.
  - `supabase/migrations/0036_security_hardening.sql` — signup role, proposal state machine, RPC boundaries, RLS, private references bucket, payment import fix.
  - `supabase/functions/push-diag/index.ts`, `supabase/functions/push-notify/index.ts` — admin/caller/target authorization.
  - `src/lib/supabase/references.ts`, `src/features/proposals/ReferenceManager.vue`, `src/features/kaprodi/ReviewDetail.vue` — signed reference URLs.
  - `scripts/verify-security-and-rules.ts` — 44-check runtime harness (production guard, cleanup).
  - `docs/screenshoot/**` — 27 gambar gabungan desktop+mobile (3980 px, 300 DPI), dokumentasi per role, README, `manifest.json`.
  - `AGENTS.md`, `ARCHITECTURE.md`, `PRD.md`, `DESIGN.md` — five-file contract (earlier).
- **Verification (2026-11-24):** `scripts/verify-security-and-rules.ts` → **46/46 PASS** on production dummy data (cleanup 0 residue; 3 existing admins unchanged); `bun run typecheck` → clean; focused ESLint → 0 errors; `bunx vitest run --no-file-parallelism` → **28 files / 126 tests passed**; `bun run build` → PASS (`dist/sw.js`, 68 precache entries); `dist` scan → no `service_role`/VAPID private strings; migration `0036` applied; both Edge functions deployed; `https://pengajuskripsiuncp.vercel.app` returns 200 and serves the local production build.
- **Stage 3 (2026-11-24):** `e2e@0.24.0` + `@e2e-dev/web` → **13/13 PASS** (3 session setup + 10 browser tests) on `http://127.0.0.1:4173`; Playwright supplement → mobile 390/desktop 1280 no overflow + sticky header, offline reload (`online=false`, dashboard + banner), real print PDF (white/Times/3-column/border 0), PWA prompt + snooze + auth suppression, expired session → `/login?redirect=/mahasiswa`. Evidence: `STAGE3-E2E.md`, `stage3-artifacts/`.
- **Frontend verification (2026-11-26):** 129 Vitest tests passed across 28 files. Typecheck and Workbox build passed. ESLint reported 0 errors and 314 warnings. Chromium passed 216 route, theme, and viewport combinations plus the targeted draft, review, assignment, print, recovery focus, and CSV preview checks. Mobile login Lighthouse scored 99 for Performance and 100 for Accessibility. Local browser evidence is in `.frontend-qa.local/`.
- **Student auth verification (2026-11-26):** All 130 Vitest tests passed across 29 files. Typecheck and build passed, with 68 Workbox precache entries. ESLint reported 0 errors and the existing 314 warnings. Chromium passed 20 route, theme, and viewport combinations, plus short desktop and simulated mobile keyboard checks. Fixtures covered Google redirect parameters, NIM error and success, registration and its confirmation, and the OTP request and focus return. In the same local Lighthouse mobile setup, Performance rose from 94 to 99 on both pages and Accessibility stayed at 100. CLS was 0.003 for login and 0.002 for registration. Evidence is in `.frontend-qa.local/auth-before-*.json`, `.frontend-qa.local/auth-after-*.json`, and `.frontend-qa.local/auth-*.png`.
- **Active Blockers / Pending Human Decisions:**
  - `OQ-01` — on-device UAT (Android Chrome + installed iOS PWA) still the release gate.
  - Vercel Preview, Google OAuth, OTP recovery, and Web Push still need verification against the staging project.
  - Advisor baseline improved from 58 WARN → **49 WARN / 0 ERROR** after migration `0041` on production `jskixyjnkeuvfqqtvdvs`.
  - Staging (`evwppajopjpdwiwcfvay`) `cli/login-role` returned `28P01`; sync staging DB when DB password/access is refreshed.
- **Fixed during modernization:** the student dashboard loads the current academic period independently of the cached proposal list. The browser fixture asserts the semester label after the student submits and returns to the dashboard.
- **Compaction Rule:** after completing 1–2 tasks (or at 50–60% context), commit a clean checkpoint, update this block, and start a fresh session with the Resume Prompt below.
- **Next Immediate Step (Resume Prompt):**
  > *"Read `AGENTS.md` and `TASKS.md`. Run **Task 6.2** on-device UAT on Android Chrome and an installed iOS PWA against production (`https://pengajuskripsiuncp.vercel.app`), and optionally resync staging (`evwppajopjpdwiwcfvay`)."*

## 2. 📊 Milestone Overview

| Phase | Focus Area | `PRD.md` Coverage | Status | Progress |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 0** | Contract, scope boundary, palette | §1, §2, `DESIGN.md` §Overview | `[Completed]` | 3 / 3 |
| **Phase 1** | Foundation: scaffold, auth, roles, guards | `REQ-AUTH-01..06` | `[Completed]` | 4 / 4 |
| **Phase 2** | Proposal workflow, eligibility gates & Kaprodi review | `REQ-PROP-01..07`, `REQ-ELIG-01..04`, `REQ-REV-01..03` | `[Completed]` | 5 / 5 |
| **Phase 3** | References, admin config, verification | `REQ-ADM-01..08` | `[Completed]` | 5 / 5 |
| **Phase 4** | Offline drafts, PWA, install flow | `REQ-PROP-04`, `REQ-PWA-01..05` | `[Completed]` | 4 / 4 |
| **Phase 5** | Web Push, Lampiran export, Lighthouse | `REQ-NOTIF-01..03`, `REQ-LAMP-01..03` | `[Completed]` | 3 / 3 |
| **Phase 5b** | Payments, guides, flexible rules, identity | `REQ-AUTH-04`, `REQ-ELIG-02`, `REQ-ADM-06..08` | `[Completed]` | 3 / 3 |
| **Phase 6** | Documentation contract & release gates | `PRD.md` §8 | `[In Progress]` | 3 / 4 |

## 3. 🚀 Phased Implementation Tasks

### Phase 0: Contract & Scope Boundary
*Goal: the product boundary, architecture, palette, and non-goals are locked before code.*
- [x] **Task 0.1: Lock title-submission scope** `[AFK]` — Non-goals fixed (no SIAKAD, no lecturer login, no quotas). **Refs:** `PRD.md` §2. **Verify:** scope reviewed against every role flow.
- [x] **Task 0.2: Lock palette and visual direction** `[AFK]` — Color Hunt olive/amber palette, light-first, WCAG checks. **Refs:** `DESIGN.md` §Colors.
- [x] **Task 0.3: Lock architecture style** `[AFK]` — Thin client / fat RLS; ADR-01 recorded. **Refs:** `ARCHITECTURE.md` §1, §6.

### Phase 1: Foundation, Auth & Role Guards
- [x] **Task 1.1: Scaffold Bun + Vite + Vue 3 + TS + Tailwind v4 + Supabase** `[AFK]` — **Files:** `package.json`, `vite.config.ts`, `src/main.ts`, `src/style.css`. **Verify:** `bun run build`.
- [x] **Task 1.2: Identity flows** `[AFK]` — Google OAuth, NIM + password, staff portal, OTP recovery, completion onboarding. **Files:** `src/features/auth/*`, `src/stores/auth.ts`, `src/lib/nimAuth.ts`, `src/lib/supabase/googleAuth.ts`. **Verify:** `bun run test`, manual login on both paths.
- [x] **Task 1.3: Router guards and role redirects** `[AFK]` — **Files:** `src/router/index.ts`, `src/router/__tests__/index.spec.ts`. **Verify:** `bunx vitest run src/router/__tests__/index.spec.ts`.
- [x] **Task 1.4: 1 NIM ↔ 1 Gmail integrity** `[AFK]` — migrations `0027`–`0033`, ghost cleanup, masked lookup. **Refs:** `REQ-AUTH-04`. **Verify:** `bunx vitest run src/lib/supabase/__tests__/identityIntegrity.spec.ts` + `bun run scripts/e2e-google-integrity.ts`.

### Phase 2: Proposal Workflow & Eligibility Gates
- [x] **Task 2.1: Structured form with dynamic fields** `[AFK]` — **Files:** `src/features/proposals/ProposalForm.vue`, `src/lib/supabase/formFields.ts`. **Verify:** `bunx vitest run src/features/proposals/__tests__/formFields.spec.ts`.
- [x] **Task 2.2: Server-enforced word counts and status rules** `[AFK]` — migrations `0007`, `0022` (`enforce_proposal_rules`). **Refs:** `REQ-PROP-02`, `REQ-PROP-06`.
- [x] **Task 2.3: Eligibility checklist and rules** `[AFK]` — **Files:** `src/composables/useEligibility.ts`, `src/components/EligibilityChecklist.vue`. **Verify:** `bunx vitest run src/composables/__tests__/useEligibility.spec.ts`.
- [x] **Task 2.4: Submission-day windows per period** `[AFK]` — migration `0013`, `is_submission_day_open()`. **Refs:** `REQ-ELIG-03`.
- [x] **Task 2.5: Kaprodi queue and decision detail** `[AFK]` — **Files:** `src/features/kaprodi/KaprodiDashboard.vue`, `ReviewDetail.vue`. **Verify:** `bun run test:smoke` (workflow path).

### Phase 3: References, Admin Configuration & Verification
- [x] **Task 3.1: Journal references + PDF storage** `[AFK]` — `ReferenceManager.vue`, `lib/supabase/references.ts`.
- [x] **Task 3.2: Admin stats, students, supervisors** `[AFK]` — RPC-first dashboards; **Verify:** `bunx vitest run src/lib/__tests__/adminStats.spec.ts src/lib/__tests__/supervisors.spec.ts src/lib/supabase/__tests__/assignSupervisors.spec.ts`.
- [x] **Task 3.3: Verification queue and student edit** `[AFK]` — `AdminVerification.vue`, `StudentEditModal.vue`, `verification.ts`.
- [x] **Task 3.4: Forms, research themes, announcements** `[AFK]` — **Verify:** `bunx vitest run src/lib/__tests__/researchThemes.spec.ts src/lib/__tests__/notificationRulesLogic.spec.ts`.
- [x] **Task 3.5: Payment import, guides, flexible rules** `[AFK]` — migrations `0024`–`0026`; **Verify:** `bunx vitest run src/lib/supabase/__tests__/payments.spec.ts src/lib/supabase/__tests__/writingGuides.spec.ts`.

### Phase 4: Offline-First & PWA
- [x] **Task 4.1: Dexie drafts + sync queue** `[AFK]` — **Files:** `src/lib/db.ts`, `src/stores/sync.ts`, `src/composables/useOfflineSync.ts`. **Verify:** `bunx vitest run src/stores/__tests__/sync.spec.ts`.
- [x] **Task 4.2: Workbox PWA + update prompt** `[AFK]` — `vite.config.ts`, `public/push-sw.js`, `PwaPrompt.vue`. **Verify:** `bun run build && bun run preview`.
- [x] **Task 4.3: Deferred install prompt** `[AFK]` — `lib/pwaInstall.ts`, `usePwaInstallPrompt.ts`. **Verify:** `bunx vitest run src/lib/__tests__/pwaInstall.spec.ts`.
- [x] **Task 4.4: Theme system (light/dark/system + anti-FOUC)** `[AFK]` — **Verify:** `bunx vitest run src/stores/__tests__/theme.spec.ts`.

### Phase 5: Push, Lampiran & Performance
- [x] **Task 5.1: Web Push end-to-end** `[AFK]` — `push-notify`, `pushSubscriptions.ts`, `public/push-sw.js`. **Verify:** `bunx vitest run src/lib/__tests__/push.spec.ts src/lib/__tests__/vapid.spec.ts`.
- [x] **Task 5.2: Lampiran 1 & 2 builders and print views** `[AFK]` — **Verify:** `bunx vitest run src/features/proposals/__tests__/lampiran.spec.ts`.
- [x] **Task 5.3: Lighthouse and runtime validation** `[AFK]` — mobile 92 / desktop 100 (2026-08-13); workflow smoke 19/19; RLS baseline 58 WARN. **Refs:** `docs/REVIEW.md` §11.
- [x] **Task 5.4: Auth visual polish within performance budget** `[AFK]` — static decoration, limited entrance motion, double-bezel card. **Refs:** `DESIGN.md` §Components.

### Phase 6: Documentation Contract & Release Gates
- [x] **Task 6.1: Migrate docs to the Five-File + Skills + Harness contract** `[AFK]`
  - **Refs:** `docs/prompts/PROMPT_*.md` · `AGENTS.md` §1 routing index
  - **Files:** `AGENTS.md`, `ARCHITECTURE.md`, `PRD.md`, `DESIGN.md`, `TASKS.md`, `docs/prompts/*`, `docs/THESIS-CONTEXT.md`, `README.md`
  - **Action:** Replaced the single blueprint with the five contracts; stored the master prompts verbatim; moved the Indonesian thesis framing to `docs/THESIS-CONTEXT.md`; retired superseded docs.
  - **Verify (Inner Loop):** `bun run lint` 0 errors · `bun run typecheck` clean · `bunx vitest run --no-file-parallelism` 28 files / 126 tests · every root-doc/README link resolves · no live reference to a deleted doc remains (the two stale code comments were retargeted).
- [ ] **Task 6.2: On-device UAT sign-off** `[HITL]`
  - **Refs:** `PRD.md` `OQ-01` · Requirement flows §3
  - **Files:** none (manual test plan)
  - **Action:** Run the student submit → approve → assign → Lampiran flow on Chrome Android and installed iOS PWA (offline draft, push, install prompt).
  - **Verify:** checklist signed; any defect becomes a `REQ-*`-linked bugfix task.
- [x] **Task 6.3: Verify remote schema and advisors baseline** `[HITL]`
  - **Refs:** `ARCHITECTURE.md` §3 (`supabase/migrations/`) · `docs/REVIEW.md` §11
  - **Files:** `supabase/migrations/*` (read-only)
  - **Action:** Ran `bunx supabase` 3.2.0 against the linked production project (`jskixyjnkeuvfqqtvdvs`) from the cached link config.
  - **Verify:** `bunx supabase migration list --linked` → 35 local = 35 remote, no pending · `bunx supabase db advisors --linked` → 58 WARN / 0 ERROR, equal to the 2026-08-12 baseline (CLI notes `--linked` is deprecated in v4 in favour of `--remote`).
- [x] **Task 6.4: Second-opinion diff review before merge** `[HITL]`
  - **Refs:** `AGENTS.md` §Execution Protocol
  - **Files:** working-tree diff
  - **Action:** Independent reviewer audited the diff against code, deleted docs, links, secrets, and five-file structure.
  - **Verify:** verdict `PASS WITH FIXES`, no Critical findings; all High findings fixed in this migration — DESIGN token names aligned to `src/style.css`, PRD gained supervisor-reversal/one-title/push-notify-matrix/registration-precedence rules, two stale code comments retargeted, Superadmin runbook added, metrics re-based on committed artifacts.

- [x] **Task 6.5: Stage 2 security remediation (Batch 0–2)** `[HITL]`
  - **Refs:** `NEEDS-VALIDATION.md` (audit run), `STAGE2-RESULTS.md`, `REMEDIATION-PLAN.md`
  - **Files:** `supabase/migrations/0036_security_hardening.sql`, `supabase/functions/push-diag|push-notify/index.ts`, `src/lib/supabase/references.ts`, `src/features/proposals/ReferenceManager.vue`, `src/features/kaprodi/ReviewDetail.vue`
  - **Action:** Closed NV-11 (signup role), NV-01 (self-approval), NV-03 (post-submit refs), NV-05/06/07/10 (RLS/PII), NV-12/13 (staff/Admin boundaries), NV-14 (payment import), NV-02 (private references bucket).
  - **Verify:** migration `0036` applied; both Edge functions deployed; reference download moved to 10-minute signed URLs.
- [x] **Task 6.6: Re-run runtime security suite** `[HITL]`
  - **Action:** `ALLOW_PRODUCTION_SECURITY_TESTS=true bun run scripts/verify-security-and-rules.ts` with dummy prefix + `finally` cleanup.
  - **Verify:** **46/46 PASS**, 0 residue; 3 existing admins unchanged; `bun run typecheck` clean; 126/126 tests; build PASS.
- [x] **Task 6.7a: Deploy the signed-URL client** `[HITL]`
  - **Action:** push `8a2767e` to `origin/main`; Vercel production deployed automatically.
  - **Verify:** `https://pengajuskripsiuncp.vercel.app` → 200; remote bundle matches the local build.
- [x] **Task 6.7b: Stage 3 browser/visual core (Chromium)** `[HITL]`
  - **Action:** ran the 7 B-01..B-07 checks against `http://127.0.0.1:4173` with seeded dummy roles; supplemented Playwright for print/offline/PWA/expiry.
  - **Verify:** `e2e` **13/13 PASS**; Playwright supplement passes (mobile/desktop/dark, offline reload, print PDF, prompt/snooze, expired redirect); cleanup 0 residue.
- [ ] **Task 6.7c: Stage 3 residuals** `[HITL]`
  - **Action:** offline draft save/reload, idempotent double-submit, stale local draft conflict, repeated TabShell listener stress; on-device Android/iOS UAT.
  - **Progress (2026-11-26):** Chromium fixture tests passed local draft reload, single submission after two clicks, and conflict recovery. The Vitest keep-alive test passed repeated dropdown listener cleanup. Staging and physical-device checks remain open.
  - **Refs:** `STAGE3-E2E.md` §4; `NEEDS-VALIDATION.md` §C.
- [x] **Task 6.7d: Role-based screenshot documentation** `[AFK]`
  - **Files:** `docs/screenshoot/**`
  - **Action:** captured 27 route views (4 umum, 7 mahasiswa, 4 Kaprodi, 12 Admin) at standard desktop 1440×900 and mobile 390×844 viewports, composed side-by-side on white, and wrote one-paragraph-per-page role documentation.
  - **Verify:** 27 PNG at 3980×2152 / 300 DPI; every page exactly one paragraph; `manifest.json` has 27 entries; no source/DB changes; demo fixtures only.

- [ ] **Phase 6 Exit Gate (Outer Loop Verification)** `[HITL]`
  - **Verify (Outer Loop):** `bun run lint` + `bun run typecheck` + `bun run test` (or `test:smoke` on Bun/Windows); verify all `REQ-*` statuses in `PRD.md`; check `DESIGN.md` tokens against `src/style.css`; run a second-opinion diff review; then commit with a conventional message.

## 4. 🧠 Lessons Learned & Anti-Regression Log

| Date | Task | Pitfall or Discovery | Fix Applied | Harness Status |
| :--- | :--- | :--- | :--- | :--- |
| 2026-07-27 | Phase 2 | Registering Background Sync without a service-worker `sync` handler = dead code (and unsupported on iOS) | Sync only on `online` / `visibilitychange` | `Promoted` — ADR-02 + `sync.spec.ts` |
| 2026-07-13 | Phase 3 | `overflow-x-hidden` on an ancestor broke the sticky `AppShell` header | `overflow-x: clip` on html/body/root, `overflow-x-clip` on main | `Promoted` — `DESIGN.md` Layout + `AGENTS.md` footguns |
| 2026-08-12 | Phase 5 | Dark `text-on-primary` on `bg-*-container` collapsed to ≈1.6–1.9:1 (logo/avatar invisible) | Mode-aware `text-on-primary dark:text-on-primary-container` | `Promoted` — `DESIGN.md` Colors, `AGENTS.md` |
| 2026-08-12 | Phase 3 | RPC `decide_proposal` / `assign_proposal_supervisors` could normalize an empty proposal when `data` was null | Validate `data?.id` before `normalizeFullRow` | `Promoted` — service rule (PRD §6) |
| 2026-08-12 | Phase 2 | Revision and rejection shared one `notes` ref, leaking text between actions | Split `revisionNotes` / `rejectionNotes` | `Promoted` — `ReviewDetail` invariant |
| 2026-08-12 | Phase 2 | Word-count conflict resolution used hard-coded 300/200 instead of `form_fields` | Read minimums from `form_fields` | `Promoted` — `REQ-PROP-02` |
| 2026-08-12 | Phase 4 | Notification read IDs grew without bound in localStorage | Cap at 500 and prune oldest | `Promoted` — store rule |
| 2026-08-12 | Phase 5 | Lampiran availability only accepted `completed`, but UI offered it for `approved` | `isLampiranAvailable` accepts both | `Promoted` — `lampiran.spec.ts` |
| 2026-08-12 | Phase 3 | Payment records filtered by current period client-side | `!inner` join filters server-side | `Promoted` — `payments.spec.ts` |
| 2026-08-13 | Phase 5 | Auth Lighthouse dropped (mobile 84) because of `blur-3xl` blobs + infinite motion | Static radial gradients; motion only for interaction/entrance | `Promoted` — `DESIGN.md` auth constraint |
| 2026-08-09 | Phase 3 | `<label>` drop zones swallowed `drop` events and produced empty files | `<div role="button">` + programmatic input click; `pointer-events-none` children | `Promoted` — `DESIGN.md` Components |
| 2026-08-05 | Tooling | `bun run test` can fail on Windows with `EUNKNOWN, uv_spawn` (tinypool) | Use `bun run test:smoke` or Vitest via Node | `Logged` — note in `AGENTS.md` |
| 2026-08-13 | Docs | One 62 KB blueprint drifted from code and duplicated rules across docs | Five-file contract with zero-overlap routing | `Promoted` — this migration |
| 2026-11-23 | Docs review | DESIGN token names drifted from `src/style.css` (invented `text-muted`/`border-subtle`); two code comments still pointed at deleted docs; Lighthouse claims lacked artifacts | Aligned YAML with real `--color-*` tokens; retargeted comments; metrics re-based on committed reports | `Promoted` — DESIGN sync rule + this migration |
| 2026-11-23 | Release build | `bun run build` fails at the Workbox service-worker step with `EPERM` temp-dir on Windows | Point `TEMP`/`TMP` at a writable folder; build emits `dist/sw.js` (68 precache entries) | `Promoted` — AGENTS/README Windows note |
| 2026-11-26 | Student auth | Opening email recovery copied the NIM into an email-only field and blocked OTP submission | Start the student recovery field empty | `Promoted` — `LoginView.spec.ts` |
| 2026-12-13 | Full-stack audit | Synthetic `@student.uncp.ac.id` accounts could not receive email OTP for profile password change | Added `changePasswordWithCurrent` re-auth flow for synthetic emails in `ProfileChangePasswordModal.vue` | `Promoted` — `e2e/student-flows.e2e.ts` |
| 2026-12-13 | Full-stack audit | Optional `long_text` fields with `min_words` rejected blank answers; writing guides with `visible_after_approval=false` never loaded pre-approval | Guarded `min_words` on non-empty text (client + SQL `0041`); loaded all active guides and filtered by approval state | `Promoted` — `formValidation.spec.ts`, `e2e/student-flows.e2e.ts` |
| 2026-12-13 | E2E Windows | Playwright Chromium fails with `EPERM` on default Windows `TEMP` and `0x80000003` sandbox crash in restricted shell | Set `chromiumSandbox: false` in `e2e.config.ts` and writable workspace `TEMP`/`TMP` | `Promoted` — `AGENTS.md` + `e2e.config.ts` |

## 5. 🗂️ Backlog & Deferred Items

- **Form-field versioning snapshot** — deactivated fields currently leave old `extra_answers` readable; snapshot answers at submit if the campus needs a strict audit of old forms.
- **SIAKAD integration** — deferred by design (non-goal). Revisit only if an official API appears.
- **Lecturer login / bimbingan tracking / hard quotas** — explicit non-goals (ADR-05); do not schedule without a PRD scope change.
- **Email templates** — OTP and notification emails still use Supabase defaults; brand them if the campus wants a consistent identity.
- **`push-notify` abuse surface** — student requests are strictly scoped to `proposal_submitted` on owned submitted proposals with server-overridden copy; add per-user rate limiting if high-volume traffic appears.
