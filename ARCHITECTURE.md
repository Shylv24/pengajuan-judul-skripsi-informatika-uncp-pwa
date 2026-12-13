# ARCHITECTURE.md — UNCP Skripsi Proposal PWA

> **System Type:** Mobile-first, offline-capable PWA — Vue 3 SPA over Supabase BaaS (PostgreSQL + RLS, Auth, Storage, Deno Edge Functions), shipped as static assets on Vercel.
> **Connected Contracts:** [`AGENTS.md`](AGENTS.md) · [`PRD.md`](PRD.md) · [`DESIGN.md`](DESIGN.md) · [`TASKS.md`](TASKS.md)
> **Last verified against code:** 2026-12-13.

## 1. Bird's-Eye View

This system digitizes the thesis-title proposal flow (*Lampiran 1 & 2*) for Informatics students at Universitas Cokroaminoto Palopo. The hard technical problem is not the form UI: it is **enforcing academic business rules on an untrusted, frequently-offline client** while keeping a long prose form usable on low-end phones.

The architectural style is a layered SPA over a BaaS monolith — **thin client, fat RLS**. Views and Pinia stores own presentation and optimistic state; every rule that matters (word counts, eligibility, submission windows, status transitions, role escalation, supervisor assignment) is enforced in PostgreSQL through RLS policies, triggers, and `SECURITY DEFINER` RPCs. The client is treated as hostile; the database is the domain. Offline drafts live in IndexedDB and are replayed idempotently through page-lifecycle events, because iOS has no Background Sync.

Student drafts include written citations and verified public PDF links. Kaprodi reviews proposals with archive title comparisons. Admin manages periods, rules, fields, schedules, supervisors, payments, and guides. The PWA tracks proposal status, prints Lampiran 1 and 2, and sends Web Push and in-app notifications.

## 2. System Topology & Data Flow

```text
[features/*.vue views] ──► [Pinia stores · composables] ──► [src/lib/supabase/*] ──► [PostgREST + RLS]
        │                            │                                                   │
        │                            └──► [src/lib/db.ts — Dexie drafts + sync queue]     ▼
        │                                                                        [PostgreSQL + RLS]
        ├──► [Service Worker (Workbox)] ◄──── Web Push ◄──── [Edge Functions (Deno)]
        │           └── public/push-sw.js                      push-notify, notification-dispatch,
        └──► [Vercel static hosting]                            push-diag, delete-ghost-user
[scripts/ CLI] ──► service_role (server-side only) ──► Supabase admin APIs / DB
```

### Primary Execution Flows

1. **Draft → submit (student):** `ProposalForm` saves to Dexie and uses the sync store to write by `client_id`. The first write can insert a draft. Subsequent writes and submission require the expected server version and an editable status. PostgreSQL enforces eligibility and status via triggers and RLS, then the client notifies Kaprodi after a successful submission. Replay runs from `useOfflineSync` on `online` / `visibilitychange`. A changed server version leaves the local draft available for recovery.
2. **Decision (Kaprodi):** `KaprodiDashboard` → `ReviewDetail` → `decideProposal` → `decide_proposal` RPC (status change + `approval_logs` in one transaction) → push to the student.
3. **Assignment (Admin):** `AdminSupervisors` hosts `AdminSupervisorAssignments` → `assignProposalSupervisors` → `assign_proposal_supervisors` RPC. When both `supervisor_1_id` and `supervisor_2_id` are set, status becomes `completed`. The queue applies the returned proposal to its current results and refreshes the supervisor load separately.
4. **Eligibility & registration source:** `AdminPayments` → `import_payments` RPC upserts `payment_records`, flips `is_registered_current_semester` (only when targeting the active period, migration `0041`), and auto-approves pending verification requests when `check_student_eligibility` returns `ok`.
   Manual review goes through `AdminVerification` → `reviewVerificationRequest` → atomic `review_eligibility_verification` RPC (migration `0041`, with `PGRST202` fallback). Both admin queues read rows in ordered ranges before local search and display pagination.
