# 🏛️ PROMPT: ARCHITECTURE.md Generator — System Mental Map & Fitness Invariants (Late-2026 Edition)

> Use this prompt to create or update `ARCHITECTURE.md` for **any project** — whether **from scratch** (designing system boundaries before coding) or **existing** (reverse-engineering a codebase into a high-signal mental map).
> Copy-paste the entire **Prompt Section** below into your AI coding agent.
> **Storage Note:** Keep this prompt template inside `docs/prompts/PROMPT_ARCHITECTURE_MD.md` — never save this meta-prompt as root `ARCHITECTURE.md`.
> **Ecosystem Role:** In the **Five-File + Skills + Harness System**, `ARCHITECTURE.md` is the **Spatial Memory (Where Things Live, What Boundaries Exist & How They Are Mechanically Enforced)**. It is routed from [`AGENTS.md`](PROMPT_AGENTS_MD.md), constrains where [`PRD.md`](PROMPT_PRD_MD.md) capabilities live, frames the presentation layer governed by [`DESIGN.md`](PROMPT_DESIGN_MD.md), and defines target paths for [`TASKS.md`](PROMPT_TASKS_MD.md).

---

## ⚠️ Language Policy (READ FIRST — Two Tracks)

| Track | Language | Applies to |
| :--- | :--- | :--- |
| **The artifact** — contents of `ARCHITECTURE.md` | **English (always)** | Every heading, diagram, codemap entry, boundary, invariant, fitness check mapping, and ADR *inside* `ARCHITECTURE.md`. |
| **The conversation** — feedback, questions, architectural trade-offs | **Bahasa Indonesia (always)** | Everything the AI *says to the user* in chat: stack trade-offs, coupling warnings, fitness-test recommendations, and summaries. |

---

## What is `ARCHITECTURE.md` & Why It Matters (Research Grounding)

Based on Alexey Kladov's (`matklad`) foundational `ARCHITECTURE.md` standard (used in `rust-analyzer`, `esbuild`, `Tauri`, and `VS Code`) and extended with **2026 Harness Engineering (Architecture Fitness Functions)**:

1. **The #1 Bottleneck in Agentic Coding:** The hardest part of a task is rarely syntax—it is **knowing *where* a change belongs and *which boundaries* must never be crossed**. Without `ARCHITECTURE.md`, agents leak business logic into UI components, introduce circular imports, or invent duplicate utility folders.
2. **Short, Coarse-Grained & Stable:** Map top-level layers, packages, and entry points that remain true for months—never maintain an exhaustive file list that rots every week.
3. **Name Symbols, Don't Hyperlink:** Put key modules, interfaces, classes, and entry functions in backticks (e.g., `` `InvoiceEngine` ``, `` `useSyncQueue` ``). AI agents locate exact symbols instantly via LSP / `ripgrep` even after files move.
4. **Invariants + Mechanical Enforcement (2026 Upgrade):** Stating `Boundary:` and `Invariant:` in prose tells the agent what is *deliberately absent* (e.g., *"Domain never imports DB or UI"*). Mapping each critical invariant to a **deterministic Architecture Fitness Test** (`dependency-cruiser`, `eslint-plugin-boundaries`, Python `import-linter`, Rust crate visibility, or a small custom test) ensures the harness catches violations automatically if context pressure causes the model to slip.

---

## How `ARCHITECTURE.md` Connects to the Ecosystem

