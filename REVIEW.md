---
review_date: 2026-07-09
scope: redesign session (Stitch design apply + UNCP rename + Notifikasi/Profil screens + fluid intro + PWA)
commit: unknown (shell/git unavailable during this session)
baseline: [PLANNING.md, AGENTS.md, DESIGN.md, .stitch/DESIGN.md]
verdict: approve-with-comments
score: 8/10
doc_sync: 2026-07-09 — README, AGENTS, PLANNING, DESIGN updated to match codebase
---

# REVIEW.md — UNCP Skripsi Proposal PWA

## 1. Executive Summary

This session applied the Google Stitch (Material Design 3) visual system across every
screen, renamed the brand from **UCP → UNCP** project-wide, added two new shared screens
(**Notifikasi**, **Profil**) with routes and bottom-nav entries, added a branded **fluid
intro splash**, and hardened **PWA** behavior (install prompt, update flow, offline-ready
toast, runtime caching). All existing data flows (Supabase services, Dexie drafts, Pinia
stores, role guards) were preserved — only the presentation layer and a small amount of
wiring changed. The single most important gap is that the mandated `typecheck / lint /
test / build` gate could **not be executed** because the shell environment was
unresponsive for the whole session; static analysis (IDE language server) is clean and the
live Vite dev server hot-reloaded every change without an error overlay, but the CI
commands must still be run before merge. Verdict: **approve-with-comments**.

Counts — 🔴 0 · 🟡 1 · 🟢 4 · 🔵 3.

## 2. Verdict & Top Priorities

1. 🟡 Run the toolchain before merge: `bun run typecheck && bun run lint && bun run test && bun run build`. Not executed this session (environment blocker), so treat green CI as an open action item.
2. 🟢 Reconcile `DESIGN.md` with the implemented Stitch system (`.stitch/DESIGN.md`) — the code now follows the richer M3 palette, so the older minimalist `DESIGN.md` is stale.
3. 🟢 Manual QA of the two new screens (Notifikasi mark-read + deep-link, Profil change-password happy/error paths) against a live Supabase session.
4. 🟢 Rebuild to refresh `dist/` (still contains the old "UCP" manifest/title from a previous build).

## 3. Conformance to Contract

- **PLANNING.md**: Aligned. Scope stayed within "title submission only." No forbidden features added (no supervision quota, lecturer login, bimbingan progress, or §3 "Rencana Software" field). New Notifikasi/Profil screens support existing status-tracking + account flows, not new domain scope.
- **AGENTS.md**:
  - ✅ Resolved during this session — `.vue` files no longer import the Supabase client directly. `ProfileView.vue` now calls `auth.changePassword()` (store) and `ReviewDetail.vue` now calls `sendPushNotification()` (`src/lib/supabase/notify.ts`). Previously both imported `@/lib/supabase/client` directly (an AGENTS.md "Boundaries" violation).
  - ✅ `<script setup lang="ts">` + Composition API on all new SFCs; named exports only; comments/identifiers in English; UI strings in Bahasa Indonesia.
  - ✅ No new dependencies, no schema/RLS/enum/role changes (all "Ask first" items untouched).
  - 🟡 "Lint + typecheck green before declaring done" — **not verified** (see finding TEST-1).
- **DESIGN.md / .stitch/DESIGN.md**: Implementation follows `.stitch/DESIGN.md` (M3 tokens in `src/style.css`: forest-green primary, tonal containers, `radius`/`text-*`/`animate-*` scales) consistently across components and screens. Drift: root `DESIGN.md` still describes the earlier minimalist spec and is now the odd one out (finding DOC-1).

## 4. Findings by Area

### Testing / DX
#### 🟡 High
- **TEST-1** · issue (blocking-for-merge) — repository-wide: `bun run typecheck/lint/test/build` were not run (shell returned no exit status all session). Why: AGENTS.md requires green lint+typecheck before "done"; unverified builds regress silently. Fix: run the four commands locally; static checks (ReadLints) are clean, so this is expected to pass but must be confirmed.

### Architecture & Maintainability
#### 🟢 Medium
- **ARCH-1** · suggestion — `src/features/admin/AdminStudents.vue` and `AdminSupervisors.vue` repeat the same Tailwind input-class string literal. Why: minor duplication, easy drift. Fix: promote a shared `AppInput`/`AppField` or a class constant (deferred; low value now).
- **ARCH-2** · suggestion — `KaprodiDashboard` loads the full student-profile set to resolve names client-side. Why: acceptable at expected cohort size but grows linearly. Fix: consider a joined view/RPC if the queue grows large. (Pre-existing; not introduced this session.)

