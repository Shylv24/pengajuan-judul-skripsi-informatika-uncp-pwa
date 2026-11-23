# 📋 PROMPT: PRD.md Generator — Spec-Driven Development Contract (Late-2026 Edition)

> Use this prompt to create or update `PRD.md` (Product & Technical Requirements Document) for **any project or major feature** — whether **from scratch** (turning an idea into a testable contract) or **existing** (formalizing current + upcoming behavior).
> Copy-paste the entire **Prompt Section** below into your AI coding agent.
> **Storage Note:** Keep this prompt template inside `docs/prompts/PROMPT_PRD_MD.md` — never save this meta-prompt as root `PRD.md`.
> **Ecosystem Role:** In the **Five-File + Skills + Harness System**, `PRD.md` is the **Semantic Memory (What & Why to Build + Acceptance Contract)**. Aligned with 2026 **Spec-Driven Development (SDD / GitHub Spec Kit)**, it defines immutable requirement IDs (`REQ-*`) with anti-drift lifecycle statuses, `GIVEN/WHEN/THEN` acceptance criteria, concrete data/API schemas, edge cases, and a mandatory **Cross-Artifact `Analyze` Gate** before generating [`TASKS.md`](PROMPT_TASKS_MD.md).

---

## ⚠️ Language Policy (READ FIRST — Two Tracks)

| Track | Language | Applies to |
| :--- | :--- | :--- |
| **The artifact** — contents of `PRD.md` | **English (always)** | All headings, requirement IDs (`REQ-*`), `GIVEN/WHEN/THEN` clauses, schemas, and edge-case tables *inside* `PRD.md`. (Quoted user-facing UI labels may match the app's native UI language). |
| **The conversation** — discovery interview, ambiguity resolution, scope critique | **Bahasa Indonesia (always)** | Everything the AI *says to the user* in chat: clarifying questions, edge-case warnings, and scope recommendations. |

---

## What is `PRD.md` in Late-2026 Agentic Coding & Why It Matters

In mature 2026 **Spec-Driven Development (SDD)** (popularized by GitHub Spec Kit, AI Dev Tasks, and Gatekit), unstructured "vibe coding" is replaced by a living, machine-verifiable specification:

- **Eliminates Silent Hallucinations:** Vague requirements force LLMs to guess business rules, omit validation, and gold-plate unwanted features. Locking `REQ-*` + **Non-Goals** before coding stops scope creep cold.
- **Anti-Spec-Drift Lifecycle Tracking:** A classic SDD failure mode is `PRD.md` going stale after v1.0. Tagging every `REQ-*` with `[Draft | Approved | Implemented | Verified]` and requiring PRD updates in the **same PR** whenever business behavior changes keeps the spec alive as a single source of truth.
- **Cross-Artifact `Analyze` Gate:** Before translating `PRD.md` into `TASKS.md`, an explicit consistency check ensures every `REQ-*` has a clear module owner in `ARCHITECTURE.md` and every UI failure/empty state has a visual contract in `DESIGN.md`.
- **Right-Sized Scaling (`Full Spec` vs `Lite Spec`):** Avoid ceremony overhead—use the full 8-section `PRD.md` for projects and multi-file features, and switch to a compact **Lite Spec** for micro-features or bug fixes touching `<3` files.

---

## How `PRD.md` Connects to the Ecosystem

| Connected Artifact | Relationship with `PRD.md` |
| :--- | :--- |
| [`AGENTS.md`](PROMPT_AGENTS_MD.md) | Forbids implementing anything outside `PRD.md` and requires tests verifying `REQ-*` criteria. |
| [`ARCHITECTURE.md`](PROMPT_ARCHITECTURE_MD.md) | `PRD.md` defines *what* contracts/behaviors exist; `ARCHITECTURE.md` defines *which module* owns them. |
| [`DESIGN.md`](PROMPT_DESIGN_MD.md) | `PRD.md` defines functional UI states (`loading`, `empty`, `error`, `success`); `DESIGN.md` defines the tokens and styling for those states. |
| [`TASKS.md`](PROMPT_TASKS_MD.md) | Every atomic task maps back to `REQ-*` IDs and Section 6 Edge Cases, and updates `REQ-*` status upon completion. |

---

## Mandatory File Rules

| Rule | Specification |
| :--- | :--- |
| **Filename & Location** | `PRD.md` at repository root (for whole-project spec) or `docs/specs/PRD-[feature].md` (for modular feature specs in large repos). |
| **Requirement IDs & Status** | Every functional requirement MUST carry a stable ID (`REQ-01`, `REQ-AUTH-01`) + lifecycle status (`[Draft | Approved | Implemented | Verified]`). |
| **Ambiguity Gate** | Never silently invent critical business rules. Surface open questions in Bahasa Indonesia or log them explicitly in Section 8. |

---

## 📋 PROMPT (Copy-Paste into AI Agent)

````markdown
Create or update the `PRD.md` (Product & Technical Requirements Document) for this project
following late-2026 Spec-Driven Development (SDD) standards. `PRD.md` serves as the Semantic
Memory and Functional Contract in our Five-File + Skills + Harness System — defining WHAT
to build, WHAT is strictly out of scope, exact `GIVEN/WHEN/THEN` acceptance criteria,
schemas, and edge cases so coding agents never guess business logic.

## LANGUAGE POLICY (NON-NEGOTIABLE — TWO TRACKS)

1. THE FILE BODY of `PRD.md` MUST be written 100% in ENGLISH (except quoted user-facing
   UI copy if the app UI uses Indonesian or another language).
2. ALL CONVERSATION WITH THE USER (discovery questions, ambiguity resolution, scope advice)
   MUST be in BAHASA INDONESIA.

## STEP 1: SCOPE SIZING, DISCOVERY & AMBIGUITY GATE

1. **Right-Size the Spec Mode:**
   - **Full PRD Mode (Default — whole project or feature touching >=3 files):** Use the full
     8-section structure below.
   - **Lite Spec Mode (Micro-feature or targeted change touching <3 files):** If the user
     requests a tiny scoped addition, propose a compact 4-part Lite Spec (`Problem`,
     `Non-Goals`, `REQ-* with GIVEN/WHEN/THEN`, `Edge Cases`) to avoid ceremony overhead.
2. **Workspace Discovery:**
   - **Existing codebase**: Read current routes, schemas, `ARCHITECTURE.md`, and `AGENTS.md`
     so already-shipped requirements are accurately tagged `[Implemented]` or `[Verified]`,
     and upcoming requirements are tagged `[Draft]` or `[Approved]`.
   - **New project/feature**: Audit the user's request for hidden ambiguities (roles, auth,
     persistence, offline behavior, validation caps, external APIs, quotas).
