# ✅ PROMPT: TASKS.md Generator — Atomic Execution, Parallel Worktrees & Session Memory (Late-2026 Edition)

> Use this prompt to create or update `TASKS.md` for **any project** — turning [`PRD.md`](PROMPT_PRD_MD.md), [`ARCHITECTURE.md`](PROMPT_ARCHITECTURE_MD.md), and [`DESIGN.md`](PROMPT_DESIGN_MD.md) into an atomic, verifiable execution plan with **Cross-Session Handoff**, **Parallel Agent Safety (`git worktree`)**, and **Two-Layer Verification Gates**.
> Copy-paste the entire **Prompt Section** below into your AI coding agent.
> **Storage Note:** Keep this prompt template inside `docs/prompts/PROMPT_TASKS_MD.md` — never save this meta-prompt as root `TASKS.md`.
> **Ecosystem Role:** In the **Five-File + Skills + Harness System**, `TASKS.md` is the **Working Memory & Execution Engine**. It prevents context rot across long builds, coordinates autonomous (`[AFK]`), human-gated (`[HITL]`), and parallel (`[PARALLEL-SAFE]`) tasks, triggers on-demand [`.agents/skills/*/SKILL.md`](PROMPT_SKILL_MD.md) playbooks, and promotes repeated pitfalls into deterministic harness checks.

---

## ⚠️ Language Policy (READ FIRST — Two Tracks)

| Track | Language | Applies to |
| :--- | :--- | :--- |
| **The artifact** — contents of `TASKS.md` | **English (always)** | All headings, session handoff notes, task descriptions, file paths, verification commands, and anti-regression logs *inside* `TASKS.md`. |
| **The conversation** — task prioritization, progress updates, blocker/compaction notices | **Bahasa Indonesia (always)** | Everything the AI *says to the user* in chat: asking `[HITL]` approval, reporting verification results, or recommending a context reset (`/clear`). |

---

## What is `TASKS.md` & Why It Matters (Late-2026 Research Grounding)

Built on late-2026 **Lean Agentic & Harness Workflows** (`snarktank/ai-dev-tasks`, `gatekit`, parallel worktree orchestration, and two-layer verification):

1. **Explicit Compaction & Handoff Protocol:** Agent quality degrades once session context passes **50–60% capacity** (*context rot*). Putting **`## 1. 🔄 Session State & Handoff`** at the very top of `TASKS.md` with a ready-to-paste *Resume Prompt* lets you run `/clear` or spawn a clean session every 1–2 tasks with zero lost state.
2. **Parallel-Safe Execution (`git worktree`):** Single-threaded sequential loops are no longer the only option. Tagging tasks whose `Files:` sets are strictly disjoint as `[PARALLEL-SAFE]` allows multiple agent sessions to run concurrently in isolated `git worktree` checkouts without merge collisions.
3. **Two-Layer Verification (Inner Loop vs Outer Loop):**
   - **Inner Loop (Per-Task):** Fast, low-noise, file-scoped verification (`lint <file>` + `typecheck` + single-file test) to mark a sub-task `[x]`.
   - **Outer Loop (Per-Phase Exit Gate):** Comprehensive gate before closing a phase—full test suite, architecture fitness checks, `@google/design.md lint` (for UI phases), `PRD.md` `REQ-*` status sync, and a **Second-Opinion Diff Review** (reviewing the diff in a fresh clean session or second model before merge).
4. **Harness Promotion Loop ("Every Repeat Is a Harness Bug"):** Section 4 (`Lessons Learned`) isn't a graveyard of prose notes—if a pitfall recurs twice, it gets promoted to a linter rule, hook, fitness test, or `.agents/skills/` script and marked `Promoted to Harness`.

---

## Status Markers & Execution Tags

| Marker / Tag | Meaning | Agent Behavior |
| :--- | :--- | :--- |
| `- [ ]` | **Pending** | Ready to claim once prior dependencies are `[x]`. |
| `- [~]` | **In Progress** | Active in current session (max ONE `[~]` per agent session / worktree). |
| `- [x]` | **Completed & Verified** | Code written and Inner Loop `Verify:` command passed with `0` errors. |
| `- [!]` | **Blocked** | Paused awaiting human decision or external dependency (logged in Section 1). |
| `- [-]` | **Deferred / Dropped** | Intentionally moved to Section 5 Backlog. |
| `[AFK]` | **Autonomous Gate** | Agent implements, verifies, and marks `[x]` autonomously. |
| `[HITL]` | **Human-In-The-Loop Gate** | Agent MUST propose plan/schema/UI diff and wait for user approval before finalizing. |
| `[PARALLEL-SAFE]` | **Disjoint-File Parallel Gate** | Safe to run simultaneously alongside other `[PARALLEL-SAFE]` tasks in the same phase using separate `git worktree` directories (disjoint `Files:` required). |

---