5. **Identity:** `LoginView` / `StaffLoginView` → `stores/auth.ts` → `googleAuth.ts` / `nimAuth.ts` → `profiles` + `auth.identities`; triggers self-heal `google_email`, and `delete-ghost-user` removes an OAuth ghost that never completed onboarding.
   `CompleteGoogleProfileView` handles `/lengkapi-profil` for both Google and NIM students, reading cohort choices with `get_student_onboarding_cohorts`. Google users save identity + academic data via `complete_google_student_academic_profile`; NIM users save initial concentration and cohort once via `complete_student_academic_profile` (migration `0040`). The profile guard permits initial `NULL -> non-null` academic field fills only through these two trusted RPCs. The eligibility check uses the semester entered by Admin, and recorded cohort/concentration propagate to Admin queues and Kaprodi review views.
6. **Notifications:** `notify.ts` / `pushSubscriptions.ts` record device subscriptions; `push-notify` fans out to `user_id` or `role`; `notification-dispatch` handles announcements and scheduled rules; `NotificationsView` always works as the in-app fallback.
7. **Title comparison** uses a shared results component in `ReviewDetail` and the Admin assignment dialog. `get_proposal_title_similarity` checks the caller and target status, then ranks approved and completed titles using PostgreSQL trigram and term-overlap scores. The proposal table supplies the archive and two partial indexes support candidate selection.
8. **Reference verification** uses `verify-reference-pdf` to authenticate the student, check a public PDF, and record the timestamp through a service-role RPC. Reference writes and the submission transition serialize on the proposal row. The submission trigger checks verification age when the references field is active.

## 3. Code Map

```text
src/
├── features/     # Vertical slices: auth, proposals, kaprodi, admin, notifications, profile
├── components/   # Shared chrome: AppShell, AppButton, nav, PWA banner, StatusChip
├── layouts/      # TabShellLayout — persistent shell + keep-alive tab content
├── stores/       # Pinia: auth, theme, pwa, sync, notifications, studentNav, adminNav, studentProposals
├── composables/  # Eligibility, offline sync, PWA install, sliding highlight, shell chrome, keyboard
├── lib/
│   ├── supabase/ # The ONLY Supabase entry point (typed client + services)
│   └── *.ts      # Dexie drafts, proposal access, word count, push, install, formatting
└── router/       # Routes + role / student profile-onboarding guards
supabase/
├── migrations/   # Schema, RLS, RPCs, triggers, seeds (0001–0041)
├── tests/        # pgTAP SQL regression & security invariant tests
└── functions/    # _shared/cors.ts, push-notify, notification-dispatch, push-diag, delete-ghost-user, verify-reference-pdf
e2e/              # Cross-role browser E2E suite (e2e-inc/e2e + @e2e-dev/web)
public/           # push-sw.js, icons, PWA assets
scripts/          # Smoke / DB / Push / Superadmin CLI (never bundled)
```

### `src/features/` — Role vertical slices

- **Key Searchable Symbols:** `StudentDashboard`, `ProposalForm`, `ProposalListView`, `ReferenceManager`, `LampiranSatu`, `LampiranDua`, `KaprodiDashboard`, `ReviewDetail`, `AdminDashboard`, `AdminStatsOverview`, `AdminStudents`, `AdminSupervisors`, `AdminPayments`, `AdminWritingGuides`, `AdminRules`, `AdminVerification`, `AdminSchedules`, `AdminFormFields`, `NotificationsView`, `ProfileView`.
- **Boundary:** May import `@/components`, `@/stores`, `@/composables`, and `@/lib/**`. Cross-feature imports are allowed only through public modules (`lib/`, `stores/`, `studentNav.ts`, `adminNav.ts`), never another feature's view file.
- **Invariant:** No view talks to Supabase directly; route `meta.roles` is the only gate that decides which role dashboard renders. Admin must never land on Kaprodi screens (router redirects), and Kaprodi screens must never set `submission_stage` or pick supervisors.

