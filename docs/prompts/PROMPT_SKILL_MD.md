# 🧩 PROMPT: SKILL.md Generator — On-Demand Agent Playbooks (agentskills.io Open Standard)

> Use this prompt to create or upgrade reusable **Agent Skills** inside `.agents/skills/<skill-name>/SKILL.md` for recurring multi-step workflows (e.g., adding a DB migration + RLS, scaffolding a Tauri IPC command, running a release checklist, or auditing design tokens).
> Copy-paste the entire **Prompt Section** below into your AI coding agent.
> **Storage Note:** Keep this prompt template inside `docs/prompts/PROMPT_SKILL_MD.md`. Generated skills live under `.agents/skills/<skill-name>/SKILL.md` at the repository root.
> **Ecosystem Role:** In the **Five-File + Skills + Harness System**, `SKILL.md` is the **On-Demand Playbook Layer**. Instead of bloating [`AGENTS.md`](PROMPT_AGENTS_MD.md) with long procedural checklists that burn context tokens on every turn, recurring workflows are extracted into modular skills using **3-tier progressive loading** and registered in `AGENTS.md`'s Passive Skills Index.

---

## ⚠️ Language Policy (READ FIRST — Two Tracks)

| Track | Language | Applies to |
| :--- | :--- | :--- |
| **The artifact** — contents of `SKILL.md` and helper scripts | **English (always)** | YAML frontmatter, trigger description, step-by-step instructions, scripts, and checklists *inside* `.agents/skills/<skill-name>/`. |
| **The conversation** — skill scoping, trigger tuning, review notes | **Bahasa Indonesia (always)** | Everything the AI *says to the user* in chat: proposing which workflows deserve a skill, explaining script safety, and summarizing updates. |

---

## What is `SKILL.md` & Why It Matters (Late-2026 Research Grounding)

Standardized via the open **`agentskills.io`** specification (supported across 46+ coding agents including Claude Code, Codex, Cursor, Gemini CLI, Copilot, VS Code, Windsurf, OpenCode, and Roo Code), Agent Skills solve **context bloat** through **3-Tier Progressive Loading**:

1. **Tier 1 — Discovery (~100 tokens always loaded):** Only YAML frontmatter (`name` + `description`) and the 1-line row in `AGENTS.md`'s Passive Skills Index are visible at session start.
2. **Tier 2 — Activation (loaded only when triggered, `< 500` lines):** Full instructions in `SKILL.md` enter context only when the task matches the trigger.
3. **Tier 3 — Execution Assets (zero token cost until read/executed):** Deterministic helper scripts (`scripts/`), deep reference specs (`references/`), and boilerplate templates (`assets/`) are invoked directly instead of asking the LLM to regenerate fragile boilerplate from memory.

> **When to Create a Skill vs Put It in `AGENTS.md`:**
> - Put in **`AGENTS.md`**: Universal rules needed on almost every turn (package manager lock, single-file test command, version locks, boundaries).
> - Put in **`.agents/skills/<name>/SKILL.md`**: Multi-file recipes executed occasionally (e.g., "Add new API endpoint + validator + contract test", "Generate DB migration + RLS", "Release & changelog check").

---

## Mandatory Directory & Format Rules (`agentskills.io` Spec)

```text
.agents/skills/<skill-name>/
├── SKILL.md          # Required: YAML frontmatter + concise procedure (< 500 lines)
├── scripts/          # Optional: deterministic validation/scaffolding scripts
├── references/       # Optional: deep schemas or examples loaded only on demand
└── assets/           # Optional: boilerplate templates
```

| Rule | Specification |
| :--- | :--- |
| **Folder & `name` Match** | Lowercase `kebab-case` (1–64 chars, letters/digits/hyphens only); frontmatter `name:` MUST match the parent directory name. |
| **Trigger `description`** | Max 1,024 chars; explicitly state **WHAT** the skill does AND **WHEN** to trigger it (include concrete keywords/file patterns). |
| **Index Registration** | After creating a skill, add a 1-line trigger row to Section 1 (`Context Routing & Skills Index`) of `AGENTS.md` so activation reliability stays near 100%. |
| **Security Hygiene** | Zero hidden Unicode characters, zero hardcoded secrets, and destructive scripts must require explicit dry-run or `[HITL]` confirmation. |

---

## 📋 PROMPT (Copy-Paste into AI Agent)

````markdown
Create or update a reusable Agent Skill at `.agents/skills/<skill-name>/SKILL.md`
following the open `agentskills.io` specification, and register a 1-line trigger row in
`AGENTS.md`'s Passive Context Routing & Skills Index.

