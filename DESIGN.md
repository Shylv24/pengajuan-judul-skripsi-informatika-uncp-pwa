---
version: "1.1"
name: "UNCP Skripsi Proposal"
description: "Formal, calm, mobile-first academic PWA for thesis title submission — olive/amber institutional palette, flat bordered surfaces, light-first with a warm-olive dark mode."
omitted: []
---

# DESIGN.md — UNCP Skripsi Proposal Visual System

> **UI Stack:** Vue 3 `<script setup>` + Tailwind CSS v4 (`@theme` tokens) + Lucide icons · **Theme Polarity:** Adaptive dual-theme, **light by default** (`light` / `dark` / `system`)
> **Validation:** `bunx @google/design.md lint DESIGN.md` · **Token source of truth:** `src/style.css` (`@theme` + `html.dark { --color-* }`)
> **Connected Contracts:** [`AGENTS.md`](AGENTS.md) · [`ARCHITECTURE.md`](ARCHITECTURE.md) · [`PRD.md`](PRD.md) · [`TASKS.md`](TASKS.md)

## Overview

**Brand personality:** *Formal Academic Utility* — calm, precise, trustworthy. This is an administrative tool for a university program, not a startup landing page. No decorative gradients, no purple/indigo AI defaults, no emoji, no full-page gold.

**Aesthetic direction:** warm ivory (`#FAF8EE`) as the page, white surfaces separated by 1 px olive-tinted borders, deep olive for primary actions, and amber for states that need attention. The palette derives from Color Hunt `#FFBF00 #FFF78D #467235 #283F24` and is implemented as CSS variables.

**Information density & ergonomics:** mobile-first for students on unstable connections. Touch targets ≥ 44 px, primary action within thumb reach, long-text fields at `line-height: 1.6` with live word counts. Desktop is a secondary, staff-heavy surface: sticky headers, a hover-expanding sidebar rail, and scannable tables.

**Token synchronization:** `src/style.css` defines `@theme` variables; `html.dark` overrides the same `--color-*` names, so Tailwind utilities re-theme without component changes. The YAML names below mirror the CSS tokens with the `--color-` prefix removed (e.g. `--color-on-surface-variant` → `on-surface-variant`). Typography and radius tokens mirror `--text-*` and `--radius-*`. `src/style.css` remains the executable source of truth; update both together.

## Colors

```yaml
colors:
  background: "#FAF8EE"
  on-background: "#1E1C00"
  surface: "#FFFFFF"
  on-surface: "#1E1C00"
  on-surface-variant: "#434840"
  surface-container-lowest: "#FFFFFF"
  surface-container-low: "#FFF792"
  surface-container: "#F9F288"
  surface-container-high: "#F4EC83"
  surface-container-highest: "#EEE67E"
  surface-variant: "#EEE67E"
  outline: "#747970"
  outline-variant: "#C3C8BE"
  primary: "#132910"
  on-primary: "#FFFFFF"
  primary-container: "#283F24"
  on-primary-container: "#90AB88"
  secondary: "#3D692D"
  on-secondary: "#FFFFFF"
  secondary-container: "#BEF1A5"
  on-secondary-container: "#436F32"
  tertiary-fixed-dim: "#FBBC00"
  on-tertiary-fixed: "#261A00"
  on-tertiary-container: "#CF9B00"
  accent: "#FFBF00"
  success: "#467235"
  on-success: "#FFFFFF"
  error: "#B91C1C"
  on-error: "#FFFFFF"
  error-container: "#FFDAD6"
  on-error-container: "#93000A"
```

### Color Application Rules

- **60-30-10 balance:** 60% `background`/`surface`, 30% surface containers + borders + secondary text, ≤ 10% `primary`/amber.
- **Text:** body copy is `text-on-surface` on `background`/`surface`; secondary copy is `text-on-surface-variant`. There is no `text-muted`, `border-subtle`, or `border-strong` token — use `outline`, `outline-variant`, and `on-surface-variant`.
- **Primary discipline:** `bg-primary text-on-primary` for the primary button, active nav, and the FAB — never as a large decorative fill.
- **Amber pairing (mandatory):** `bg-tertiary-fixed-dim` always pairs with `text-on-tertiary-fixed` (`#261A00`). Never put `text-on-tertiary-container` (`#CF9B00`) on the amber fill — yellow-on-yellow "nyaru".
- **Two ambers:** `accent` is the legacy alias (`#FFBF00` light / `#FBBC00` dark) used by existing accent utilities; `tertiary-fixed-dim` is `#FBBC00` in both modes. Prefer `tertiary-fixed-dim` for new UI.
- **Contrast mandate:** body text on `background`/`surface` ≥ 4.5:1; interactive labels ≥ 4.5:1; `on-primary` on `primary` ≥ 4.5:1. Borders are non-text and may sit near 3:1.
- **No arbitrary hex:** never write `bg-[#123456]` or `bg-indigo-500`; add or reuse a token instead.