3. **Ambiguity Gate:** If critical business logic is underspecified, ask 3–6 grouped
   clarifying questions in Bahasa Indonesia (with sensible default proposals) OR draft
   `PRD.md` and highlight pending decisions in Section 8 (`Open Questions & Decision Log`).

## STEP 2: CORE PRINCIPLES (Spec-Driven Development)

- **Observable Behavior Over Vague Wishes**: Replace "fast and user-friendly" with
  testable metrics: "`REQ-PERF-01`: Local search renders within `< 150ms` for `10,000`
  records."
- **Traceable IDs + Anti-Drift Status**: Every functional requirement has an immutable
  `REQ-*` ID, priority (`P0`/`P1`/`P2`), and status (`[Draft | Approved | Implemented |
  Verified]`). Update status in the same PR when behavior is delivered or modified.
- **Hard Non-Goals (Anti-Scope-Creep)**: Explicitly list what MUST NOT be built in this
  milestone.
- **Concrete Data & Interface Contracts**: Specify real TypeScript interfaces, Zod/Pydantic
  schemas, SQL/RLS tables, or IPC payload shapes—never hand-wavy field descriptions.
- **First-Class Edge Cases**: Always define empty datasets, invalid inputs, duplicate
  submissions, concurrency races, and network/IPC timeouts.

## STEP 3: OUTPUT STRUCTURE (Full PRD Mode)

Follow this exact 8-section structure:

---

### SECTION 1: Document Header & Product Overview
```markdown
# PRD.md — [Product / Project Name]

> **Milestone:** [e.g., v1.0 MVP / Phase 2] · **Doc Status:** `[Draft | Approved | In Progress | Implemented]` · **Last Synced:** `[YYYY-MM-DD]`
> **Connected Contracts:** [`AGENTS.md`](AGENTS.md) · [`ARCHITECTURE.md`](ARCHITECTURE.md) · [`DESIGN.md`](DESIGN.md) · [`TASKS.md`](TASKS.md)

## 1. Problem Statement & Product Vision
- **Core Problem:** [2–3 sentences describing the exact pain point being solved].
- **Target Users / Personas:**
  - **[Persona 1]:** [Role, context of use, primary goal].
- **Success Metrics (Product Definition of Done):**
  - [Measurable outcome 1, e.g., User completes flow X in <3 steps with 0 manual file edits].
```

### SECTION 2: Scope & Explicit Non-Goals (Anti-Scope-Creep Lock) 🛑
```markdown
## 2. Scope & Explicit Non-Goals

### ✅ In Scope (Current Milestone)
- [Core capability 1]
- [Core capability 2]

### ⛔ Out of Scope / Non-Goals (DO NOT IMPLEMENT)
- **NO** [e.g., Multi-user real-time collaboration in v1.0] — Reason: [Keep local-first MVP lean].
- **NO** [e.g., Custom OAuth providers beyond Email/Google] — Reason: [Deferred to v2].
```

