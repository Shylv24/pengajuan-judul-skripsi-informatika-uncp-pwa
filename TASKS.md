# TASKS.md — UNCP Skripsi Proposal PWA Execution & Session Memory

> **Active Milestone:** v1.0 title-submission PWA · **Last Updated:** `2026-11-23`
> **Contract Links:** [`AGENTS.md`](AGENTS.md) · [`ARCHITECTURE.md`](ARCHITECTURE.md) · [`PRD.md`](PRD.md) · [`DESIGN.md`](DESIGN.md)

## 1. 🔄 Session State & Handoff

- **Current Active Task:** `Task 6.2 — On-device UAT sign-off (the only remaining release gate)`
- **Session Status:** `Blocked — waiting on human UAT` (docs migration + remote verification complete)
- **Active Worktree / Branch:** `main` — clean and synced with `origin/main`; HEAD contains the docs migration commit(s).
- **Last Completed Task:** `Task 6.4 — independent second-opinion review` (2026-11-23: verdict PASS WITH FIXES, all High findings fixed); earlier `Task 6.3` remote schema/advisors (35/35, 58 WARN / 0 ERROR) and `Task 6.1` docs migration; previous: `Phase 5b` (2026-08-07) and auth polish through 2026-08-13.
- **Recently Modified Files:**
  - `AGENTS.md` — rewritten as the compact operational hub (routing, commands, firewalls, footguns).
  - `ARCHITECTURE.md` — new spatial map: codemap, boundaries, firewalls, ADRs, extension recipes.
  - `PRD.md` — new semantic contract: `REQ-*`, data models, RPC/Edge contracts, edge cases, NFRs.
  - `DESIGN.md` — new visual contract (design.md spec tokens, dark-mode rules, print rules).
  - `TASKS.md` — this execution memory.
  - `docs/prompts/PROMPT_*.md` — master prompt templates stored per their storage notes.
  - `README.md` — documentation map and ADR links updated.
  - `src/style.css`, `src/composables/useOfflineSync.ts` — retargeted stale doc comments to the root contracts (comments only).
  - Deleted (superseded): `docs/PLANNING.md`, `docs/DESIGN.md`, `docs/STITCH_MCP_SETUP.md`, `docs/STITCH_OPUS_WORKFLOW.md`, `PRODUCT.md`.
- **Verification (2026-11-23):** `bun run lint` → 0 errors (647 pre-existing style warnings); `bun run typecheck` → clean; `bunx vitest run --no-file-parallelism` → **28 files / 126 tests passed** (`bun run test` hits the known Windows worker `EPERM` temp issue); all local links in the root contracts and README resolve; `bunx supabase migration list --linked` → 35/35 applied; `bunx supabase db advisors --linked` → **58 WARN / 0 ERROR** (matches the `REVIEW §11` baseline); independent review → **PASS WITH FIXES**, all High findings fixed; DESIGN YAML tokens → 31/31 exist in `src/style.css` and all `{colors.*}` / `{rounded.*}` refs resolve; `bun run build` → passes with `TEMP`/`TMP` pointed at a writable folder (PWA generated, 68 precache entries ≈ 3.3 MB); the plain build hits the Windows Workbox temp `EPERM`.
- **Active Blockers / Pending Human Decisions:**
  - `OQ-01` — on-device UAT sign-off (Android Chrome + installed iOS PWA) is still the release gate; requires a human tester.
  - Remote schema verified on 2026-11-23 (`0001`–`0035` applied; 58 WARN / 0 ERROR advisors) — no action needed.
- **Compaction Rule:** after completing 1–2 tasks (or at 50–60% context), commit a clean checkpoint, update this block, and start a fresh session with the Resume Prompt below.
- **Next Immediate Step (Resume Prompt):**
  > *"Read `AGENTS.md` and `TASKS.md`. Execute **Task 6.2** (on-device UAT: student submit → approve → assign → Lampiran, offline draft, push, install prompt), record findings here, then close the Phase 6 exit gate."*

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

## 5. 🗂️ Backlog & Deferred Items

- **Form-field versioning snapshot** — deactivated fields currently leave old `extra_answers` readable; snapshot answers at submit if the campus needs a strict audit of old forms.
- **SIAKAD integration** — deferred by design (non-goal). Revisit only if an official API appears.
- **Lecturer login / bimbingan tracking / hard quotas** — explicit non-goals (ADR-05); do not schedule without a PRD scope change.
- **Retire Stitch tooling** — `docs/STITCH_*.md` are removed, but `.agents/skills/stitch-*`, `.stitch/` reference HTML, `skills-lock.json`, and `.cursor/mcp.json` remain. Decide whether to keep the design-reference archive or remove the whole toolchain once it is confirmed unused.
- **Email templates** — OTP and notification emails still use Supabase defaults; brand them if the campus wants a consistent identity.
- **`push-notify` abuse surface** — any authenticated user can trigger `role=kaprodi` or `user_id` pushes (intentional for submit/review flows); add rate limiting or server-side invocation checks.
- **FW-01 exception** — `StaffLoginView.vue` imports the Supabase client directly; move sign-in into `lib/supabase/` and enable the ESLint import firewall.