### Dark Mode Overrides

Dark mode re-themes through token overrides, not `dark:` duplication:

| Token pair | Light | Dark |
| :--- | :--- | :--- |
| `background` / `on-background` | `#FAF8EE` / `#1E1C00` | `#161510` / `#EDE9DB` |
| `surface` / `on-surface` | `#FFFFFF` / `#1E1C00` | `#201F19` / `#ECE8DA` |
| `surface-container-lowest` → `highest` | white → `#EEE67E` | `#13120D` → `#4B483E` |
| `primary` / `on-primary` | `#132910` / `#FFFFFF` | `#AED0A1` / `#13270E` |
| `primary-container` / on | `#283F24` / `#90AB88` | `#3A622D` / `#C8E8B9` |
| `secondary` / `on-secondary` | `#3D692D` / `#FFFFFF` | `#A5D693` / `#15300D` |
| `secondary-container` / on | `#BEF1A5` / `#436F32` | `#3F6932` / `#CAECB7` |
| `tertiary-fixed-dim` / `on-tertiary-fixed` | `#FBBC00` / `#261A00` | unchanged (amber reads on both) |
| `accent` | `#FFBF00` | `#FBBC00` |
| `success` / `on-success` | `#467235` / `#FFFFFF` | `#67A155` / `#0E2109` |
| `error` / `on-error` | `#B91C1C` / `#FFFFFF` | `#FFB4AB` / `#690005` |
| `outline` / `outline-variant` | `#747970` / `#C3C8BE` | `#A09B8E` / `#524F45` |
| `surface-variant` | `#EEE67E` | `#57534A` |

- Elevated **containers are lightened** in dark so panels separate from `background` by ≥ 2:1 while text on them stays ≥ 4.5:1.
- **Forbidden pairing:** dark `text-on-primary` (`#13270E`) / `text-on-secondary` (`#15300D`) on `bg-*-container` — contrast collapses to ≈1.6–1.9:1. Use `text-on-primary-container` / `text-on-secondary-container`, or the mode-aware pattern `bg-primary-container text-on-primary dark:text-on-primary-container`.
- In dark mode never use `text-primary` on `bg-primary-fixed`; use `text-primary-container`. Never use `text-white` on `bg-success`; use `text-on-success`.
- Modal overlays use `dark:bg-black/60`. Lampiran sheets and the splash stay white in both modes (screen preview = print result).
- `color-scheme` follows the theme (`light`/`dark`) so native controls and scrollbars match. Browser chrome: `<meta name="theme-color">` is hard-coded light `#283F24` / dark `#201F19` (in `index.html`, updated by `stores/theme.ts`).

## Typography

```yaml
typography:
  font-sans: "'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif"
  headline-lg: { size: "24px", weight: 600, line-height: "1.25" }
  headline-md: { size: "20px", weight: 600, line-height: "1.3" }
  body-md: { size: "16px", weight: 400, line-height: "1.6" }
  body-sm: { size: "14px", weight: 400, line-height: "1.55" }
  label-sm: { size: "12px", weight: 500, line-height: "1.2", letter-spacing: "0.04em" }
  caption: { size: "12px", weight: 400, line-height: "1.4" }
```

- **Two weights per screen, maximum:** 400 + 600. Avoid 700/800 unless matching an existing component.
- **Sentence case:** headings and buttons are sentence case, never ALL CAPS. Titles may use `text-balance`.
- **Long prose:** 65–72ch measure for narrative text; forms stay full width with 16 px padding.
- **Numeric alignment:** counters, table dates, and dashboard metrics should use `tabular-nums` when columns must align.
- **Print typography:** Lampiran uses `'Times New Roman', Times, serif`, black text, justified paragraphs — see Components.

## Layout & Spacing

```yaml
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  base: "16px"
  lg: "24px"
  xl: "32px"
  section: "24px"
  gutter: "16px"
  touch-target: "44px"
  sidebar-collapsed: "76px"
  sidebar-expanded: "240px"
  bottom-nav: "76px"
  container-student: "896px"
  container-staff: "1024px"
```