### SECTION 3: Core User Flows
Map 1–3 primary end-to-end journeys:
```markdown
## 3. Core User Flows
### Flow 1: [Flow Name]
`[Trigger / Entry State]` → `[Step 1: User Action]` → `[Step 2: Validation & Processing]` → `[Terminal Success State / UI Feedback]`
```

### SECTION 4: Functional Requirements & Acceptance Criteria ⭐ CORE CONTRACT
Group by feature domain. Every requirement MUST carry an ID, priority, and lifecycle status:
```markdown
## 4. Functional Requirements

### 4.1 [Feature Domain A]

#### `REQ-01`: [Short Requirement Title] `(Priority: P0)` `[Draft | Approved | Implemented | Verified]`
- **Description:** [Clear statement of what the system must do].
- **Acceptance Criteria:**
  - **GIVEN** [precondition / initial state]
  - **WHEN** [specific user action, API call, or system event]
  - **THEN** [exact observable outcome, state mutation, or UI response]
  - **AND** [secondary outcome / persistence / event emitted]
- **Validation & Constraints:** [e.g., `amount` must be integer `> 0` and `<= 1_000_000_000`].
```

### SECTION 5: Data Models & Interface Contracts
Define exact entity structures, database tables, API routes, or IPC commands:
```markdown
## 5. Data Models & Interface Contracts

### 5.1 Core Entities / Database Schema
```typescript
// Or SQL / Pydantic / Rust struct matching the project's primary language
export interface EntityName {
  id: string; // UUID v4
  createdAt: string; // ISO-8601 UTC
  status: 'draft' | 'active' | 'archived';
}
```

### 5.2 API Endpoints / IPC Commands / Actions
| Operation / Route | Input Payload | Output / Response | Error Codes | Refs |
| :--- | :--- | :--- | :--- | :--- |
| `POST /api/...` or `invoke('cmd')` | `{ ... }` | `{ ... }` | `400`, `401`, `409` | `REQ-01` |
```

### SECTION 6: Edge Cases, Error States & Failure Modes ⚠️
Mandatory table covering non-happy-path behavior:
```markdown
## 6. Edge Cases & Failure Modes

| Scenario / Failure Mode | Trigger Condition | Required System Behavior | Required UI / User Feedback | Refs |
| :--- | :--- | :--- | :--- | :--- |
| **Empty Dataset** | User has `0` records | Return `[]`, never throw `404` | Render empty-state component + primary CTA (`DESIGN.md`) | `REQ-01` |
| **Duplicate Submission** | Double-click / rapid retry | Idempotency lock / disable submit while pending | Button loading spinner; ignore 2nd click | `REQ-02` |
| **Network / IPC Timeout** | Request exceeds `10s` | Abort request, preserve unsaved form input | Non-destructive error toast with "Retry" action | `REQ-03` |
```

### SECTION 7: Non-Functional Requirements (NFRs)
- **Performance & Responsiveness:** Latency budgets, bundle/memory ceilings.
- **Security, Privacy & Permissions:** RLS policies, sanitization, secret handling, local encryption.
- **Platform & Compatibility:** Supported OS/browsers, offline capability, screen viewports.

### SECTION 8: Open Questions, Assumptions & Cross-Artifact Analyze Gate
Track unresolved questions AND verify alignment before `TASKS.md` generation:
```markdown
## 8. Open Questions & Cross-Artifact Analyze Gate

| ID | Question / Assumption | Status (`Open` / `Resolved`) | Decision & Impact on `REQ-*` |
| :--- | :--- | :--- | :--- |
| `OQ-01` | [Ambiguity] | `Open` | [Default assumption or decision] |

### Pre-Task `Analyze` Consistency Checklist
- [ ] Every `REQ-*` and Section 5 schema maps cleanly to a module owner in `ARCHITECTURE.md`.
- [ ] Every UI state in Section 6 (`Empty`, `Loading`, `Error`, `Duplicate`) is covered in `DESIGN.md`.
- [ ] Zero `P0` requirements have unresolved `Open` blockers in the table above.
```

## SELF-CHECK BEFORE DELIVERING
- [ ] File body is 100% English; chat communication with the user is 100% Bahasa Indonesia.
- [ ] Every requirement has a unique `REQ-*` ID, priority, anti-drift lifecycle status, and testable `GIVEN / WHEN / THEN` criteria.
- [ ] Section 2 explicitly locks **Out of Scope / Non-Goals**.
- [ ] Section 5 provides concrete typed schemas/interfaces; Section 6 covers empty, invalid, concurrent, and timeout failure modes.
- [ ] Section 8 includes the **Cross-Artifact `Analyze` Gate**.
- [ ] Zero CLI commands duplicated from `AGENTS.md` and zero CSS tokens duplicated from `DESIGN.md`.

Now analyze the project/request and generate `PRD.md`.
````