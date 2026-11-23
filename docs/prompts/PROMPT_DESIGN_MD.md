# 🎨 PROMPT: DESIGN.md Generator — Visual Contract & Design System Memory (Late-2026 Spec)

> Use this prompt to create or update `DESIGN.md` for **any project with a User Interface** (Web, Mobile, Desktop, Tauri/Electron, Adobe CEP, or TUI) — whether **from scratch** (establishing a visual system before coding) or **existing** (extracting and normalizing tokens from existing UI code).
> Copy-paste the entire **Prompt Section** below into your AI coding agent.
> **Storage Note:** Keep this prompt template inside `docs/prompts/PROMPT_DESIGN_MD.md` — never place this meta-prompt at the repository root as `DESIGN.md`.
> **Ecosystem Role:** In the **Five-File + Skills + Harness System**, `DESIGN.md` is the **Visual Memory (How It Looks, Feels, and Composes)**. It strictly conforms to the open **`google-labs-code/design.md` specification (April 2026, Apache 2.0)** so tokens can be mechanically validated with `@google/design.md lint` (schema + WCAG AA contrast) and compiled directly to Tailwind v4 `@theme` CSS or W3C DTCG JSON. It is routed from [`AGENTS.md`](PROMPT_AGENTS_MD.md), fulfills UI states required by [`PRD.md`](PROMPT_PRD_MD.md), lives inside the presentation layer of [`ARCHITECTURE.md`](PROMPT_ARCHITECTURE_MD.md), and guides UI tasks in [`TASKS.md`](PROMPT_TASKS_MD.md).

---

## ⚠️ Language Policy (READ FIRST — Two Tracks)

| Track | Language | Applies to |
| :--- | :--- | :--- |
| **The artifact** — contents of `DESIGN.md` | **English (always)** | All YAML frontmatter/blocks, section headings, component specs, and visual guardrails *inside* `DESIGN.md`. |
| **The conversation** — aesthetic critique, brand discussion, token confirmation | **Bahasa Indonesia (always)** | Everything the AI *says to the user* in chat: brand mood questions, WCAG contrast warnings, and layout recommendations. |

---

## What is `DESIGN.md` & Why It Matters (Research Grounding)

When developers ask an AI agent to *"Make it look modern and clean"*, LLMs converge on statistical "AI slop" (generic purple/indigo gradients, arbitrary spacing, broken dark-mode contrast, missing empty/loading/focus states, and `z-[9999]` hacks).

Aligned with the official **April 2026 `google-labs-code/design.md` specification** and its deterministic CLI harness (`@google/design.md`), a high-signal `DESIGN.md` prevents UI drift via three pillars:
1. **Machine-Parseable YAML Tokens:** Canonical top-level YAML keys (`colors`, `typography`, `spacing`, `rounded`, `components`) interleaved inside Markdown sections using `{group.token}` references (e.g., `{colors.primary}`, `{rounded.md}`).
2. **Natural Language Design Intent ("Why & When"):** Raw JSON tokens tell an agent `primary: "#2563EB"`, but not *when* to use it. Pairing tokens with falsifiable composition rules guarantees consistent visual hierarchy.
3. **Deterministic CLI Validation & Export (Harness Integration):**
   - `npx @google/design.md lint DESIGN.md` — validates YAML schema, catches broken `{token}` references, verifies required `primary` color, and **automatically audits WCAG AA contrast (`>= 4.5:1`)**.
   - `npx @google/design.md export --format css-tailwind DESIGN.md` — exports tokens directly to Tailwind CSS v4 `@theme` variables (or `--format dtcg` for W3C Design Tokens / Figma).
   - `npx @google/design.md diff old.md DESIGN.md` — tracks intentional visual changes across PRs.

---

## Mandatory Section Order & Spec Validation Rules

Following the official `design.md` spec, `DESIGN.md` MUST live at repository root and follow these rules:
- **No duplicate `##` headings** (duplicate level-2 headings make the file invalid under the parser).
- **Exact canonical section order** (if a section genuinely does not apply, omit it AND list its lowercase name in the YAML frontmatter `omitted:` array so the linter does not warn):
  1. `## Overview`
  2. `## Colors` (YAML key: `colors:`)
  3. `## Typography` (YAML key: `typography:`)
  4. `## Layout & Spacing` (YAML key: `spacing:`)
  5. `## Elevation & Depth`
  6. `## Shapes` (YAML key: `rounded:`)
  7. `## Components` (YAML key: `components:` referencing `{colors.*}`, `{rounded.*}`, `{spacing.*}`)
  8. `## Do's and Don'ts`

---

## 📋 PROMPT (Copy-Paste into AI Agent)

````markdown
Create or update the `DESIGN.md` file for this project strictly conforming to the
`google-labs-code/design.md` specification (April 2026) — combining machine-parseable
Interleaved YAML Design Tokens with Natural Language Design Intent and CLI lint readiness.
`DESIGN.md` serves as the Visual Memory and UI Contract in our Five-File + Skills + Harness
System so AI coding agents generate cohesive, accessible, anti-slop UI on the first pass.