- **Breakpoint:** `lg` = 1024 px. Below it: student bottom nav (grid 5 columns with a center FAB) and staff bottom nav (3 tabs) plus a horizontally scrollable admin tab strip. At `lg+`: persistent sidebar rail that expands on hover/focus-within and **pushes** content (never overlays); `BottomNav` hidden.
- **Page padding:** 16 px horizontal (`px-4`); section gaps 20–24 px (`space-y-5` / `space-y-6`); outer container padding ≥ inner element gap.
- **Sticky header:** `AppShell` header is `sticky top-0 z-30`, solid `bg-surface` (optional backdrop blur). Ancestors must never use `overflow-x: hidden` — use `overflow-x: clip` on `html`/`body`/root and `overflow-x-clip` on `main`. Lampiran toolbars repeat this pattern.
- **Focus mode:** the proposal form route hides the bottom nav; the action bar sits above the safe area.
- **Safe areas:** bottom chrome uses `pb-safe`; student content reserves `pb-[6.5rem]` when the FAB is active.
- **Scrollbars:** globally hidden (`scrollbar-width: none`) while touch/wheel/keyboard scrolling still works; local scroll areas use `scrollbar-hide`.

## Elevation & Depth

- **Surface hierarchy, not shadow stacks:** `background` → `surface` → `surface-container-low` → `surface-container`, separated by `1px` borders (`border-secondary/25`, `border-outline-variant`). Content cards do **not** use `shadow-sm`.
- **Student auth:** the desktop form uses a bordered paper surface beside an illustrated book cover.
- **Modal/drawer:** backdrop `bg-black/40` (light) / `dark:bg-black/60`, panel on `surface` with border, focus trapped, `Esc` closes.
- **Z-index scale (no `z-[9999]`):** `base 0` · nav indicator `1` (inside `isolate`) · nav items/content `10` · notification badge `20` · sticky header `30` · action bar / bottom nav `40` · offline bar `60` · PWA prompt `65` · modal `70` · select dropdown / teleport `100`.
- **Print:** sheets render flat white with black borders; elevation and shadows are removed in print CSS.

## Shapes

```yaml
rounded:
  none: "0px"
  sm: "6px"
  md: "10px"
  lg: "8px"
  xl: "12px"
  card: "14px"
  bezel: "32px"
  bezel-inner: "26px"
  full: "9999px"
```

- **Interactive controls** (buttons, inputs, selects, segmented wrappers) use `xl` = 12 px (`rounded-xl`).
- **Content cards** use `card` = 14 px (`rounded-2xl`).
- **Chips and status pills** use `full`.
- **Concentric corner rule:** when an inner element of radius `R_inner` sits inside padding `P`, the outer radius is `R_outer = R_inner + P`.
- **Toggle geometry:** track `h-7 w-12 rounded-full p-0.5`; thumb `h-6 w-6` stays fully inside the track (`translate-x-0` / `translate-x-5`); never clip it.

## Components

```yaml
components:
  button-primary:
    background: "{colors.primary}"
    text: "{colors.on-primary}"
    radius: "{rounded.xl}"
    padding-x: "{spacing.base}"
    min-height: "{spacing.touch-target}"
  button-accent:
    background: "{colors.tertiary-fixed-dim}"
    text: "{colors.on-tertiary-fixed}"
    radius: "{rounded.xl}"
  button-tonal:
    background: "{colors.secondary-container}"
    text: "{colors.on-secondary-container}"
    radius: "{rounded.xl}"
  button-danger:
    background: "{colors.error}"
    text: "{colors.on-error}"
    radius: "{rounded.xl}"
  card:
    background: "{colors.surface}"
    border: "{colors.outline-variant}"
    radius: "{rounded.card}"
    padding: "{spacing.lg}"
  input:
    background: "{colors.surface}"
    border: "{colors.outline-variant}"
    text: "{colors.on-surface}"
    radius: "{rounded.xl}"
    min-height: "{spacing.touch-target}"
  nav-pill:
    background: "{colors.secondary}"
    text: "{colors.on-secondary}"
    radius: "{rounded.full}"
  modal:
    background: "{colors.surface}"
    border: "{colors.outline-variant}"
    radius: "{rounded.card}"
```

### Buttons (`AppButton`)

Variants: `primary`, `tonal`, `accent` (Revisi), `danger` (Tolak), `ghost`. Sizes: `sm` (min-h-9, inline row actions), `md` (min-h-11), `lg` (min-h-12).

