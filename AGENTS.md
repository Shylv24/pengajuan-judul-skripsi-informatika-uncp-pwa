# AGENTS.md — Skripsi Proposal PWA (UNCP Palopo)

> Bun + Vite + Vue 3 + TypeScript + Tailwind + Supabase PWA for thesis title proposals.
> Human docs: README.md — setup and deployment for humans.
> Always read PLANNING.md at the start of a new conversation.
> For all UI work, follow DESIGN.md.
> Before merging, run a review per PROMPT_REVIEW.md and resolve all Critical/High findings.

## Setup & Commands

```bash
bun install                  # install dependencies
bun run dev                  # Vite dev server (default :5173)
bun run build                # production build
bun run preview              # preview production build
bun run test                 # Vitest unit tests
bun run test -- -t "name"    # single test by name
bun run lint                 # ESLint
bun run typecheck            # vue-tsc --noEmit
```

**Environment** (`.env.local`, never commit):

```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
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
│   ├── auth/          # login, session, role guards
│   ├── proposals/     # form, draft, submit, status
│   ├── kaprodi/       # review queue, approve, assign advisors
│   └── admin/         # schedules, eligibility, student flags
├── lib/supabase/      # typed client + query helpers (only entry to Supabase)
├── stores/            # Pinia stores (auth, draft, sync)
├── composables/       # shared logic (useEligibility, useOfflineSync)
└── router/            # Vue Router + role meta guards

supabase/
├── migrations/        # SQL schema + RLS policies
└── functions/         # Edge Functions (push-notify)
```

Data flow: View → Pinia/composable → `lib/supabase` service → Supabase (RLS enforced). Offline drafts → Dexie → sync queue → replay on `online`.

## Code Style

- `<script setup lang="ts">` for all Vue SFCs; Composition API only
- Named exports; no default exports except Vue SFC components
- Comments and identifiers in **English**; UI strings in **Bahasa Indonesia**
- Supabase client never imported directly in `.vue` files — use `src/lib/supabase/` modules
- Proposal status changes only via allowed transitions (see PLANNING.md invariants)

## Testing

- Vitest + `@vue/test-utils` for units/composables
- Test eligibility logic, word-count validation, and sync queue replay
- Do not mock Supabase in integration-critical tests without a documented reason
- File naming: `*.spec.ts` colocated or under `src/**/__tests__/`

## Git

- Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`
- Branch naming: `feat/`, `fix/`, `chore/` prefixes
- Lint + typecheck green before declaring done

## Boundaries

### Always (do without asking)

- Read PLANNING.md at conversation start
- Run lint + typecheck before declaring done
- Update AGENTS.md when commands or folder structure changes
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
- Implement §3 "Rencana Software" field until PLANNING.md scope changes
- Rely on Background Sync as the only offline replay mechanism (iOS fallback required)
- Add supervision quota, lecturer login, or bimbingan progress features (title submission only)