## LANGUAGE POLICY (NON-NEGOTIABLE — TWO TRACKS)

1. THE FILE BODY of `DESIGN.md` MUST be written 100% in ENGLISH.
2. ALL CONVERSATION WITH THE USER (aesthetic discovery questions, palette suggestions,
   contrast critique) MUST be in BAHASA INDONESIA.

## STEP 1: SCENARIO DETECTION & VISUAL DISCOVERY

- **Existing Project (Has UI / CSS / Tailwind / Components)**:
  1. Read global stylesheets (`main.css`, `app.css`, `tokens.css`), Tailwind configuration,
     theme providers, and 3–5 representative UI components.
  2. Read `PRD.md` (especially Section 6 Edge Cases) and `ARCHITECTURE.md` to understand
     user personas, viewport constraints (e.g., narrow desktop utility panel vs responsive
     SaaS dashboard vs mobile PWA), and required UI states.
  3. Extract real color, typography, spacing, and radius tokens, normalizing accidental
     inconsistencies into a clean, WCAG-compliant system.
- **New Project (From Scratch / No UI Yet)**:
  1. Read `PRD.md` for domain and persona context.
  2. If visual direction (e.g., Dark-first technical utility vs Light editorial SaaS,
     compact vs airy density, brand accent) is unspecified, ask 3–4 concise aesthetic
     questions in Bahasa Indonesia (offering a sharp default recommendation).

## STEP 2: CORE PRINCIPLES (Spec-Valid Anti-Slop Engineering)

- **Spec-Valid YAML Keys & References**: Use canonical keys (`colors`, `typography`,
  `spacing`, `rounded`, `components`) and `{group.token}` references inside component specs
  so `npx @google/design.md lint DESIGN.md` passes cleanly. Never duplicate `##` headings.
- **Tokens + Intent Together**: Pair every YAML block with crisp rules explaining *when*
  and *how* to apply each token (e.g., 60-30-10 color balance, single primary CTA per view).
- **Surface Hierarchy Over Muddy Shadows**: Separate layers with subtle `1px` borders and
  controlled surface lightness steps (`background` -> `surface` -> `surface-elevated`).
- **All 8 Interactive & Data States**: Core components MUST specify `default`, `hover`,
  `active`, `focus-visible`, `disabled`, `loading`, `empty`, and `error` behaviors.
- **Zero Backend/CLI Overlap**: No backend schemas (`PRD.md`), no test runner flags
  (`AGENTS.md`), and no folder dependency rules (`ARCHITECTURE.md`).

## STEP 3: OUTPUT STRUCTURE (Canonical 8-Section Spec)

Produce `DESIGN.md` starting with lightweight YAML frontmatter followed by the exact 8
sections in order:

---

### Frontmatter & Header
```markdown
---
version: "1.0"
name: "[Project Name] Visual System"
description: "[1-sentence visual direction summary]"
omitted: []
---

# DESIGN.md — [Project Name] Visual System

> **UI Stack:** [e.g., Vue 3 / React + Tailwind CSS v4 + Lucide Icons] · **Theme Polarity:** `[Dark-First | Light-First | Adaptive Dual-Theme]`
> **Validation & Export:** `npx @google/design.md lint DESIGN.md` · `npx @google/design.md export --format css-tailwind DESIGN.md`
> **Connected Contracts:** [`AGENTS.md`](AGENTS.md) · [`ARCHITECTURE.md`](ARCHITECTURE.md) · [`PRD.md`](PRD.md) · [`TASKS.md`](TASKS.md)
```

### SECTION 1: `## Overview`
- **Brand Personality & Aesthetic Direction:** 3–4 concrete operational adjectives (e.g., *"Precision Technical Utility — high contrast, compact density, zero decorative fluff, instant scannability"*).
- **Information Density & Ergonomics:** Target viewports and ergonomic priorities (keyboard-first shortcuts, narrow panels, or mobile thumb zones).
- **Token Synchronization:** State how `DESIGN.md` maps to code (e.g., Tailwind v4 `@theme` block in `app/assets/css/main.css` exported or synced from this file).

### SECTION 2: `## Colors`
Provide a spec-valid `colors:` YAML block (must include `primary`, semantic surface layers, text hierarchy, borders, and status colors with WCAG AA-verified contrast) followed by usage rules:
```markdown
## Colors

```yaml
colors:
  background: "#0B0D11"
  surface: "#12161F"
  surface-elevated: "#1A202C"
  surface-hover: "#222A3A"
  border-subtle: "#262F40"
  border-strong: "#3A465E"
  text-primary: "#F3F4F6"
  text-secondary: "#9CA3AF"
  text-muted: "#6B7280"
  primary: "#3B82F6"
  primary-hover: "#2563EB"
  on-primary: "#FFFFFF"
  success: "#10B981"
  warning: "#F59E0B"
  danger: "#EF4444"