| Variant | Fill | Text | Use |
| :--- | :--- | :--- | :--- |
| `primary` | `bg-primary` | `text-on-primary` | one main action per view |
| `tonal` | `bg-secondary-container` | `text-on-secondary-container` | secondary actions |
| `accent` | `bg-tertiary-fixed-dim` | `text-on-tertiary-fixed` | Kaprodi **Revisi** only |
| `danger` | `bg-error` | `text-on-error` | destructive/reject |
| `ghost` | border `secondary` | `text-secondary` | save draft, cancel |

States: `default` (token fill), `hover` (surface/border shift, not a new hue), `active` (slightly darker fill), `focus-visible` (2 px `ring-secondary` offset), `disabled` (`opacity-50 pointer-events-none`, with a visible reason near it), `loading` (spinner + retained label, disabled), `empty` (not for buttons — lists must render an empty state with CTA), `error` (invalid submit → inline error text + `aria-invalid`, never a toast only).

### Form Controls

- Use `AppSelect` for option lists. Its Headless UI panel opens in a portal, follows the trigger on scroll and resize, and fades in and out. Option focus and selection use the active theme.
- An option can pair its label with a short description, such as the number of students a supervisor advises. Keep that description visible when the label wraps.
- Inputs: `h-11`/`h-12`, `rounded-xl`, border `secondary` or `outline-variant`; errors show below the field in `text-error`, plus `aria-describedby`.
- `app-choice` applies themed checkbox and radio indicators to native inputs. `AppToggle` uses a 44 px hit area and an accessible label. `AppDisclosure` animates expandable form content and exposes its expanded state to assistive technology.
- The announcement scheduler uses labeled date and time fields with examples. The date format is `DD/MM/YYYY`. Automatic rules show WITA and manual schedules use device time. Action and validation messages appear in the application.
- Word-count fields show a live `x / min` counter. When students select **Periksa & Kirim**, focus moves to a summary with links to incomplete fields and their inline errors. The confirmation shows the title, concentration, theme, and reference count.
- Password managers: `autocomplete="username"` on NIM, `current-password` / `new-password` on password fields; never `autocomplete="off"`.
- Drag-and-drop upload zones must be `<div role="button" tabindex="0">` (not `<label>`) with `pointer-events-none` children; the hidden file input is triggered programmatically.
- Mobile keyboard: `useMobileKeyboard` adds `keyboard-open` to `<html>` and hides bottom chrome so focused fields stay visible.

### Cards, Lists & Status

- Proposal/admin cards: `rounded-2xl border border-secondary/25 bg-surface`; hover `border-secondary/60`; titles `min-w-0 flex-1` with `StatusChip shrink-0`.
- `StatusChip`: Draft (`bg-surface-container text-on-surface-variant`), Sedang Ditinjau (`bg-secondary-container text-on-secondary-container`), Revisi (`bg-tertiary-fixed-dim text-on-tertiary-fixed`), Disetujui (`bg-success text-on-success`), Ditolak (`bg-error text-on-error`). Pills are `rounded-full`.
- `EligibilityChecklist`: grid 2×2 on mobile / 4 columns at `sm+` for the compact form, and a vertical list variant for detail; failing rows use `border-error/30 bg-error-container/40`, passing rows use `bg-secondary-container`.
- Dense admin tables: horizontally scrollable with `scrollbar-hide`, sortable headers, truncation with tooltip; mobile fallback is a compact tap-to-edit list.
- The student dashboard starts with the next available action. Admin metrics use a compact grid and keep counts visible alongside percentages. The trend chart uses a fixed-height track (`h-44`).

### Navigation

`NavSlidingHighlight` + `data-nav-key` on the interactive element; the active item changes text color/weight only, while the floating indicator supplies the background. Student mobile: 5-column grid with a 56 px center FAB (`bg-primary`, `ring-surface`, raised `-mt-5`); tapping it while ineligible shows a toast explaining why. Desktop: sticky in-flow rail `76px → 240px` on hover/focus-within, labels fade in, content is pushed. Account actions (Notifikasi / Profil / Keluar) live in the sidebar footer (`SidebarAccountNav`), never in the header.

Admin uses two groups, **Operasional** and **Pengaturan**, in the desktop sidebar and a labeled **Bagian Admin** selector on mobile. Both resolve to the same `?tab=` values. The main shell includes a keyboard skip link with focus clearance around fixed navigation and action bars.

