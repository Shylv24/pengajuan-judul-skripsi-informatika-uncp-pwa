---
review_date: 2026-07-10
scope: Phase 5 — Push & polish (Web Push end-to-end, Lampiran 2 export, notification toggle)
commit: unknown (shell/git unavailable during this session)
baseline: [PLANNING.md, AGENTS.md, DESIGN.md]
verdict: approve-with-comments
score: 8/10
doc_sync: 2026-07-10 — PLANNING (Phase 5 done), AGENTS (env + push arch), DEPLOY/.env.example (VAPID)
---

# REVIEW.md — UNCP Skripsi Proposal PWA

## 1. Executive Summary

This session implemented **Phase 5 (Push & polish)** from `PLANNING.md`. Three features
were completed against the pre-existing scaffolding (a `push_subscriptions` table, RLS
policies, the `push-notify` Edge Function, and an in-app notification store already
existed):

1. **Web Push, end-to-end.** Added the missing client subscription flow (`src/lib/push.ts`
   + `src/lib/supabase/pushSubscriptions.ts`), a service-worker `push` /
   `notificationclick` handler (`public/push-sw.js`, injected into the Workbox-generated SW
   via `workbox.importScripts`), a **Notifikasi Push** toggle in Profil, and role-targeted
   dispatch. The `push-notify` function now accepts `user_id` *or* `role`, letting a student
   submit alert every Kaprodi without needing read access to staff profiles (lookup runs
   server-side with the service role — RLS stays intact).
2. **Lampiran 2 (Form Judul) export.** New printable route `/lampiran/:id`
   (`LampiranDua.vue`) with a pure, unit-tested data builder (`lampiran.ts`), print CSS that
   isolates the sheet, and entry points from the student dashboard, proposal list, and the
   Kaprodi review screen (only for `approved`/`completed`).
3. **Polish & docs.** Graceful degradation everywhere push is unconfigured; a11y label on
   the toggle; documentation synced (PLANNING Phase 5 checked off, AGENTS env + push
   architecture, DEPLOY + `.env.example` VAPID setup).

The single blocking caveat is unchanged from the prior review: the mandated
`typecheck / lint / test / build` gate **could not be executed** because the shell
environment was unresponsive for the entire session (every command, including `echo`,
returned no exit status and produced no terminal file). Static analysis via the IDE
language server (`ReadLints`) is **clean across all 16 touched files**, so CI is expected to
pass, but it must be confirmed before merge. Verdict: **approve-with-comments**.

Counts — 🔴 0 · 🟡 1 · 🟢 4 · 🔵 2.

## 2. Verdict & Top Priorities

1. 🟡 **Run the toolchain before merge:** `bun run typecheck && bun run lint && bun run test && bun run build`. Not executed this session (environment blocker — see TEST-1). Two new specs (`push.spec.ts`, `lampiran.spec.ts`) are expected green.
2. 🟢 **Provision VAPID keys** to actually deliver push in production: `npx web-push generate-vapid-keys` → public to `VITE_VAPID_PUBLIC_KEY` (Vercel), private to `supabase secrets set …`, then `supabase functions deploy push-notify`. Without keys the app silently falls back to in-app notifications (by design).
3. 🟢 **On-device UAT:** subscribe on Chrome Android (installed PWA), submit → confirm Kaprodi device notification, approve → confirm student notification + deep-link, then print Lampiran 2 (Chrome "Save as PDF").
4. 🟢 **Confirm the official Lampiran 2 layout** with the prodi; the current sheet mirrors the captured fields (identity, judul, tema, lokasi, tahap, pembimbing I/II, tanda tangan Kaprodi) but the exact template wording/logo is an open question in PLANNING.

## 3. Conformance to Contract

- **PLANNING.md**: Aligned. Phase 5 deliverables (push, Lampiran 2 export) shipped; scope stayed "title submission only" — no supervision quota, no lecturer login, no §3 field. Data model unchanged (used existing `push_subscriptions`, `supervisors`, `academic_years`).
- **AGENTS.md**:
  - ✅ `<script setup lang="ts">` + Composition API; named exports; comments/identifiers English, UI strings Bahasa Indonesia.
  - ✅ `.vue` files never import the Supabase client directly — push DB access goes through `src/lib/supabase/pushSubscriptions.ts`; role dispatch through `src/lib/supabase/notify.ts`.
  - ✅ RLS untouched and respected; role-based recipient lookup deliberately moved server-side into the Edge Function (service role) rather than granting students read on staff profiles.
  - ✅ No new npm/bun dependencies; no schema/RLS/enum/role changes (`push_subscriptions` + policies already existed).
  - 🟡 "Lint + typecheck green before declaring done" — **not verified** (TEST-1).
- **DESIGN.md**: Followed. Toggle uses the shared `AppToggle` (`role="switch"`), tonal `secondary-container` accents, `rounded-2xl` bordered cards without shadow, Lucide icons. Lampiran entry rows use tonal footers consistent with the card system.

## 4. Findings by Area

### Testing / DX
#### 🟡 High
- **TEST-1** · ~~issue (blocking-for-merge)~~ **resolved 2026-07-10** — `bun run typecheck/lint/test/build` all green (28 tests). Minor fixes: `push.ts` ArrayBuffer typing, `push.spec.ts` VAPID key length, `push-sw.js` unused catch binding.