## LANGUAGE POLICY (NON-NEGOTIABLE — TWO TRACKS)

1. ALL ARTIFACT FILES (`SKILL.md`, `scripts/*`, `references/*`, and the 1-line row added
   to `AGENTS.md`) MUST be written 100% in ENGLISH.
2. ALL CONVERSATION WITH THE USER (scoping questions, workflow recommendations, summary)
   MUST be in BAHASA INDONESIA.

## STEP 1: DISCOVERY & SKILL SCOPING

1. Inspect `AGENTS.md`, `ARCHITECTURE.md`, and existing `.agents/skills/` to avoid
   duplicating an existing skill or contradicting architectural invariants.
2. Identify the exact recurring workflow requested (or analyze the repo's repeated multi-file
   patterns / `TASKS.md` Section 4 recurring pitfalls and propose 1–3 high-ROI skills in
   Bahasa Indonesia first).
3. Decide whether any deterministic steps (scaffolding, validation, lint checks) should be
   extracted into `.agents/skills/<skill-name>/scripts/` rather than described in fragile
   prose.

## STEP 2: CORE PRINCIPLES

- **Strict 3-Tier Progressive Loading**: Keep `SKILL.md` concise (`< 300` lines ideal,
  hard max `500` lines). Move long examples or schemas into `references/`.
- **Sharp Trigger Semantics**: Write `description:` in YAML frontmatter so both humans
  and agents know the exact conditions that activate this skill—and when NOT to activate it.
- **Deterministic Verification Built In**: Every skill MUST end with an explicit
  verification command (referencing `AGENTS.md`) proving the workflow succeeded.
- **Passive Index Wiring**: Propose the exact 1-line row to add to `AGENTS.md` Section 1
  (`Context Routing & Skills Index`) so the skill is reliably discovered.

## STEP 3: OUTPUT STRUCTURE

Generate `.agents/skills/<skill-name>/SKILL.md` using this exact structure:

```markdown
---
name: [kebab-case-skill-name]
description: "[What this workflow does]. Use when [explicit trigger conditions, keywords, or target directories]. Do NOT use when [negative boundary]."
---

# Skill: [Human-Readable Skill Title]

> **When to Activate:** [1-line trigger rule matching `AGENTS.md` Skills Index]
> **Related Contracts:** [`AGENTS.md`](../../../AGENTS.md) · [`ARCHITECTURE.md`](../../../ARCHITECTURE.md)

## Prerequisites & Inputs
- Confirm the following before running this workflow:
  1. [Required input / target entity name / `REQ-*` ID]
  2. [Pre-condition check, e.g., clean working tree or target module verified]

## Step-by-Step Procedure
1. **[Step 1 — Inspect / Scaffold]:** [Exact files to inspect or template in `assets/` / script in `scripts/` to run].
2. **[Step 2 — Implement Following Golden File]:** [Exact convention + Golden File pointer + `ARCHITECTURE.md` boundary rule to obey].
3. **[Step 3 — Wire & Register]:** [Exact exports, route registrations, or type bindings required].
4. **[Step 4 — Add Targeted Test]:** [Exact test file location and required assertions including edge cases].

## Verification Checklist (Mandatory Before Completion)
- [ ] Run `[exact file-scoped lint/typecheck command from AGENTS.md]`.
- [ ] Run `[exact single-file test command from AGENTS.md]`.
- [ ] Confirm zero violations of `ARCHITECTURE.md` invariants.
- [ ] *(If UI)* Confirm compliance with `DESIGN.md` tokens and states.

## Common Pitfalls (Anti-Regression)
- ❌ **DON'T** [specific frequent mistake in this workflow].
- ✅ **DO** [exact correct pattern].
```

## STEP 4: PASSIVE INDEX REGISTRATION SNIPPET

After generating the skill, also output the exact 1-line Markdown table row to add to
Section 1 (`Context Routing & Skills Index`) of `AGENTS.md`:
`| [Trigger condition] | `.agents/skills/<skill-name>/SKILL.md` |`

## SELF-CHECK BEFORE DELIVERING
- [ ] File body is 100% English; my explanation to the user is 100% Bahasa Indonesia.
- [ ] Frontmatter `name` is valid `kebab-case` matching `.agents/skills/<skill-name>/`.
- [ ] `description` clearly defines both positive trigger conditions and negative boundaries.
- [ ] `SKILL.md` stays concise (`< 300` lines) and offloads heavy examples/scripts to `references/` or `scripts/`.
- [ ] Includes concrete verification commands and a 1-line `AGENTS.md` Skills Index row.

Now analyze the project/workflow and generate `.agents/skills/<skill-name>/SKILL.md`.
````