### PWA, Offline & Feedback

- `PwaPrompt` priority: update available → install → ready offline. Update wins; install is snoozable (3 days "Nanti", 7 days dismiss) and iOS shows Share-sheet steps. Banner sits above the bottom nav on mobile.
- `OfflineBar`: slim amber bar — "Mode offline — draft tersimpan di perangkat" — non-blocking, dismissible only by reconnect.
- The proposal action bar reports local saving and sync progress. When the server version changes, the form shows the server data and exposes the local copy for recovery.
- Toasts appear above the bottom nav. `AppDialog` provides the themed backdrop, animated panel, focus trap, and return focus. `ConfirmModal` starts focus on Cancel and requires the phrase `HAPUS PANDUAN <title>` for deleting a writing guide.
- Empty states always include a CTA; loading uses skeletons for cards/tables, not blank space.

### Lampiran (Print)

- Lampiran print sheets: Times New Roman inline style, black text, justified paragraphs, `grid-cols-[6rem_1fr_6rem]` letterhead (logo/text/logo) to prevent overlap, bordered assessment boxes, `break-inside-avoid` on signature blocks. Sheets stay white in dark mode.

### Student Login and Registration

- The student login, registration and Google profile completion routes share a book-cover introduction with the headline “Ruang pengajuan judul skripsi.” Georgia sets the cover and form headings, while labels and controls use the portal sans serif.
- At 1024 px the olive cover and bordered form sit side by side. An inline open-book illustration with an amber bookmark anchors the cover. Smaller screens stack the compact cover above the form.
- Contour lines move once for 1.5 seconds as the splash closes. Field focus and desktop cover hover shift the background, and the book leaves lift slightly. Reduced motion keeps the illustration and contours still.
- The form keeps its 44 px touch targets. Focus highlights the active field label and icon, and registration gives inline feedback when the password meets the minimum length.
- Google profile completion groups the concentration and cohort under **Data akademik**. The form shows the active period and displays the estimated semester when the student selects a cohort.

### Motion

- `--motion-fast` is 140 ms for control feedback. `--motion-panel` is 190 ms for content entrances and dialogs. `--motion-exit` is 90 ms for route and panel exits. `--motion-ease` is `cubic-bezier(0.2, 0.75, 0.25, 1)`.
- Full routes fade. Cached tabs and Admin panels use opacity and a 4 px vertical entrance. Dialogs slide up on phones and scale subtly on larger screens. Existing nav indicators and theme switching keep their respective ~320 ms and ~350 ms timings.
- `prefers-reduced-motion` makes state changes immediate. Focus, labels, and live regions still provide feedback.
- Never animate layout properties (`top`/`left`/`width`) when `transform`/`opacity` works.

## Do's and Don'ts

- ✅ **DO** route every color, radius, and spacing decision through the tokens above; add the CSS variable to `src/style.css` first.
- ❌ **DON'T** use arbitrary hex/Tailwind palette classes (`bg-indigo-500`, `bg-[#123456]`) or invent non-existent tokens such as `text-muted`/`border-subtle`.
- ✅ **DO** pair amber (`bg-tertiary-fixed-dim`) with `text-on-tertiary-fixed`, and containers with `text-on-*-container` in dark mode.
- ❌ **DON'T** put `text-on-primary` / `text-on-secondary` on `bg-*-container` in dark mode (≈1.6–1.9:1); use the mode-aware pattern.
- ✅ **DO** keep one filled primary CTA per focal area; secondary actions use `tonal`/`ghost`.
- ❌ **DON'T** put a second filled primary or a second amber highlight on the same screen.
- ✅ **DO** use `overflow-x: clip` on ancestors of the sticky header; `overflow-x: hidden` breaks `position: sticky`.
- ❌ **DON'T** add `shadow-sm` to content cards, visible scrollbars, `z-[9999]`, or full-height mobile sidebars.
- ✅ **DO** provide all states: hover, `focus-visible`, disabled with reason, loading, empty with CTA, inline errors.
- ❌ **DON'T** rely on color alone for status; chips carry text labels.
- ✅ **DO** keep Lampiran sheets white, Times New Roman, and print-safe; never theme them dark.
- ❌ **DON'T** use `<label>` as a drop zone, emoji in status/errors, or the staff login link on public pages.
- ✅ **DO** keep auth decoration blur-free and leave it still after the desktop entrance.
- ❌ **DON'T** add motion that ignores `prefers-reduced-motion` or animates layout properties.
