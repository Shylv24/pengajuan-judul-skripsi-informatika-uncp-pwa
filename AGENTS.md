# AGENTS.md — UNCP Skripsi Proposal PWA

> **Stack:** Bun 1.x · Vite 6 · Vue 3.5 (`<script setup>`) · TypeScript 5.6 · Tailwind CSS v4 · Supabase (PostgreSQL + RLS) · Vitest 2 · Vercel (`pengajuskripsiuncp.vercel.app`)
> **Human Docs:** [`README.md`](README.md) · **Deploy:** [`docs/DEPLOY.md`](docs/DEPLOY.md)

## 🧭 Context Routing (Read On Demand)

| Need / Trigger | Read |
| :--- | :--- |
| Starting or resuming any session | [`TASKS.md`](TASKS.md) — `Session State & Handoff` first |
| Creating/moving modules, crossing layers, dependency questions | [`ARCHITECTURE.md`](ARCHITECTURE.md) — codemap, boundaries, firewalls, ADRs |
| Checking behavior, `REQ-*`, schemas, edge cases, non-goals | [`PRD.md`](PRD.md) |
| Building or editing UI, tokens, states, print views | [`DESIGN.md`](DESIGN.md) |
| Deploying, Vercel/Supabase operations | [`docs/DEPLOY.md`](docs/DEPLOY.md) |
| Audit evidence and remediation history | [`docs/REVIEW.md`](docs/REVIEW.md) |

## ⚡ Setup & Verification Commands

- **Package manager lock:** use **Bun only**. Never `npm`, `yarn`, or `pnpm` (lockfile/scripts assume Bun).
- **Install:** `bun install` · **Dev:** `bun run dev` (:5173) · **Build:** `bun run build` (includes typecheck) · **Preview:** `bun run preview` (PWA install testing).
- **Lint (Inner Loop):** `bun run lint` · single file: `bunx eslint <file>`
- **Typecheck (Inner Loop):** `bun run typecheck` (`vue-tsc --noEmit`)
- **Single-file test (preferred):** `bunx vitest run <path/to/file.spec.ts>`
- **Full suite (Outer Loop):** `bun run test` · **E2E (`e2e-inc/e2e` + `@e2e-dev/web`):** `bun run test:e2e` (needs `dist/` from `bun run build`) · **Smoke (needs `.env.local`):** `bun run test:smoke`
- **Design contract:** `bunx @google/design.md lint DESIGN.md` (optional, network-dependent)
- **DB/CLI:** `bun run test:db` · `bun run db:clean` · `bun run superadmin` (Superadmin Control Center)
- **Windows:** if `bun` is not recognized after install, restart the terminal/IDE. If `bun run test` fails with `EUNKNOWN, uv_spawn` or an `EPERM` temp-dir error (tinypool workers), run `bunx vitest run --no-file-parallelism` (verified: 37 files / 182 tests). If `bun run build` (Workbox) or `bun run test:e2e` (Playwright) fails with `EPERM` on the system temp dir, point `TEMP`/`TMP` at a writable folder such as `node_modules\.cache\workbox-tmp` (build emits `dist/sw.js`, 73 precache entries; E2E suite passes 4 files / 16 tests).

## 🏆 Golden Files (mirror these patterns)

- **UI component:** `src/components/AppButton.vue` — variants, token usage, focus/disabled/loading states.
- **Domain service:** `src/lib/supabase/proposals.ts` — typed queries, RPC calls, `normalizeFullRow`, `data?.id` validation.
- **Store:** `src/stores/studentProposals.ts` — cache + inflight dedupe, no duplicate server-state owner.
- **Composable:** `src/composables/useEligibility.ts` — rules-aware checklist derived from server data.
- **Test:** `src/lib/supabase/__tests__/payments.spec.ts` — focused unit test with realistic payloads.

## 🛡️ Version Locks & Non-Obvious Conventions

### Version Locks (anti-hallucination)

