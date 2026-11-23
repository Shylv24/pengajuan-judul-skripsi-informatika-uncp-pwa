# 🧠 PROMPT: AGENTS.md Generator — Operational Hub & Harness Index (Late-2026 Edition)

> Use this prompt to create or upgrade `AGENTS.md` for **any project** — whether **from scratch** (greenfield) or **existing** (brownfield).
> Copy-paste the entire **Prompt Section** below into your AI coding agent (Claude Code, Codex, Cursor, Gemini CLI, Antigravity, Copilot, Windsurf, OpenCode, Cline/Roo Code).
> **Storage Note:** Keep this prompt template inside `docs/prompts/PROMPT_AGENTS_MD.md` — **never** place this template at the repository root as `AGENTS.md`, or coding agents will read the meta-prompt instead of live project rules.
> **Ecosystem Role:** In the **Five-File + Skills + Harness System**, `AGENTS.md` is the **Operational Hub (Procedural Memory)**. It wires the agent to [`ARCHITECTURE.md`](PROMPT_ARCHITECTURE_MD.md) (system map & fitness invariants), [`PRD.md`](PROMPT_PRD_MD.md) (requirements & contracts), [`DESIGN.md`](PROMPT_DESIGN_MD.md) (visual system & tokens), [`TASKS.md`](PROMPT_TASKS_MD.md) (atomic execution & handoff), and on-demand [`.agents/skills/*/SKILL.md`](PROMPT_SKILL_MD.md) workflows.

---

## ⚠️ Language Policy (READ FIRST — applies to the whole workflow)

| Track | Language | Applies to |
| :--- | :--- | :--- |
| **The artifact** — contents of `AGENTS.md` | **English (always)** | Every heading, command, rule, table, and code snippet *inside* `AGENTS.md`. Keeping it in English eliminates internal translation overhead and maximizes LLM instruction adherence. |
| **The conversation** — feedback, questions, review notes, status updates | **Bahasa Indonesia (always)** | Everything the AI *says to the user* in chat: clarifying questions, gap analysis, architectural warnings, and change summaries. |

> [!IMPORTANT]
> Never translate the file body into Indonesian, and never deliver chat feedback in English. **File = English. Chat = Bahasa Indonesia.**

---

## What is `AGENTS.md` & Why It Matters (2026 Research Grounding)