## 📋 PROMPT (Copy-Paste into AI Agent)

````markdown
Create or update the `TASKS.md` file for this project following late-2026 Lean Agentic
Workflow, Parallel Worktree, and Harness Verification standards. `TASKS.md` serves as the
Working Memory and Execution Engine in our Five-File + Skills + Harness System —
decomposing `PRD.md`, `ARCHITECTURE.md`, and `DESIGN.md` into atomic, verifiable slices
with live cross-session handoff.

## LANGUAGE POLICY (NON-NEGOTIABLE — TWO TRACKS)

1. THE FILE BODY of `TASKS.md` MUST be written 100% in ENGLISH.
2. ALL CONVERSATION WITH THE USER (plan review, progress reports, `[HITL]` approvals,
   compaction recommendations) MUST be in BAHASA INDONESIA.

## STEP 1: CONTEXT INGESTION & PRE-FLIGHT CHECK

Before generating or updating `TASKS.md`:
1. Read `AGENTS.md` (for Inner/Outer verification commands, boundaries, and Skill Index).
2. Read `ARCHITECTURE.md` (for module paths, searchable symbols, and boundary invariants).
3. Read `PRD.md` (verify the Section 8 `Analyze` Gate; read all `REQ-*` IDs, schemas, and
   Section 6 Edge Cases).
4. Read `DESIGN.md` (if UI tasks exist, capture required token and 8-state component checks).
5. If code already exists in the repo, audit implementation status against `PRD.md` so
   verified work is marked `[x]` and only remaining/broken items are scheduled as `[ ]`.

## STEP 2: CORE PRINCIPLES (Atomic Decomposition & Two-Layer Verification)

- **Live Handoff Dashboard First**: Section 1 MUST be `Session State & Handoff`, including
  an explicit compaction trigger (refresh handoff & recommend `/clear` every 1–2 tasks or
  at 50–60% context usage).
- **Atomic Granularity (1–3 Files Max per Sub-Task)**: Never write mega-tasks. Slice work
  vertically (`Schema/Types` -> `Domain Service + Unit Test` -> `UI Component + States`).
- **Mandatory Traceability Metadata**: Every sub-task MUST include:
  - `Refs:` (`REQ-*` / Section 6 Edge Cases from `PRD.md`, module from `ARCHITECTURE.md`,
    `DESIGN.md` section, and optional `.agents/skills/<name>` if applicable)
  - `Files:` (Exact target file paths to create or edit)
  - `Verify:` (Exact fast Inner Loop command from `AGENTS.md` + observable assertion)
- **Execution Gates**: Tag every sub-task with `[AFK]` or `[HITL]`, and optionally add
  `[PARALLEL-SAFE]` ONLY when its `Files:` list is strictly disjoint from sibling tasks in
  the same phase (requiring isolated `git worktree` checkouts).
- **Phase-Exit Outer Loop Gates**: Every Phase MUST end with a `Phase Exit Gate` covering
  full test suite, architecture fitness checks, `design.md lint` (for UI phases), `PRD.md`
  `REQ-*` status sync, and a **Second-Opinion Diff Review**.
- **Harness Promotion Memory**: Section 4 tracks pitfalls AND whether a repeated pitfall
  has been promoted into a deterministic check (hook, lint rule, fitness test, or skill).

## STEP 3: OUTPUT STRUCTURE

Follow this exact 5-section structure:

---

### Header
```markdown
# TASKS.md — [Project Name] Execution & Session Memory

> **Active Milestone:** [e.g., v1.0 MVP] · **Last Updated:** `[YYYY-MM-DD]`
> **Contract Links:** [`AGENTS.md`](AGENTS.md) · [`ARCHITECTURE.md`](ARCHITECTURE.md) · [`PRD.md`](PRD.md) · [`DESIGN.md`](DESIGN.md)
```

### SECTION 1: 🔄 Session State & Handoff (READ & UPDATE EVERY SESSION) ⭐
```markdown
## 1. 🔄 Session State & Handoff

- **Current Active Task:** `[e.g., Task 2.1 — Implement Invoice Calculation Service]`
- **Session Status:** `[Ready to Start | In Progress | Blocked — Waiting on User]`
- **Active Worktree / Branch:** `[e.g., main / feat/invoice-engine]`
- **Last Completed Task:** `[e.g., Task 1.2 — Zod schemas & migration verified]`
- **Recently Modified Files:**
  - `path/to/fileA.ts` — [1-line summary of change]
- **Active Blockers / Pending Human Decisions:**
  - `[None — or specific question needing user approval]`
- **Compaction Rule:** After completing 1–2 tasks (or at 50–60% context), commit a clean checkpoint, update this block, and advise the user to start a fresh session (`/clear`) with the Resume Prompt below.
- **Next Immediate Step (Resume Prompt):**
  > *"Read `AGENTS.md` and `TASKS.md`. Execute **Task [X.Y]** (`[Task Title]`), run its Inner Loop `Verify` command, update `TASKS.md`, and sync `REQ-*` status in `PRD.md` if completed."*
```