### `src/lib/supabase/` — Data access and domain services

- **Key Searchable Symbols:** `supabase` (client), `isSupabaseConfigured`, `listMyProposals`, `writeProposalDraft`, `submitProposal`, `decideProposal`, `assignProposalSupervisors`, `checkEligibility`, `requestEligibilityVerification`, `reviewVerificationRequest`, `parsePaymentCsv`, `importPayments`, `listWritingGuides`, `createWritingGuide`, `searchStudents`, `listSupervisorsWithLoad`, `fetchAdminDashboardStats`, `loadAdminDashboardStats`, `getCurrentAcademicPeriod`, `setCurrentPeriod`, `getNimRegistrationInfo`, `deleteGhostAccount`, `classifyGoogleAuthMode`.
- **Boundary:** Exposes typed async functions to stores/composables/views. It owns table names, RPC names, and row normalization (`normalizeFullRow`); no UI shape leaks into raw Supabase rows.
- **Invariant:** No `service_role` key, no `auth.admin` call, and no cross-role data fetch that bypasses RLS. RPC results are validated (`data?.id`) before normalization; errors are normalized in `errors.ts`, never swallowed.

### `src/lib/` — Client-side primitives

- **Key Searchable Symbols:** `db` (Dexie), `saveLocalDraft`, `getLocalDraft`, `listDirtyDrafts`, `canViewProposal`, `wordCount`, `isStaffAreaPath`, `STAFF_LOGIN_PATH`, `enablePush`, `ensurePushAfterLogin`, `isIosInstallable`, `formatDate`, `isUuid`.
- **Boundary:** Pure or browser-only helpers. May import Supabase services; must not import Vue components or stores.
- **Invariant:** Draft persistence is idempotent (`client_id` UUID generated before first save). Offline sync never registers Background Sync — there is no service-worker `sync` handler.

### `src/stores/` — Application state

- **Key Searchable Symbols:** `useAuthStore` (session, `role`, `needsGoogleOnboarding`, `needsAcademicOnboarding`, `needsProfileOnboarding`, `dispose()`), `useThemeStore` (`light|dark|system`), `usePwaStore`, `useSyncStore`, `useNotificationStore` (read IDs capped at 500), `useStudentProposalsStore` (cache + inflight dedupe), `useStudentNavStore`, `useAdminNavStore`.
- **Boundary:** Owns global reactive state and orchestrates service calls. Components read stores; stores never render.
- **Invariant:** Server state has one owner per domain (`studentProposals` for proposal lists, `auth` for identity). Stores must not cache data a second time under a different key; notifications prune localStorage so semantics never depend on unbounded history.

### `src/composables/` — Reusable UI behavior

- **Key Searchable Symbols:** `useEligibility`, `useOfflineSync`, `usePwaInstallPrompt`, `useSlidingHighlight`, `useShellChrome`, `useStudentProposalFab`, `useMobileKeyboard`.
- **Boundary:** Consumed by views/components; may use stores and services.
- **Invariant:** Sync subscriptions are torn down on unmount; duplicate listeners must not stack across `keep-alive` tab switches.

### `src/router/` — Navigation and authorization gate

- **Key Searchable Symbols:** `router`, `beforeEach` guard, route meta (`requiresAuth`, `roles`, `public`, `staffPortal`, `tabShell`).
- **Boundary:** Only place that maps URL → role area.
- **Invariant:** Unauthenticated users go to the student login or staff login based on `isStaffAreaPath`; authenticated Admin is redirected away from Kaprodi routes; student onboarding (`/lengkapi-profil`) cannot be skipped for either Google or NIM accounts.

### `supabase/migrations/` — Schema, RLS, and domain logic