`AGENTS.md` is an open-standard Markdown file ([agents.md](https://agents.md) / Agentic AI Foundation) acting as a deterministic **"Operational Constitution for AI Agents."** While `README.md` (and optionally `CONTRIBUTING.md`, if present) onboards humans, `AGENTS.md` governs machine behavior on turn one: token-efficient commands, canonical Golden Files, training-cutoff version locks, Three-Tier Boundaries, and routing to on-demand Skills.

- **Empirical Reality Check (Gloaguen et al. / ETH Zurich 2026 & JAWs 2026):** Studies across 138 real repositories proved that bloated, LLM-auto-generated `AGENTS.md` files that restate `README.md` or directory trees actually **reduce** task success and increase inference cost by **>20%**. Concise, human-curated files that pass the **Non-Discoverability Filter** improve accuracy while keeping the context window clean.
- **Passive Index Advantage (Vercel 2026 Agent Evals):** A lightweight passive routing index inside `AGENTS.md` (telling the agent *when* to load a doc or invoke a Skill) dramatically outperforms relying on agents to spontaneously discover skills or sub-docs.
- **Harness Engineering Principle (`Agent = Model + Harness`):** Prose rules alone decay under long context. Every recurring mistake ("Every Repeat Is a Harness Bug") must be promoted from a prose note into a **deterministic check** (file-scoped hooks, linters, typechecks, or architecture fitness tests).
- **Training-Cutoff Protection:** LLMs frequently regress to legacy patterns from training data (e.g., Nuxt 3 root dirs vs Nuxt 4 `app/`, Tauri v1 vs v2 IPC, Pydantic v1 vs v2, or running `npm` in a `bun`/`pnpm`/`uv` repo). `AGENTS.md` enforces hard version locks.

---

## The Five-File + Skills + Harness Ecosystem (Zero-Overlap Contract)

> [!IMPORTANT]
> The #1 cause of agent hallucination is **redundancy and conflicting instructions across files**. Each layer owns a strict boundary:

| Artifact | Generator Prompt | Cognitive Layer | Owns | NEVER Contains |
| :--- | :--- | :--- | :--- | :--- |
| **`AGENTS.md`** | **This file** | **Procedural Memory (How to Behave)** | File-scoped CLI commands, package/version locks, Golden File pointers, Three-Tier Boundaries, Passive Skill Index, and **routing to the other docs**. | Product stories, directory dumps, UI token tables, multi-step checklists, or active sprint tasks. |
| [`ARCHITECTURE.md`](PROMPT_ARCHITECTURE_MD.md) | `PROMPT_ARCHITECTURE_MD.md` | **Spatial Memory (Where Things Live)** | Bird's-eye mental model, Codemap (`Boundary:` & `Invariant:`), dependency firewalls + fitness test mapping, data flows, ADRs. | Granular CLI flags, user stories, CSS/design tokens, or task checkboxes. |
| [`PRD.md`](PROMPT_PRD_MD.md) | `PROMPT_PRD_MD.md` | **Semantic Memory (What & Why to Build)** | Problem statement, Non-Goals, `REQ-*` + `GIVEN/WHEN/THEN`, data/API contracts, edge cases, `Analyze` cross-check gate. | Git commit rules, linter flags, or completed task history. |
| [`DESIGN.md`](PROMPT_DESIGN_MD.md) | `PROMPT_DESIGN_MD.md` | **Visual Memory (How It Looks & Feels)** | Brand aesthetic, `@google/design.md`-valid YAML tokens (`colors`, `typography`, `spacing`, `rounded`, `components`), UI Do's & Don'ts. | Backend database schemas, test runner flags, or business logic. |
| [`TASKS.md`](PROMPT_TASKS_MD.md) | `PROMPT_TASKS_MD.md` | **Working Memory (What's Happening Now)** | Live `Session State & Handoff`, atomic phased tasks (`[AFK]`/`[HITL]`/`[PARALLEL-SAFE]`), Inner/Outer verification gates, anti-regression log. | Permanent architectural invariants or static style guides. |
| [`.agents/skills/*/SKILL.md`](PROMPT_SKILL_MD.md) | `PROMPT_SKILL_MD.md` | **On-Demand Playbooks (Repeatable Workflows)** | Multi-step recurring recipes (e.g., adding IPC command, DB migration, release flow) + deterministic helper `scripts/`. | Always-on global constraints or active sprint state. |

> **Note on `CONTRIBUTING.md`:** `CONTRIBUTING.md` is strictly an **optional human reference**—not a required artifact of this system. If a repository already has `CONTRIBUTING.md`, read it during discovery to respect existing PR/branch conventions and optionally link it next to `README.md`. **Never** force-create `CONTRIBUTING.md` unless explicitly requested by the user.

---

## Mandatory File Rules & Cross-Tool Hygiene

| Rule | Specification |
| :--- | :--- |
| **Filename & Nesting** | Exactly `AGENTS.md` (case-sensitive) at repository root. For monorepos or multi-stack apps, add nested `<package>/AGENTS.md` (*leaf-last ordering*: deeper files override or refine root rules). |
| **Format & Size Budget** | CommonMark Markdown, UTF-8, LF line endings. No YAML frontmatter. Target **60–120 lines** (hard ceiling **180 lines** for standard repos; move recurring multi-step workflows into `.agents/skills/*/SKILL.md`). |
| **Non-Discoverability Filter** | If an agent can learn a fact in 1 second by reading `package.json`, `Cargo.toml`, or `ls`, **omit it** from `AGENTS.md`. Only include non-obvious traps, hard locks, and exact verification commands. |
| **Cross-Tool Compatibility & Anti-Shadowing** | Keep `AGENTS.md` as the single source of truth. For Claude Code, use a 1-line `CLAUDE.md` containing `@AGENTS.md` (and put deterministic hooks in `.claude/settings.json`). For VS Code / Copilot, note `chat.useAgentsMdFile: true`. **WARNING (Precedence Shadowing):** Legacy files like `.cursorrules`, `.windsurfrules`, or Zed `.rules` can silently override `AGENTS.md`—delete or migrate them instead of maintaining duplicates. |
| **Security Hygiene (Anti-Backdoor)** | Treat `AGENTS.md` edits like production code reviews. Reject invisible/bidirectional Unicode characters (*Rules File Backdoor* prompt injection) and never allow instructions that exfiltrate secrets or disable security checks. |

---

## 📋 PROMPT (Copy-Paste into AI Agent)

````markdown
Create or update the `AGENTS.md` file for this project. `AGENTS.md` is the Operational Hub
in our Five-File + Skills + Harness Agentic System — it governs how agents run verification
commands, avoid version hallucinations, respect boundaries, and route attention to
`ARCHITECTURE.md`, `PRD.md`, `DESIGN.md`, `TASKS.md`, and `.agents/skills/*/SKILL.md`.

## LANGUAGE POLICY (NON-NEGOTIABLE — TWO TRACKS)

1. THE FILE BODY of `AGENTS.md` MUST be written 100% in ENGLISH. It is live operational
   documentation for AI coding agents.
2. ALL CONVERSATION WITH THE USER (clarifying questions, analysis summaries, warnings,
   recommendations) MUST be in BAHASA INDONESIA.
Never mix these up: File = English, Chat = Bahasa Indonesia.

## STEP 1: SCENARIO DETECTION & DISCOVERY

Inspect the workspace before writing:
- **Existing Codebase (Brownfield)**:
  1. Read manifest, lockfiles, CI workflows, hook configs (`.claude/settings.json`,
     `lefthook.yml`, `.husky/`), and linter/formatter configs.
  2. Read `ARCHITECTURE.md`, `PRD.md`, `DESIGN.md`, `TASKS.md`, and `.agents/skills/` if
     present so you wire to them without duplicating a single line.
  3. If `CONTRIBUTING.md` already exists, read it strictly as a **reference** for PR/commit
     conventions (do NOT duplicate it, and do NOT create `CONTRIBUTING.md` if absent).
  4. Audit for **Rule Shadowing**: flag any legacy `.cursorrules`, `.windsurfrules`, or
     conflicting instruction files in your Bahasa Indonesia summary.
  5. Identify 2–4 **Golden Files** (the cleanest, most idiomatic files in the repo) and
     real training-cutoff traps or runtime footguns.
- **New Project (Greenfield / Empty Repo)**:
  1. Read `PRD.md` and `ARCHITECTURE.md` if present, or use the user's stack brief.
  2. If runtime, package manager, framework major version, database, or test runner are
     ambiguous, ask grouped clarifying questions in Bahasa Indonesia first.
  3. Produce a **Lean Starter `AGENTS.md`** (~60–90 lines, Sections 1–7 only) with hard
     version locks and `(TBD — confirm)` markers where needed.

## STEP 2: CORE PRINCIPLES (Late-2026 Agentic & Harness Standards)

- **Non-Discoverability Filter (60–120 Line Budget)**: Never dump directory trees, copy
  `README.md`, or list dependencies already visible in manifest files. Every line must earn
  its token cost by preventing a real mistake or saving exploratory turns.
- **File-Scoped, Token-Efficient Commands**: Always provide commands to lint, typecheck,
  and test a **SINGLE file** with non-interactive, low-noise flags (`--bail`, `--no-watch`,
  `-q`, `--silent`). Reserve full-suite commands for pre-merge / phase exit.
- **Combat Training-Cutoff Bias**: Explicitly lock the package manager (`bun` / `pnpm` /
  `uv` / `cargo`) and framework major-version idioms to prevent legacy syntax regressions.
- **Golden Files Over Vague Prose**: Replace generic advice ("write clean code") with exact
  file paths ("Match error handling in `src/services/billing.service.ts`").
- **Promote Repeated Mistakes to Harness**: Never let `AGENTS.md` bloat into an essay of
  warnings. State clearly that if an error happens twice, convert the rule into a linter
  rule, hook, fitness test, or `.agents/skills/` script.
- **Passive Routing Index**: Wire docs and `.agents/skills/` with crisp "When to Read /
  Trigger" conditions so agents load deep context deterministically on demand.

## STEP 3: OUTPUT STRUCTURE

Include **CORE SECTIONS (1–7)** for every project. Include **OPTIONAL SECTIONS (8–10)**
ONLY if genuinely needed (and keep total root file <= 120–180 lines; offload multi-step
procedures to `.agents/skills/*/SKILL.md`).

---

### SECTION 1: Header & Passive Context Routing Index
```markdown
# AGENTS.md — [Project Name]

> **Stack:** [Runtime + Package Manager + Framework (exact major version) + DB + Test Runner]
> **Human Docs:** [`README.md`](README.md) *(include `· [CONTRIBUTING.md](CONTRIBUTING.md)` ONLY if that file already exists)*

## 🧭 Context Routing & Skills Index (Read On Demand)
| Need / Trigger | Read / Invoke |
| :--- | :--- |
| Starting or resuming any session | [`TASKS.md`](TASKS.md) (`Session State & Handoff` block first) |
| Creating modules, moving files, crossing layers | [`ARCHITECTURE.md`](ARCHITECTURE.md) (Codemap, Boundaries & Invariants) |
| Checking `REQ-*` specs, schemas, edge cases, Non-Goals | [`PRD.md`](PRD.md) |
| Building or editing UI components, layouts, tokens | [`DESIGN.md`](DESIGN.md) |
| `[Recurring workflow, e.g., Adding a DB migration / IPC cmd]` | `.agents/skills/[skill-name]/SKILL.md` *(omit row if no skills exist yet)* |
```

### SECTION 2: Setup & File-Scoped Verification Commands ⭐ HIGHEST ROI
List exact, copy-pasteable commands with non-interactive flags:
```markdown
## ⚡ Setup & Verification Commands

- **Package Manager Lock:** Use `[bun / pnpm / uv / cargo]` ONLY. **NEVER** run `[npm / yarn / pip]`.
- **Install dependencies:** `[exact command]`
- **Dev server:** `[exact command + port]`
- **File-scoped lint/format (Inner Loop — run after every edit):** `[e.g., bunx biome check --write <file>]`
- **Typecheck (Inner Loop):** `[e.g., bun run typecheck]`
- **Single-file test (Inner Loop — PREFERRED):** `[e.g., bun test <path/to/file.test.ts> --bail]`
- **Design contract lint (if UI changed):** `[e.g., npx @google/design.md lint DESIGN.md]`
- **Architecture fitness check (Outer Loop):** `[e.g., bun run test:arch]`
- **Full test suite & build (Outer Loop — phase exit / pre-merge):** `[exact command]`
```

### SECTION 3: Golden Files (Canonical Reference Implementations)
Point to 2–4 real files (or planned entry points for greenfield) so agents mirror idiomatic patterns immediately:
```markdown
## 🏆 Golden Files (Reference Implementations)
Match the structure, typing, naming, and error handling of these canonical files:
- **UI Component:** `path/to/GoldenComponent.vue` — [1-line rationale]
- **Domain Service:** `path/to/goldenService.ts` — [1-line rationale]
- **State / Hook / Composable:** `path/to/useGoldenState.ts` — [1-line rationale]
- **API / IPC Handler:** `path/to/goldenHandler.ts` — [1-line rationale]
- **Test File:** `path/to/golden.test.ts` — [1-line rationale]
```

### SECTION 4: Training-Cutoff Version Locks & Non-Obvious Style Rules
List ONLY falsifiable rules that counter LLM training-cutoff bias or differ from standard defaults:
```markdown
## 🛡️ Version Locks & Code Guardrails

### Version Locks (Anti-Hallucination)
- **[Framework/Library 1]:** `NEVER` use [legacy pattern]; `ALWAYS` use [current vX pattern].
- **[Framework/Library 2]:** `NEVER` place files in [legacy path]; `ALWAYS` use [current path].

### Non-Obvious Conventions
- **Imports:** [e.g., Named exports only; `@/` path alias, never deep `../../`]
- **Typing:** [e.g., Strict mode; `any` forbidden — use `unknown` + Zod/Valibot narrowing]
- **Error Handling:** [e.g., Never swallow errors; return typed `Result` or throw `AppError`]
- **Language:** Code, identifiers, and comments = English; user-facing UI copy = [project language].
```

### SECTION 5: Testing & Mocking Mandate
- Co-location / directory convention for tests.
- **Mocking Policy:** Explicitly state what MUST be mocked (third-party external APIs, email/payment gateways) vs what MUST NOT be mocked (pure domain logic, schema validation, local test DB fixtures).
- Every bug fix or `REQ-*` change requires a targeted test verified via the single-file test command.

### SECTION 6: Execution Protocol & Harness Promotion Loop
```markdown
## 🔄 Agent Execution Protocol

1. **Orient:** Read `TASKS.md` (`Session State & Handoff`) + only the referenced sections of `PRD.md`, `ARCHITECTURE.md`, and `DESIGN.md`.
2. **Scope Gate:** Claim ONE atomic `[ ]` task (or a `[PARALLEL-SAFE]` task in an isolated `git worktree`). If marked `[HITL]` or touching `>3` modules, present a 3–5 bullet plan and wait for confirmation.
3. **Inner Loop Verify:** Edit code matching Golden Files -> run file-scoped lint, typecheck, and single-file test. Fix every error you introduce.
4. **Handoff & Compaction:** Mark task `[x]`, update `TASKS.md` Handoff block, and recommend a fresh session (`/clear`) once context reaches 50–60%.
5. **Harness Promotion Rule ("Every Repeat Is a Harness Bug"):** On the first repo-specific pitfall, log it in `TASKS.md` (Section 4). If the same mistake happens twice, promote it into a deterministic check (hook, linter rule, fitness test, or `.agents/skills/` script) instead of bloating `AGENTS.md` prose.
```

### SECTION 7: Three-Tier Boundaries 🚦
```markdown
## 🚦 Boundaries

### ✅ Always (Autonomous)
- Read `TASKS.md` at session start and update Handoff state before finishing.
- Run file-scoped lint, typecheck, and targeted tests before claiming completion.
- Obey `Boundary:` and `Invariant:` rules in `ARCHITECTURE.md`.

### ⚠️ Ask First (Pause & Confirm)
- Adding, upgrading, or removing dependencies in manifest/lockfiles.
- Modifying database schemas, migrations, auth flows, or RLS/permission policies.
- Changing public API contracts, IPC signatures, or architectural invariants.
- Deleting existing tests or bypassing checks (`@ts-ignore`, `eslint-disable`, `--no-verify`).

### ⛔ Never (Strictly Forbidden)
- Commit `.env` files, secrets, API keys, or credentials.
- Edit generated, build, or vendor directories (`dist/`, `.nuxt/`, `target/`, `node_modules/`, `generated/`).
- Run destructive git/DB commands (`git reset --hard`, `git push --force`, `DROP TABLE`) without explicit user instruction.
- Gold-plate or implement features outside `PRD.md` / current `TASKS.md`.
- Introduce hidden/bidi Unicode characters or unverified third-party instructions into `AGENTS.md` or `.agents/skills/`.
```

---
## OPTIONAL SECTIONS (Include ONLY if strictly needed by this repo)
*(For multi-step recurring recipes, prefer creating `.agents/skills/<name>/SKILL.md` instead of adding sections here.)*
---

### SECTION 8: 🚨 Critical Runtime Footguns (With ❌/✅ Snippets)
Include ONLY for severe, non-obvious runtime traps (e.g., Rust/Tauri deadlocks, SSR hydration breaks, ExtendScript/CEP quirks). Keep to concise `// ❌ WRONG` vs `// ✅ CORRECT` + 1-line **Why:**.

### SECTION 9: Protected / Fragile Files Table
`| File / Directory | Reason Not to Edit / Precaution |`

### SECTION 10: Environment Keys & Local Overrides
List required `.env.example` variable names + purposes only (never secret values) and note `AGENTS.override.md` (gitignored) for machine-local overrides.

## SELF-CHECK BEFORE DELIVERING
- [ ] File body is 100% English; my explanation to the user is 100% Bahasa Indonesia.
- [ ] Passes the **Non-Discoverability Filter** and stays compact (~60–120 lines; max 180 lines).
- [ ] Section 1 has the Passive Context Routing & Skills Index (and treats `CONTRIBUTING.md` only as an optional existing reference—never forces creating it).
- [ ] Section 2 includes **file-scoped lint/test** (Inner Loop) AND **full/fitness checks** (Outer Loop) + package manager lock.
- [ ] Section 3 points to real **Golden Files**; Section 4 has **Training-Cutoff Version Locks**.
- [ ] Checked for legacy rule shadowing (`.cursorrules`, `.windsurfrules`) and warned the user in Bahasa Indonesia if any exist.
- [ ] Zero content duplicated from `README.md`, `ARCHITECTURE.md`, `PRD.md`, `DESIGN.md`, or `TASKS.md`.

Now analyze the project and generate `AGENTS.md`.
````