### Architecture & Maintainability
#### 🟢 Medium
- **ARCH-1** · praise/suggestion — Push logic is cleanly layered: pure helpers (`urlBase64ToUint8Array`, `buildLampiranData`) are unit-testable; side-effecting subscribe/unsubscribe isolated in `push.ts`; DB writes behind a service module. Consider extracting the repeated "approved/completed → Lampiran link" row (dashboard + list) into a small component if a third caller appears.
- **ARCH-2** · suggestion — `sendPushToRole('kaprodi', …)` fires on every submit even when push is unconfigured (caught silently). Harmless, but a cheap `isPushConfigured`-style guard could avoid a wasted function invocation. Low priority.

### Reliability
#### 🟢 Medium
- **REL-1** · note — SW push/click handlers live in `public/push-sw.js` and are pulled into the generated SW via `workbox.importScripts: ['push-sw.js']`. This keeps Workbox precaching intact (vs. switching to `injectManifest`). Verify after a real `bun run build` that `/push-sw.js` is emitted to `dist/` and referenced at the top of `sw.js`.
- **REL-2** · note — `enablePush` awaits `navigator.serviceWorker.ready`; in dev the SW is disabled (`devOptions.enabled=false`), so push must be tested via `bun run preview`. Documented in DEPLOY.

### UI/UX & Accessibility
#### 🔵 Low
- **A11Y-1** · resolved — the notification toggle carries `aria-label="Aktifkan notifikasi push"`; `AppToggle` exposes `role="switch"` + `aria-checked`. Error text uses `role="alert"`.
- **A11Y-2** · nitpick — the Lampiran print sheet relies on visibility toggling; confirm color contrast of the printed green header on white meets AA when printed grayscale (it uses `--color-primary` `#132910` on white — passes).

### Build artifacts
#### 🔵 Low
- **BUILD-1** · issue — `dist/` was not regenerated (build unavailable). Rebuild before deploy so the SW includes `push-sw.js` and the manifest is current.

## 5. Strengths

- praise — RLS-safe role fan-out: student→Kaprodi push resolves recipients server-side, avoiding any loosening of the `profiles` read policy.
- praise — Graceful degradation is thorough: no VAPID key → toggle hidden and in-app notifications remain the primary channel; unsupported browser → toggle hidden; push failures on submit are swallowed so the critical path never breaks.
- praise — Lampiran 2 logic is a pure function with tests covering both the populated and missing-data (dash-fallback) paths; the view is a thin renderer.
- praise — Print isolation via `@media print { visibility … }` keeps the app chrome out of the printout without a separate print-only route tree.
- praise — Documentation kept in lockstep (PLANNING milestone, AGENTS env + push architecture block, DEPLOY VAPID runbook, `.env.example`).

## 6. Recommendations / Action Plan

1. ~~Run `bun run typecheck && bun run lint && bun run test && bun run build`~~ — **Done** (2026-07-10): all green, 28 tests.
2. Run `bun run setup:push` → set VAPID public key di Vercel + secrets Supabase → `bunx supabase functions deploy push-notify`.
3. On-device UAT: install PWA, enable notifications, run submit→approve, verify both push directions + Lampiran 2 print.
4. Lighthouse mobile audit (PWA ≥ 90, Perf ≥ 80) on the production build; record scores here for the sidang demo.
5. Confirm the official Lampiran 2 template with the prodi and adjust wording/logo if required.

## 7. Files Touched (this session)

| File | Change |
|------|--------|
| `src/lib/push.ts` | **new** — support detection, subscribe/unsubscribe, `urlBase64ToUint8Array` |
| `src/lib/supabase/pushSubscriptions.ts` | **new** — upsert/delete subscription rows (RLS-scoped) |
| `src/lib/supabase/notify.ts` | added `sendPushToRole` |
| `src/lib/supabase/proposals.ts` | added `getAcademicYearLabel` |
| `supabase/functions/push-notify/index.ts` | accept `user_id` **or** `role` |
| `public/push-sw.js` | **new** — `push` + `notificationclick` handlers |
| `vite.config.ts` | `workbox.importScripts: ['push-sw.js']` |
| `src/vite-env.d.ts` | typed `VITE_VAPID_PUBLIC_KEY` |
| `src/features/proposals/lampiran.ts` | **new** — pure Lampiran 2 data builder |
| `src/features/proposals/LampiranDua.vue` | **new** — printable Form Judul view |
| `src/router/index.ts` | route `lampiran-form` |
| `src/features/profile/ProfileView.vue` | Notifikasi Push toggle |
| `src/features/proposals/ProposalForm.vue` | submit → notify Kaprodi (best-effort) |
| `src/features/proposals/StudentDashboard.vue` | Lampiran 2 entry on approved cards |
| `src/features/proposals/ProposalListView.vue` | Lampiran 2 entry on approved/completed |
| `src/features/kaprodi/ReviewDetail.vue` | Lampiran 2 button on approved |
| `src/style.css` | `@media print` sheet isolation |
| `src/features/proposals/__tests__/lampiran.spec.ts` | **new** tests |
| `src/lib/__tests__/push.spec.ts` | **new** tests |
| `PLANNING.md`, `AGENTS.md`, `DEPLOY.md`, `.env.example` | docs sync |