- **Key Searchable Symbols:** `profiles`, `academic_periods`, `academic_years`, `eligibility_rules`, `submission_schedules`, `supervisors`, `proposals`, `form_fields`, `research_themes`, `proposal_references`, `approval_logs`, `eligibility_verification_requests`, `payment_records`, `payment_imports`, `writing_guides`, `announcements`, `announcement_reads`, `notification_rules`, `notification_rule_runs`, `notification_rule_deliveries`, `push_subscriptions`, `identity_mismatch_log`; RPCs `check_student_eligibility`, `decide_proposal`, `assign_proposal_supervisors`, `review_eligibility_verification`, `upsert_my_push_subscription`, `import_payments`, `admin_dashboard_stats`, `supervisor_load_stats`, `search_students`, `set_current_academic_period`, `get_nim_registration_info`, `list_google_identity_issues`, `resolve_google_identity`, `get_student_onboarding_cohorts`, `complete_google_student_academic_profile`, `complete_student_academic_profile`; helpers `is_admin`, `is_kaprodi`, `is_staff`, `my_role`, `current_academic_period_id`, `is_submission_day_open`, `word_count`.
- **Boundary:** Apply migrations to the linked hosted project with `bunx supabase@3.2.0 db push --remote`. Migrations are append-only after deployment. [Deployment runbook](docs/DEPLOY.md#3-supabase-database)
- **Invariant:** Every table has RLS enabled. One permissive policy per action per role group, with OR-ed conditions (never duplicate overlapping policies). Internal `SECURITY DEFINER` functions are executable only by `authenticated`; only `check_nim_available` and `get_nim_registration_info` are anon-callable. Role escalation is service-role-only.

### `supabase/functions/` — Deno edge functions

- **Key Searchable Symbols:** `_shared/cors.ts`, `push-notify`, `notification-dispatch`, `push-diag`, `delete-ghost-user`, `verify-reference-pdf`.
- **Boundary:** Server-side only; may hold `service_role` and VAPID private keys. Clients invoke them with a user JWT.
- **Storage and dispatch:** The private `references` bucket retains signed reads for legacy PDF uploads. The public `guides` bucket serves writing guides. Scheduled dispatch validates `x-cron-secret`, while manual dispatch verifies an Admin JWT.
- **PDF egress** resolves and checks every HTTPS destination before opening a TLS connection to the validated address. The verifier reads a bounded PDF prefix and records successful checks. `proposal_internal` holds helper functions and a per-student request counter outside the exposed API schemas.
- **Invariant:** Fan-out is chunked (~40 recipients); missing VAPID config degrades gracefully to in-app notifications; no client may use these functions to read another user's data.

### `public/`, `scripts/`, `docs/`

- **Key Searchable Symbols:** `push-sw.js` (push + notificationclick handlers), `smoke-test.ts`, `verify-security-and-rules.ts`, `db-clean.ts` (`bun run superadmin`).
- **Boundary:** Served assets, server-side scripts, and reference docs. None may be imported by `src/`; `scripts/` may use the service role, `public/` runs in the browser.
- **Invariant:** `scripts/` is never imported by `src/`; `docs/` is reference-only and must not be imported.

## 4. Dependency Direction & Fitness Enforcement

- **Allowed dependency flow:** `UI (views/components)` → `application state (stores/composables)` → `data access (lib/supabase)` → `Supabase`.
- **Strict Prohibitions (Architectural Firewalls):**
  - **FW-01:** A `.vue` file must not import `@supabase/supabase-js` or `src/lib/supabase/client.ts` directly — service modules own data access (zero exceptions; `StaffLoginView.vue` refactored to `isStaffPortalEnabled()`).
  - **FW-02:** Business rules (eligibility, status transitions, role escalation, word counts, one-pipeline-per-period) **NEVER** live only in TypeScript. The database is the authority.
  - **FW-03:** `service_role` **NEVER** appears in client code, Vite env, or the bundle. It exists only in Edge Functions and `scripts/`.
  - **FW-04:** Offline writes **NEVER** bypass `db.ts` + `client_id` idempotency, and sync is event-driven only (`online` / `visibilitychange`).
  - **FW-05:** A feature **NEVER** imports another feature's views; shared behavior moves to `lib/`, `stores/`, or `composables/`.

### Mechanical Fitness Checks

| Firewall / Invariant | Enforcement Mechanism | Status |
| :--- | :--- | :--- |
| `FW-01` | Zero `.vue` imports of `@supabase/supabase-js` or `client.ts`; `grep` review + `bun run lint` | `Active` (exception closed 2026-12-13) |
| `FW-02` | SQL migrations/RLS/RPCs + `bun run test` (37 specs / 182 tests) + `bun run test:e2e` (16 tests) + `bun run test:smoke` | `Active` |
| `FW-03` | Vite only exposes `VITE_*`; service role used only in `supabase/functions/` and `scripts/` | `Active` (manual review) |
| `FW-04` | `stores/__tests__/sync.spec.ts`, `lib/__tests__/wordCount.spec.ts`, `e2e-*` scripts | `Active` |
| `FW-05` | Code review; no automated boundary rule yet | `Planned` |
| Type safety | `bun run typecheck` (`vue-tsc --noEmit`) | `Active` |
| Lint | `bun run lint` (ESLint flat config) | `Active` |

## 5. Cross-Cutting Concerns

- **Error handling:** `lib/supabase/errors.ts` maps PostgREST/RLS failures to user-safe messages; auth store maps Supabase error codes (invalid credentials, duplicate email, weak password) to Bahasa Indonesia copy. UI never renders raw SQL errors. RPC wrappers must throw when the expected row is missing.
- **Authentication & authorization:** Supabase Auth issues JWTs. Authorization is enforced twice: Vue Router `meta.roles` (UX) and PostgreSQL RLS + guards (authority). Staff accounts are created only through the service-role CLI; public signup is always `student`. Admin/Kaprodi separation is enforced in SQL (`guard_student_profile_fields`, `guard_proposal_staff_update`, `guard_role_change`).
- **State & caching:** Server state is fetched through lazy services, cached only in `studentProposals`/`notifications`; UI state lives in Pinia; persisted client state is limited to theme preference, notification read IDs (max 500), PWA install snooze, and Dexie drafts. Admin stats and supervisor load call RPCs first and fall back to client aggregation only when necessary.
- **Configuration & environment:** `import.meta.env` is read in `lib/supabase/client.ts`, `lib/staffPortal.ts`, `lib/push.ts`, and `lib/swRegister.ts`. Missing Supabase config renders a clear configuration error instead of a blank app; missing VAPID public key hides the push toggle.
- **Performance:** Route-level code splitting, explicit `manualChunks` (`vendor-core`, `vendor-forms`), lean column selects with pagination, RPC-first dashboards, GPU-only motion, and no large blur/infinite animation on auth pages (Lighthouse regression of 2026-08-12/13).
- **UI feedback:** `AppDialog` owns overlay transitions and return focus. `ConfirmModal` adds confirmation actions and optional typed verification. `AppSelect` and `AppDisclosure` use Headless UI for keyboard input. Route transitions use a stable shell key so the nested tab cache persists.
- **Offline & PWA:** Workbox precaches the app shell only (Supabase REST responses are intentionally NOT cached in the Service Worker so shared devices never leak authenticated PII across sessions); `public/push-sw.js` is imported into the generated SW and validates same-origin click navigation. `vercel.json` serves OWASP security headers (`CSP`, `HSTS`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) and disables caching on `/push-sw.js`. Updates are surfaced by `PwaPrompt`, never silently forced.

## 6. Architecture Decision Records (ADRs)

| ID | Decision | Chosen Solution | Rejected Alternatives | Rationale & Trade-off |
| :--- | :--- | :--- | :--- | :--- |
| **ADR-01** | Backend platform | Supabase BaaS (Postgres + Auth + Storage + Edge Functions) | Custom Node/Express + ORM; Firebase | One vendor covers the whole scope; RLS gives server-side authority the client cannot bypass. Vendor lock-in accepted for a thesis project. |
| **ADR-02** | Offline sync trigger | `online` / `visibilitychange` replay in `useOfflineSync` + `stores/sync.ts` | Background Sync API; hand-written SW | iOS Safari lacks Background Sync; registering it without a `sync` handler is dead code. One code path for every browser. |
| **ADR-03** | Eligibility data source | Admin-managed `profiles` flags + `eligibility_rules` (+ payment import) | SIAKAD integration; client-computed eligibility | No campus API exists; rules must be admin-tunable and enforced in SQL. Manual data entry is the accepted cost. |
| **ADR-04** | Custom Lampiran fields | `form_fields` definitions + `proposals.extra_answers` (jsonb) | Hard-coding §3 "Rencana Software" column | Campus can add questions without a migration; core columns remain stable for Kaprodi decisions and Lampiran output. |
| **ADR-05** | Scope boundary | Title submission only; Admin assigns supervisors; load **visibility**, no hard quota | Supervisor quotas, dosen login, bimbingan tracking | Keeps the thesis scope honest; load counts support fairness without inventing a supervision module. |
| **ADR-06** | Submission concurrency | One active pipeline per student **per academic period**; revision reuses the record; rejection archives it | Unlimited concurrent proposals; one pipeline per year only | Matches ganjil/genap reality; prevents duplicate active proposals while allowing a new attempt after rejection. |
| **ADR-07** | PWA install UX | Deferred banner (4s / 2s after login), snooze 3d/7d, iOS Share-sheet guide | Immediate blocking prompt; native-only install | Native prompt is Chrome/Android-only; an immediate popup on auth is hostile. Update banner outranks install. |
| **ADR-08** | Registration source | Auditable CSV payment import (`payment_imports`, `payment_records`, `import_payments` RPC) | Manual per-student toggles only | Gives an audit trail and bulk updates; auto-approves pending verification when eligibility passes. NIM is the matching key. |
| **ADR-09** | Post-approval guides | `writing_guides` table + public `guides` bucket, admin CRUD | Hard-coded PDF links | Campus documents change every semester; admin manages them without a deploy. |
| **ADR-10** | Identity invariant | 1 NIM ↔ 1 account, at most 1 Gmail per account; triggers self-heal, masked NIM lookup, ghost cleanup | Allowing multiple Gmail identities per account | Prevents identity takeover and OAuth ghosts; anon lookups never expose raw email (server-side masking). |
| **ADR-11** | Academic periods | `academic_periods` with a single `is_current` row scoping schedules and proposals | Single global academic year | Ganjil/genap scoping is required for fair assignment, stats, and submission windows. |

## 7. Extension Recipes

- **Add a proposal form question:** Create it in Admin → Formulir (`form_fields`) — no migration. Add it to `formFieldDefaults.ts` only for seeded defaults; print placement is controlled by `print_on_cover` / `print_on_attachment`.
- **Add an admin capability:** Add a tab id to `adminNav.ts`, a component in `src/features/admin/`, a query module in `src/lib/supabase/`, and URL sync in `AdminDashboard` (`?tab=`). Reuse `AppSelect`, `AppToggle`, and `AppDialog`.
- **Add a database capability:** New numbered migration in `supabase/migrations/` (schema + RLS + `grant execute` to the correct role), a service function in `src/lib/supabase/`, a focused spec, then update `PRD.md` (`REQ-*`) and this file if a boundary changes.
- **Add a push event:** Trigger `push-notify` from a server-side path (`decide_proposal`, `import_payments`) or a scheduled `notification-dispatch` rule; add the deep link in `stores/notifications.ts` for the target role.