- **Tailwind CSS v4 (CSS-first):** tokens live in `src/style.css` under `@theme`; dark theme overrides `--color-*` inside `html.dark`. There is **no** `tailwind.config.js` — never create one or use v3 directives/plugins config.
- **Vue 3 + Composition API only:** `<script setup lang="ts">`; named exports except SFCs. No Options API.
- **Supabase JS v2:** import only through `src/lib/supabase/*`. Never import `@supabase/supabase-js` or `client.ts` from a `.vue` file.
- **Vite 6 + `vite-plugin-pwa` (Workbox):** never hand-write the service worker; push handlers belong in `public/push-sw.js` (imported via `workbox.importScripts`).
- **Dexie 4** for offline drafts; no raw IndexedDB, no localStorage drafts.
- **Zod 3 + VeeValidate 4** for form validation; **Pinia 2** for state; **Vue Router 4**.
- **Vitest 2 + `@vue/test-utils`** (`*.spec.ts`) for unit/component tests; **`e2e` + `@e2e-dev/web`** (`e2e/**/*.e2e.ts`) for browser E2E tests.

### Non-Obvious Conventions

- **Language:** UI copy and user-facing errors = Bahasa Indonesia; code, comments, commits = English.
- **RLS convention:** one permissive policy **per action** per role group with OR-ed conditions — do not add overlapping policies. Internal `SECURITY DEFINER` functions are granted to `authenticated` only (revoke anon/PUBLIC); only `check_nim_available` and `get_nim_registration_info` are anon-callable. `service_role` is never used client-side.
- **Status transitions** only via RPC/guarded updates (`decide_proposal`, `assign_proposal_supervisors`); never ad-hoc status writes from the client.
- **Role split is law:** Kaprodi approves/revises/rejects **titles only** (no `submission_stage`, no supervisor choice). Admin owns assignment. Admin must never be routed into Kaprodi screens.
- **Eligibility** is data (`eligibility_rules` + `is_active`), never hard-coded thresholds; word minimums come from `form_fields`.
- **Print surfaces** (`LampiranSatu`/`LampiranDua`) stay white in dark mode; Times New Roman; letters must not orphan signature blocks.
- **Drag-and-drop uploads** use `<div role="button" tabindex="0">`, never `<label>`; children are `pointer-events-none`.
- **Auth pages** use static decoration only (no large blur, no infinite animation) — Lighthouse is a hard constraint.

## 🧪 Testing & Mocking Mandate

- Unit/component tests live in `src/**/__tests__/` (or colocated) and are named `*.spec.ts`; browser E2E tests live in `e2e/*.e2e.ts` (`bun run test:e2e`); live-DB operational/smoke scripts live in `scripts/`.
- **Do not mock Supabase** in integration-critical tests without a documented reason; test pure logic (word count, eligibility derivation, payment parsing, access checks) directly.
- Mock only external boundaries (network, browser APIs such as Push/Notification/`beforeinstallprompt`) and keep the mock surface small.
- Every bug fix or `REQ-*` behavior change needs a focused test verified with the single-file command before the task is marked complete.

## 📝 Git Conventions

- **Conventional Commits:** `feat:`, `fix:`, `chore:`, `docs:`; imperative subject ≤ 72 chars.
- **Branch prefixes:** `feat/`, `fix/`, `chore/`; keep `main` deployable.
- **Pull first** (`git pull origin main`) before work and push before switching devices; never commit `.env.local`.

## 🔄 Agent Execution Protocol

1. **Orient:** read `TASKS.md` Handoff, then only the routed sections of `ARCHITECTURE.md`, `PRD.md`, and `DESIGN.md` that the task needs.
2. **Scope gate:** claim one atomic task. If it is `[HITL]`, touches schemas/RLS, or spans more than 3 modules, present a 3–5 bullet plan before editing.
3. **Inner Loop verify:** match the Golden Files, then run file-scoped lint + typecheck + single-file test; fix every error you introduce.
4. **Handoff:** update `TASKS.md` (task status, recently modified files, next step) before finishing; recommend a fresh session at 50–60% context.
5. **Harness promotion ("every repeat is a harness bug"):** first occurrence goes in `TASKS.md` §4; a second occurrence becomes a test, lint rule, or script — not more prose.

## 🚦 Boundaries

### ✅ Always (autonomous)