| Connected Artifact | Relationship with `ARCHITECTURE.md` |
| :--- | :--- |
| [`AGENTS.md`](PROMPT_AGENTS_MD.md) | Routes the agent to read `ARCHITECTURE.md` before creating modules or crossing layers, and exposes the CLI command to run architecture fitness checks. |
| [`PRD.md`](PROMPT_PRD_MD.md) | Defines *what* feature (`REQ-*`) and data contract is needed; `ARCHITECTURE.md` defines *which module* owns it (verified in `PRD.md`'s `Analyze` gate). |
| [`DESIGN.md`](PROMPT_DESIGN_MD.md) | Governs visual tokens and component states inside the presentation layer mapped in `ARCHITECTURE.md`. |
| [`TASKS.md`](PROMPT_TASKS_MD.md) | Every atomic task targets specific modules from `ARCHITECTURE.md` and verifies boundaries during Outer Loop phase-exit gates. |
| [`.agents/skills/*/SKILL.md`](PROMPT_SKILL_MD.md) | Multi-step scaffolding recipes (e.g., "add new vertical feature") execute the extension paths mapped here. |

---

## Mandatory File Rules

| Rule | Specification |
| :--- | :--- |
| **Filename & Location** | Exactly `ARCHITECTURE.md` (case-sensitive) at repository root. |
| **Format & Length** | CommonMark Markdown, UTF-8, LF. Target **80–220 lines** (dense, zero fluff, ASCII topology + structured codemap). |
| **Style Conventions** | Use `` ### `path/to/module/` `` headings for the Codemap. Every core module MUST include **Key Searchable Symbols**, **`Boundary:`**, and **`Invariant:`**. |

---

## 📋 PROMPT (Copy-Paste into AI Agent)

````markdown
Create or update the `ARCHITECTURE.md` file for this project following matklad's
`ARCHITECTURE.md` principles combined with 2026 Harness Engineering (mechanically enforced
architecture fitness invariants). `ARCHITECTURE.md` serves as the Spatial Memory in our
Five-File + Skills + Harness System — giving humans and AI agents an instant, high-stability
mental map of where code lives, how data flows, and what invariants are enforced.

## LANGUAGE POLICY (NON-NEGOTIABLE — TWO TRACKS)

1. THE FILE BODY of `ARCHITECTURE.md` MUST be written 100% in ENGLISH.
2. ALL CONVERSATION WITH THE USER (clarifying questions, trade-off discussions, coupling
   critique) MUST be in BAHASA INDONESIA.

## STEP 1: WORKSPACE EXPLORATION & SCENARIO DETECTION

- **Existing Project (Brownfield)**:
  1. Inspect top 2–3 directory levels, manifests (`package.json`, `Cargo.toml`,
     `pyproject.toml`, etc.), entry points, and existing boundary lint/test configs
     (`dependency-cruiser`, `eslint-plugin-boundaries`, `import-linter`, workspace crates).
  2. Read `PRD.md` and `AGENTS.md` if present to align terminology without duplicating CLI
     commands or product requirements.
  3. Trace end-to-end data flows from external input (HTTP/UI/IPC/CLI) through domain logic
     to persistence/external APIs and back.
  4. Identify critical architectural invariants (what is *deliberately absent* from core
     layers) and note any existing coupling violations to report to the user in Bahasa
     Indonesia.
- **New Project (Greenfield)**:
  1. Read `PRD.md` (if present) or the user's project description.
  2. If deployment topology, runtime boundaries, or persistence strategy have major
     unaddressed trade-offs, ask 3–5 sharp architectural questions in Bahasa Indonesia.
  3. Design a clean, right-sized modular architecture (avoid enterprise over-engineering
     for small apps, while keeping domain logic cleanly decoupled from I/O and UI).

## STEP 2: CORE PRINCIPLES (Do Not Violate)

- **Bird's-Eye First**: Explain the technical problem and architectural style before
  listing modules.
- **Coarse-Grained Codemap Over File Lists**: Map directories/packages/layers, never
  individual leaf files that change every sprint.
- **Name Symbols, Don't Hyperlink**: Name key types, interfaces, stores, and entry
  functions in backticks (e.g., `` `OrderProcessor` ``, `` `useAuthStore` ``) for instant
  symbol search instead of fragile relative file links.
- **Mandatory `Boundary:` & `Invariant:`**: Every core module MUST declare its public
  `Boundary:` and its strict `Invariant:` (what is forbidden or deliberately absent).
- **Mechanical Fitness Enforcement**: Map critical dependency firewalls to concrete
  automated checks (or mark `[Planned Fitness Check]` with the recommended lightweight tool
  for the stack) so boundaries are enforced by the harness, not just prose.
- **Zero Overlap**: No CLI cheat sheets (`AGENTS.md`), no user stories (`PRD.md`), no color
  tokens (`DESIGN.md`), and no active sprint checklists (`TASKS.md`).

## STEP 3: OUTPUT STRUCTURE

Follow this exact 7-section structure:

---

### SECTION 1: Header & Bird's-Eye View
```markdown
# ARCHITECTURE.md — [Project Name]

> **System Type:** [e.g., Local-First Desktop App (Tauri v2 + Vue 3 + Rust) / Multi-Tenant SaaS Web App]
> **Connected Contracts:** [`AGENTS.md`](AGENTS.md) · [`PRD.md`](PRD.md) · [`DESIGN.md`](DESIGN.md) · [`TASKS.md`](TASKS.md)

## 1. Bird's-Eye View
[1–2 tight paragraphs: What technical problem does this system solve? What are its primary
inputs, state boundaries, and outputs? What core architectural pattern governs it (e.g.,
Hexagonal / Clean Architecture, Thin-Route Service Layer, Event-Driven IPC, Local-First Sync)?]
```

### SECTION 2: High-Level System Topology & Data Flow
Provide a compact ASCII diagram showing runtime processes, layers, and external systems, plus 1–2 traced end-to-end execution flows using backticked symbol names:
```markdown
## 2. System Topology & Data Flow

```text
[Client / UI Layer] ──(Action/Event)──► [Application / State Layer]
                                                  │
                                         (Typed DTO / IPC)
                                                  ▼
[External Storage / DB] ◄──(Repository)── [Domain / Service Layer]
```

### Primary Execution Flows
1. **[Flow 1: e.g., Primary Read/Write Action]:**
   `EntrySymbol` -> validates via `SchemaSymbol` -> delegates to `ServiceSymbol` -> persists via `RepoSymbol` -> updates `StoreSymbol`.
2. **[Flow 2: e.g., Auth / Background Worker / IPC / Webhook]:**
   [Trace step-by-step using searchable symbol names in backticks].
```

### SECTION 3: Code Map (Modules, Boundaries & Invariants) ⭐ CORE SECTION
Document each coarse-grained directory/package:
```markdown
## 3. Code Map

```text
project-root/
├── [dir-1]/          # [1-line purpose]
├── [dir-2]/          # [1-line purpose]
└── [dir-3]/          # [1-line purpose]
```

### `path/to/module-a/` — [Module Role]
[1–3 sentences explaining ownership and when an agent should edit files here.]
- **Key Searchable Symbols:** `SymbolOne`, `SymbolTwo`, `entryFunction`
- **Boundary:** Exposes `[public interface/exports]` to `[consumer layers]`. Internal helpers must not be imported directly by external modules.
- **Invariant:** [Crucial rule of what is DELIBERATELY ABSENT or FORBIDDEN — e.g., "Pure TypeScript only; zero imports from UI frameworks, `window`, or DB clients."]

### `path/to/module-b/` — [Module Role]
...
```

### SECTION 4: Dependency Direction, Firewalls & Fitness Enforcement ⭐ HARNESS LAYER
Define allowed import directions AND how each firewall is mechanically enforced:
```markdown
## 4. Dependency Direction & Fitness Enforcement

- **Allowed Dependency Flow:** `UI / Presentation` → `Application / State` → `Domain / Services` → `Infrastructure / Data Access`
- **Strict Prohibitions (Architectural Firewalls):**
  - **FW-01:** `Domain` and `Infrastructure` **NEVER** import from `UI / Presentation`.
  - **FW-02:** `UI Components` **NEVER** call database clients or raw `fetch`/IPC directly — always go through `[Application/Service Layer]`.
  - **FW-03:** No circular dependencies between peer domain modules.

### Mechanical Fitness Checks (Harness Enforcement)
| Firewall / Invariant | Enforcement Mechanism | Status |
| :--- | :--- | :--- |
| `FW-01` & `FW-03` | `[e.g., dependency-cruiser / eslint-plugin-boundaries / import-linter / Rust crate privacy]` | `[Active | Planned]` |
| `FW-02` | `[e.g., custom AST/ESLint no-restricted-imports rule on UI dirs]` | `[Active | Planned]` |
```

### SECTION 5: Cross-Cutting Concerns
Document system-wide patterns uniformly:
- **Error Handling & Propagation:** Typed error hierarchy, logging boundary, and user-facing mapping.
- **Authentication, Authorization & Security:** Session/token storage and where authorization is enforced (e.g., server middleware + PostgreSQL RLS).
- **State Management & Caching:** Source of truth for server state vs UI state vs local persisted state.
- **Configuration & Environment:** Startup validation boundary (e.g., typed env schema in `src/config/`).

### SECTION 6: Key Architecture Decision Records (ADRs)
Record foundational technical choices so agents never suggest replacing core choices or adding competing libraries:
```markdown
## 6. Architecture Decision Records (ADRs)

| ID | Decision | Chosen Solution | Rejected Alternatives | Rationale & Trade-off |
| :--- | :--- | :--- | :--- | :--- |
| **ADR-01** | [e.g., State Management] | [e.g., Pinia + Composables] | [e.g., Vuex, Redux] | [Why this fits system constraints] |
| **ADR-02** | [e.g., Persistence & Auth] | [e.g., Supabase + RLS] | [e.g., Custom JWT + ORM] | [Why] |
```

### SECTION 7: Extension Recipes (Where to Make Common Changes)
Map 2–3 frequent architectural additions to exact modules (and link to `.agents/skills/` if a multi-step skill exists):
- **Add a new feature vertical:** `PRD.md` (`REQ-*`) → `[Schema/Types Dir]` → `[Domain/Service Dir]` → `[UI Dir]`.
- **Add an external integration:** Define interface in `[Domain Dir]` → implement adapter in `[Infra Dir]`.

## SELF-CHECK BEFORE DELIVERING
- [ ] File body is 100% English; chat summary/questions to the user are 100% Bahasa Indonesia.
- [ ] Every module in Section 3 has **Key Searchable Symbols**, **`Boundary:`**, and **`Invariant:`**.
- [ ] Section 4 maps critical firewalls (`FW-*`) to **Mechanical Fitness Checks** (active or planned).
- [ ] Uses searchable symbol names in backticks instead of brittle file-by-file hyperlinks.
- [ ] Zero CLI cheat sheets duplicated from `AGENTS.md` and zero UI tokens duplicated from `DESIGN.md`.
- [ ] Total length is compact (80–220 lines) and built to stay stable across months.

Now analyze the project and generate `ARCHITECTURE.md`.
````