```

### Color Application Rules
- **60-30-10 Ratio:** 60% `background`/`surface`, 30% `surface-elevated`/`border-subtle` + `text-secondary`, <=10% `primary` accent.
- **Accent Discipline:** Reserve `primary` strictly for the single primary CTA per viewport, active navigation indicators, and `focus-visible` rings. Never use `primary` for large card fills.
- **Contrast Mandate (Lint-Enforced):** `text-primary` on `surface` >= `7:1` (WCAG AAA); interactive labels and `on-primary` on `primary` >= `4.5:1` (WCAG AA).
```

### SECTION 3: `## Typography`
Provide the `typography:` YAML block (`font-sans`, `font-mono`, scale sizes/weights/line-heights) + rules:
- **Numeric Discipline:** Always apply `font-variant-numeric: tabular-nums` (`tabular-nums`) on currency, counters, tables, timers, and percentages so values never shift horizontally.
- **Measure & Truncation:** Cap prose width at `65ch`; apply single-line ellipsis (`truncate`) with hover/focus tooltip on constrained labels or filenames.

### SECTION 4: `## Layout & Spacing`
Provide the `spacing:` YAML block (`4px` / `0.25rem` base unit) + structural rules:
```markdown
## Layout & Spacing

```yaml
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  base: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
  container-max: "1280px"
  sidebar-width: "256px"
```
```
- Document responsive breakpoints, grid layout, sticky header/footer rules, and padding hierarchy (*outer container padding >= inner element gap*).

### SECTION 5: `## Elevation & Depth`
- Define surface elevation strategy (e.g., `1px solid {colors.border-subtle}` + surface lightness step in dark mode; crisp soft shadows in light mode).
- Define the strict **Z-Index Scale** (`base: 0`, `sticky: 10`, `dropdown: 20`, `drawer: 30`, `modal-backdrop: 40`, `modal: 50`, `toast: 60`, `tooltip: 70`) — arbitrary `z-[9999]` is forbidden.

### SECTION 6: `## Shapes`
Provide the canonical `rounded:` YAML block (NOT `border-radius:` so it complies with the spec) and the **Concentric Corner Rule** (when an inner element with radius $R_{\text{inner}}$ sits inside a container with padding $P$, set outer radius to $R_{\text{outer}} = R_{\text{inner}} + P$ so corners stay optically parallel):
```markdown
## Shapes

```yaml
rounded:
  none: "0px"
  sm: "4px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  full: "9999px"
```
```

### SECTION 7: `## Components`
Provide a `components:` YAML block using `{group.token}` references + behavioral rules covering all 8 states (`default`, `hover`, `active`, `focus-visible`, `disabled`, `loading`, `empty`, `error`):
```markdown
## Components

```yaml
components:
  button-primary:
    background: "{colors.primary}"
    text: "{colors.on-primary}"
    radius: "{rounded.md}"
    padding-x: "{spacing.base}"
  card:
    background: "{colors.surface}"
    border: "{colors.border-subtle}"
    radius: "{rounded.lg}"
    padding: "{spacing.lg}"
```
```
- Specify exact behavior for **Buttons** (`Primary`, `Secondary`, `Ghost`, `Destructive`), **Inputs/Selects** (inline validation + error text placement), **Cards/Tables/Lists** (skeleton loading + empty state with CTA), and **Modals/Drawers/Toasts** (`Esc` close, focus trap, motion `150ms–200ms cubic-bezier(0.16, 1, 0.3, 1)`, respecting `prefers-reduced-motion`).

### SECTION 8: `## Do's and Don'ts` (Anti-Slop Visual Guardrails) 🚫
Write 8–12 falsifiable rules using `✅ DO` and `❌ DON'T`:
- ❌ **DON'T** hardcode arbitrary hex colors (`bg-[#123456]`) or off-palette Tailwind utilities (`bg-indigo-500`) outside `## Colors`.
- ❌ **DON'T** place more than ONE filled primary CTA in the same focal area.
- ❌ **DON'T** omit `focus-visible` keyboard rings or `disabled:opacity-50 disabled:pointer-events-none`.
- ❌ **DON'T** leave blank voids for loading or empty data — always render Skeleton and Empty State components aligned with `PRD.md` Section 6.
- ✅ **DO** run `npx @google/design.md lint DESIGN.md` whenever editing tokens in this file.

## SELF-CHECK BEFORE DELIVERING
- [ ] File body is 100% English; chat feedback to the user is 100% Bahasa Indonesia.
- [ ] Follows the exact 8-section canonical order with **zero duplicate `##` headings**.
- [ ] Uses canonical YAML keys (`colors`, `typography`, `spacing`, `rounded`, `components`) and valid `{group.token}` references compatible with `@google/design.md lint`.
- [ ] Covers WCAG AA contrast, `tabular-nums`, concentric corner rule, strict Z-Index scale, `prefers-reduced-motion`, and all 8 component states.

Now analyze the project and generate `DESIGN.md`.
````