### SECTION 2: 📊 Milestone Progress Summary
```markdown
## 2. 📊 Milestone Overview

| Phase | Focus Area | `PRD.md` Coverage | Status | Progress |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 1** | Foundation, Config & Core Schemas | `REQ-01` | `[In Progress]` | `1 / 3` |
| **Phase 2** | Domain Services & Data Access | `REQ-02`, `REQ-03` | `[Pending]` | `0 / 4` |
| **Phase 3** | UI Components, States & Wiring | `REQ-01`..`REQ-03` | `[Pending]` | `0 / 3` |
| **Phase 4** | Edge Cases, Hardening & Final Audit | Section 6 & NFRs | `[Pending]` | `0 / 2` |
```

### SECTION 3: 🚀 Phased Implementation Plan ⭐ CORE ENGINE
Every phase lists atomic sub-tasks followed by a mandatory **Phase Exit Gate (Outer Loop)**:
```markdown
## 3. 🚀 Phased Implementation Tasks

### Phase 1: [Phase Name — e.g., Foundation & Data Contracts]
*Goal: [1-sentence definition of what works when Phase 1 finishes].*
*Parallel Note: Tasks marked `[PARALLEL-SAFE]` have disjoint `Files:` and may run concurrently in separate `git worktree` directories.*

- [ ] **Task 1.1: [Concise Action-Oriented Title]** `[HITL]`
  - **Refs:** `PRD.md` (`REQ-01`, Section 5.1) · `ARCHITECTURE.md` (`src/types/`)
  - **Files:** `src/types/invoice.ts`, `supabase/migrations/0001_init.sql`
  - **Action:** Define `Invoice` TypeScript interfaces, Zod validation schemas, and initial SQL migration with RLS policies.
  - **Verify (Inner Loop):** `bun run typecheck` passes with `0` errors and schema matches `PRD.md` Section 5.1.

- [ ] **Task 1.2: [Concise Action-Oriented Title]** `[AFK]` `[PARALLEL-SAFE]`
  - **Refs:** `PRD.md` (`REQ-01`, Section 6 Empty/Invalid Edge Cases) · `ARCHITECTURE.md` (`src/services/`)
  - **Files:** `src/services/invoiceService.ts`, `tests/unit/invoiceService.test.ts`
  - **Action:** Implement pure calculation/validation logic covering empty items and limits; add unit tests for happy path + edge cases.
  - **Verify (Inner Loop):** `bun test tests/unit/invoiceService.test.ts --bail` passes all assertions.

- [ ] **Phase 1 Exit Gate (Outer Loop Verification)** `[HITL]`
  - **Verify (Outer Loop):** Run full test suite + architecture fitness check + `design.md lint` (if UI touched); update completed `REQ-*` statuses to `[Verified]` in `PRD.md`; run a **Second-Opinion Diff Review** in a fresh clean session before merging phase branch.
```
*(Ensure 100% of `REQ-*` IDs and Section 6 Edge Cases from `PRD.md` are covered across phases, and UI tasks explicitly verify `DESIGN.md` tokens and all 8 component states).*

### SECTION 4: 🧠 Lessons Learned & Harness Promotion Log
```markdown
## 4. 🧠 Lessons Learned & Anti-Regression Log

| Date | Task | Pitfall or Discovery | Fix Applied | Harness Status (`Logged` / `Promoted`) |
| :--- | :--- | :--- | :--- | :--- |
| `YYYY-MM-DD` | `Task 1.1` | [e.g., Library X breaks SSR on top-level import] | [Wrapped in client-only composable] | `Promoted` *(ESLint no-restricted-imports rule)* |
```

### SECTION 5: 🗂️ Backlog & Deferred Items
Good ideas discovered mid-build that are explicitly deferred to protect `PRD.md` Non-Goals.

## SELF-CHECK BEFORE DELIVERING
- [ ] File body is 100% English; chat communication with the user is 100% Bahasa Indonesia.
- [ ] Section 1 (`Session State & Handoff`) includes Compaction Rule and ready-to-paste Resume Prompt.
- [ ] Every `REQ-*` and Section 6 Edge Case from `PRD.md` is mapped to tasks in Section 3.
- [ ] Every sub-task has `[AFK]`/`[HITL]` (plus `[PARALLEL-SAFE]` only for disjoint `Files:`), `Refs:`, `Files:`, and a fast Inner Loop `Verify:` command.
- [ ] Every Phase ends with an **Outer Loop Phase Exit Gate** (full checks + `PRD.md` status sync + Second-Opinion Diff Review).
- [ ] Section 4 tracks **Harness Promotion Status** (`Logged` vs `Promoted`).

Now analyze the project contracts and generate `TASKS.md`.
````