- Read `TASKS.md` at session start and update the Handoff block before finishing.
- Run lint + typecheck before declaring work done; run the focused test for changed behavior.
- Update `PRD.md` (`REQ-*` status) and `ARCHITECTURE.md` when behavior, contracts, or module boundaries change materially.
- Enforce RLS on every new table and keep policies in `supabase/migrations/`.
- Update `.env.example` whenever an environment variable is added or changed (never commit `.env.local`).
- Keep `DESIGN.md` tokens in sync with `src/style.css` when tokens change.

### ⚠️ Ask First (pause and confirm)

- Adding/upgrading/removing dependencies.
- Changing the database schema, migrations, RLS policies, auth flows, or role model.
- Changing the proposal status enum, eligibility rule semantics, or public RPC contracts.
- Adding new user roles, lecturer login, supervision quotas, or bimbingan features.
- Deleting committed tests or suppressing checks (`@ts-ignore`, `eslint-disable`, `--no-verify`).

### ⛔ Never (strictly forbidden)

- Commit `.env`, `.env.local`, API keys, VAPID private keys, or `service_role` anywhere in the client.
- Bypass RLS with unchecked anon policies; use `service_role` in client code or `VITE_*` env.
- Edit `dist/`, `dev-dist/`, `node_modules/`, or an already-applied migration (append a new one).
- Reintroduce Background Sync registration (there is no SW `sync` handler) or hand-write the service worker.
- Put `overflow-x-hidden` on an ancestor of the sticky header (breaks `position: sticky`); use `overflow-x: clip`.
- Use dark `text-on-primary`/`text-on-secondary` on `bg-*-container` in dark mode; use `text-on-*-container` or the mode-aware pattern.
- Route Admin notification deep links or navigation into Kaprodi screens; restore Kaprodi `submission_stage`/supervisor UI.
- Hard-code Lampiran §3 "Rencana Software" (use `form_fields`/`extra_answers`), arbitrary hex colors, or `z-[9999]`.
- Use `<label>` as a drop zone, emoji in status/errors, or commit secrets in docs.

## 🚨 Critical Runtime Footguns

- ❌ `overflow-x: hidden` on `html`/`body`/root → ✅ `overflow-x: clip`; **Why:** hidden creates a scroll container that kills the sticky header.
- ❌ `bg-primary-container text-on-primary` in dark → ✅ `text-on-primary-container` (or `text-on-primary dark:text-on-primary-container`); **Why:** ≈1.6–1.9:1 contrast.
- ❌ `registerBackgroundSync('sync-proposals')` → ✅ replay on `online` / `visibilitychange`; **Why:** no SW `sync` handler and iOS lacks the API.
- ❌ `<label>` drop zone → ✅ `<div role="button">` + programmatic input click; **Why:** label forwards `drop` events and creates empty files.
- ❌ Hard-coded 300/200 word minimums → ✅ read `form_fields.min_words`; **Why:** admin can change requirements without a deploy.
- ❌ Normalizing an RPC result without checking `data?.id` → ✅ throw on null; **Why:** empty proposals caused silent wrong UI states.

## 🔒 Protected / Fragile Files

| File / Directory | Precaution |
| :--- | :--- |
| `supabase/migrations/` | Append-only once applied; schema/RLS changes need a new numbered file. |
| `src/style.css` | Both light and dark token blocks; every change must stay WCAG-checked in both themes. |
| `public/push-sw.js` | Imported into the generated SW; handlers must remain self-contained. |
| `vite.config.ts` | Owns `manualChunks` and PWA config; `maximumFileSizeToCacheInBytes` is 5 MB so the UNCP logo precaches offline — lowering it breaks the offline shell. |
| `src/router/index.ts` | Role/onboarding guards; a wrong guard leaks dashboards across roles. |
| `src/lib/supabase/client.ts` | Single Supabase entry point; never duplicate clients or read env elsewhere. |
| `.env.example` / `.env.local` | Example stays committed with placeholders; local values never committed. |
| `docs/REVIEW.md` | Audit evidence; do not rewrite history — append new findings. |

## 🌱 Environment Keys

```text
VITE_SUPABASE_URL=            # required
VITE_SUPABASE_ANON_KEY=       # required
VITE_STAFF_LOGIN_PATH=        # optional, default "portal-staf"
VITE_VAPID_PUBLIC_KEY=        # optional; empty hides the push toggle
SUPABASE_SERVICE_ROLE_KEY=    # scripts/CLI only, never VITE_*
```
