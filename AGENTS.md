# AGENTS.md — Skripsi Proposal PWA (UNCP Palopo)

> Bun + Vite + Vue 3 + TypeScript + Tailwind + Supabase PWA for thesis title proposals.
> Human docs: README.md — setup and deployment for humans.
> Deploy: DEPLOY.md — Vercel (`pengajuskripsiuncp.vercel.app`).
> Always read PLANNING.md at the start of a new conversation.
> For all UI work, follow DESIGN.md.
> Before merging, run lint + typecheck + test; resolve Critical/High findings from REVIEW.md when present.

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
```

**Environment** (`.env.local`, never commit):

```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
# Optional: custom staff login path segment (default portal-staf → /portal-staf)
VITE_STAFF_LOGIN_PATH=portal-staf
# Optional: Web Push VAPID public key (empty → push toggle hidden, in-app fallback)
VITE_VAPID_PUBLIC_KEY=
```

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
supabase db push             # apply migrations
supabase functions serve     # local Edge Functions
```

## Architecture

```
src/
├── features/
│   ├── auth/          # login, register, Google OAuth, session, role guards
│   ├── proposals/     # form, draft, submit, status, studentNav config
│   ├── kaprodi/       # review queue, approve, assign advisors
│   ├── admin/         # schedules, eligibility, students, supervisors, stats, form fields
│   ├── notifications/ # in-app notification center
│   └── profile/       # account settings, install app entry
├── components/        # AppShell, BottomNav, StudentSidebar, PwaPrompt, …
├── composables/       # useEligibility, useOfflineSync, usePwaInstallPrompt, useSlidingHighlight
├── stores/            # auth, pwa, sync, notifications, studentNav
├── lib/
│   ├── supabase/      # typed client + query helpers (only entry to Supabase)
│   ├── db.ts          # Dexie offline drafts
│   └── pwaInstall.ts  # install prompt snooze & platform detection
└── router/            # Vue Router + role meta guards

supabase/
├── migrations/        # SQL schema + RLS policies
└── functions/         # Edge Functions (push-notify, notification-dispatch)
```

**Data flow:** View → Pinia/composable → `lib/supabase` service → Supabase (RLS enforced). Offline drafts → Dexie → sync queue → replay on `online`.

**PWA flow:** `vite-plugin-pwa` registers SW → `PwaPrompt.vue` handles update/offline/install UI → `usePwaInstallPrompt` schedules install banner → `stores/pwa.ts` holds `beforeinstallprompt` deferred event.

**Nav pattern:** Active tabs use `NavSlidingHighlight` + `data-nav-key` + `useSlidingHighlight`. Student nav config in `features/proposals/studentNav.ts`; admin tabs in `features/admin/adminNav.ts` (includes Formulir). Dynamic Lampiran fields: `form_fields` + `proposals.extra_answers`. Print routes: `/lampiran-1/:id`, `/lampiran/:id`.

## Code Style

- `<script setup lang="ts">` for all Vue SFCs; Composition API only
- Named exports; no default exports except Vue SFC components
- Comments and identifiers in **English**; UI strings in **Bahasa Indonesia**
- Supabase client never imported directly in `.vue` files — use `src/lib/supabase/` modules
- Proposal status changes only via allowed transitions (see PLANNING.md invariants)

## Testing

- Vitest + `@vue/test-utils` for units/composables
- Test eligibility logic, word-count validation, sync queue replay, PWA install helpers
- Do not mock Supabase in integration-critical tests without a documented reason
- File naming: `*.spec.ts` colocated or under `src/**/__tests__/`
- E2E/manual scripts live in `scripts/` (not Vitest)

## Git

- Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`
- Branch naming: `feat/`, `fix/`, `chore/` prefixes
- Lint + typecheck + test green before declaring done

## Boundaries

### Always (do without asking)

- Read PLANNING.md at conversation start
- Run lint + typecheck before declaring done
- Update AGENTS.md when commands or folder structure changes
- Update README.md / DESIGN.md when user-facing behavior or UI patterns change materially
- Enforce RLS on every new Supabase table

### Ask first

- Adding npm/bun dependencies
- Changing database schema or RLS policies
- Changing proposal status enum or eligibility rules
- Adding new user roles

### Never

- Commit `.env`, `.env.local`, or any API keys
- Use Supabase `service_role` key in client code
- Bypass RLS with unchecked anon policies on proposals
- Edit `dist/` or build output
- Implement §3 "Rencana Software" as the only path without `form_fields` — use Admin Formulir / `extra_answers` instead
- Rely on Background Sync as the only offline replay mechanism (iOS fallback required)
- Add supervision quota, lecturer login, or bimbingan progress features (title submission only)