### Documentation
#### 🟢 Medium
- **DOC-1** · issue — `DESIGN.md` vs `.stitch/DESIGN.md`: the root design doc no longer matches the shipped UI. Why: contract drift confuses future agents. Fix: regenerate `DESIGN.md` from the implemented tokens (see `taste-design`/`stitch-extract-design-md` skills) or fold it into `.stitch/DESIGN.md`.
- **DOC-2** · nitpick — `.stitch/metadata.json` `stitchTitle`s were renamed to "UNCP …" locally while the live Stitch layers are still "UCP …". Why: title-based re-sync could mismatch. Impact low because each screen also carries a durable `screenId`. Fix: rely on `screenId` for matching, or rename the Stitch layers to match.

### UI/UX & Accessibility
#### 🟢 Medium
- **A11Y-1** · praise/suggestion — toggles expose `role="switch"` + `aria-checked`, bottom nav has `aria-label`, splash has `role="status"`, and `prefers-reduced-motion` disables splash animation. Remaining gap: verify focus-visible contrast of tonal buttons against `surface` meets WCAG AA. Fix: quick contrast audit on `AppButton` tonal/ghost variants.

### Reliability
#### 🔵 Low
- **REL-1** · nitpick — `main.ts` splash safety-net is 6000ms; if first paint + auth is slow on 3G the user sees the splash up to 6s. Why: acceptable fallback, just confirm it feels right on a throttled device.
- **REL-2** · nitpick — notification read-state persists in `localStorage` keyed by generated ids (`prop-<id>-<status>`); status changes create a new id (intended: re-notify). Confirm this matches desired UX (a re-submitted proposal re-appears as unread).

### Build artifacts
#### 🔵 Low
- **BUILD-1** · issue — `dist/` still holds the previous "UCP Palopo" manifest/title. Why: stale build could be deployed. Fix: `bun run build` (regenerates with UNCP); ideally keep `dist/` out of version control.

## 5. Strengths

- praise — Clean separation held: every screen was restyled without touching Supabase query modules, Dexie sync, or router guards.
- praise — Boundary self-corrected: Supabase client access was refactored out of `.vue` files into the auth store + a new `notify.ts` service, matching AGENTS.md.
- praise — PWA is genuinely complete: `registerType: 'prompt'`, hourly SW update check, install prompt (with iOS-standalone detection), offline-ready toast, and Workbox runtime caching for Supabase + Google Fonts.
- praise — Cohesive design system in `src/style.css` (`@theme` tokens) drives consistent M3 styling; shared `AppButton`, `AppShell`, `StatusChip`, `AppToggle`, `BottomNav` keep screens uniform.
- praise — Fluid intro is painted in `index.html` before Vue/Tailwind load (no flash), then dismissed after `router.isReady()` with a minimum-beat and reduced-motion handling.

## 6. Recommendations / Action Plan

1. ~~Run `bun run typecheck && bun run lint && bun run test && bun run build`~~ — **Done** (2026-07-09): toolchain green.
2. Manual QA on a device/emulator: install prompt (use `bun run preview`), offline reload, notification deep-links, change-password error path (A11Y-1, REL-1/2).
3. ~~Regenerate/reconcile `DESIGN.md`~~ — **Done** (2026-07-09): DESIGN.md reflects shipped M3 tokens, sliding nav, PWA prompt.
4. Rebuild to refresh `dist/`; consider gitignoring it (BUILD-1).
5. Optional cleanup: shared input component for admin forms (ARCH-1).

## 7. Addendum — 2026-07-09 (post-review polish)

Perubahan setelah review awal yang kini tercermin di dokumentasi:

| Area | Perubahan |
|------|-----------|
| **Nav mahasiswa** | Sliding highlight (`NavSlidingHighlight` + `useSlidingHighlight`) di bottom nav & sidebar; config `studentNav.ts` |
| **Admin mobile** | Tab grid 3×2 tanpa bottom nav ganda; URL sync `?tab=` |
| **PWA install** | `usePwaInstallPrompt` — delay 4s/2s, snooze 3d/7d, panduan iOS; ADR-007 |
| **Dokumentasi** | README (rute, auth, PWA), AGENTS (arsitektur), PLANNING (fase + changelog), DESIGN (PWA + z-index) |
| **Tests** | `pwaInstall.spec.ts` ditambahkan; total unit test 18+ |

**Status fase (PLANNING.md):** Phase 0–4 selesai; Phase 5 (push penuh, Lampiran 2 export, Lighthouse UAT) masih terbuka.
